from copy import deepcopy
import hashlib
import time
from sqlalchemy.orm import Session

from app.ai.context import language, normalize, urgency_assessment
from app.ai.groq_classifier import scrub_pii
from app.ai.pipeline import ClassificationPipeline, category_guidance
from app.models.ai_review import LabeledRequest, ReviewQueueStatus, UnmatchedRequest
from app.models.classification_log import ClassificationLog, ClassificationStatus
from app.models.service_category import ServiceCategory
from app.models.service_request import ServiceRequest


class ClassificationService:
    pipeline = ClassificationPipeline()
    _cache: dict[str, tuple[float, dict]] = {}
    _rate: dict[int, list[float]] = {}

    @classmethod
    def classify_request(
        cls,
        db: Session,
        request: ServiceRequest,
        *,
        require_manual_review: bool = False,
        manual_category: bool = False,
        context: str | None = None,
        commit: bool = True,
    ) -> ClassificationLog:
        categories = [
            row.category_name
            for row in db.query(ServiceCategory)
            .filter(ServiceCategory.is_active.is_(True), ServiceCategory.parent_category_id.is_(None))
            .all()
        ]
        description = context if context is not None else request.description
        combined_raw = normalize(f"{request.title or ''} {description or ''}")
        hazard = urgency_assessment(combined_raw)
        scrubbed_input = cls._scrub_pii(combined_raw)

        prior_logs = (
            db.query(ClassificationLog)
            .filter(ClassificationLog.request_id == request.request_id)
            .order_by(ClassificationLog.classification_id.asc())
            .all()
        )
        previous_questions = [
            (row.output_json or {}).get("clarification", {}).get("question")
            for row in prior_logs
            if isinstance((row.output_json or {}).get("clarification"), dict)
            and (row.output_json or {}).get("clarification", {}).get("question")
        ]

        if manual_category and request.category_id:
            selected = db.get(ServiceCategory, request.category_id)
            cat_name = selected.category_name if selected else "User Picks"
            guidance = category_guidance(cat_name)
            result = {
                "category": cat_name,
                "confidence": 0.0,
                "urgency": hazard["suggestedUrgency"],
                "status": "success" if selected else "fallback",
                "decision_state": "manual_selection",
                "layer": "user",
                "mechanism": "manual_selection",
                "model_name": "manual",
                "model_version": cls.pipeline.taxonomy_version,
                "layers_attempted": [{"layer": "user", "outcome": "manual_selection"}],
                "details": {
                    **hazard,
                    **guidance,
                    "categories": categories,
                    "confidenceKind": "manual_customer_selection",
                    "confidenceLabel": "Customer selected",
                    "language": language(combined_raw),
                    "policyVersion": cls.pipeline.policy_version,
                    "taxonomyVersion": cls.pipeline.taxonomy_version,
                    "reason": "Category selected manually by customer (not an AI prediction).",
                },
            }
        elif require_manual_review:
            result = {
                "category": "User Picks",
                "confidence": 0.0,
                "urgency": hazard["suggestedUrgency"],
                "status": "fallback",
                "decision_state": "manual_selection",
                "layer": "user",
                "mechanism": "manual_review_requested",
                "model_name": "manual-review",
                "model_version": cls.pipeline.policy_version,
                "layers_attempted": [{"layer": "user", "outcome": "manual_review_requested"}],
                "details": {
                    **hazard,
                    **category_guidance(None),
                    "categories": categories,
                    "confidenceKind": "manual_review_requested",
                    "confidenceLabel": "More information required",
                    "language": language(combined_raw),
                    "policyVersion": cls.pipeline.policy_version,
                    "taxonomyVersion": cls.pipeline.taxonomy_version,
                    "reason": "Manual review requested because no listed category matches.",
                },
            }
        else:
            cache_key = repr(
                (
                    request.customer_id,
                    tuple(sorted(categories)),
                    cls.pipeline.model_version,
                    tuple(previous_questions),
                    scrubbed_input.lower(),
                )
            )
            now = time.time()
            recent = [stamp for stamp in cls._rate.get(request.customer_id, []) if now - stamp < 3600]
            limited = len(recent) >= 60
            if not limited:
                recent.append(now)
            cls._rate[request.customer_id] = recent
            cached = cls._cache.get(cache_key)
            if limited:
                result = cls.pipeline.classify(None, "", categories, previous_questions=previous_questions)
                result["details"]["reason"] = "Classification rate limit reached; choose a category manually."
                result["decision_state"] = "temporarily_unavailable"
                result["mechanism"] = "rate_limited"
            else:
                result = (
                    deepcopy(cached[1])
                    if cached and now - cached[0] < 300
                    else cls.pipeline.classify(
                        request.title,
                        description,
                        categories,
                        previous_questions=previous_questions,
                    )
                )
            cls._cache = {key: value for key, value in cls._cache.items() if now - value[0] < 300}
            if not limited:
                cls._cache[cache_key] = (now, deepcopy(result))

        category = None
        if result["category"] not in {"User Picks", "General Maintenance", "Uncategorized"}:
            category = (
                db.query(ServiceCategory)
                .filter(
                    ServiceCategory.category_name.ilike(result["category"]),
                    ServiceCategory.is_active.is_(True),
                    ServiceCategory.parent_category_id.is_(None),
                )
                .first()
            )
        if not require_manual_review:
            if category is not None:
                request.category_id = category.category_id
            elif result["status"] != "success":
                # Keep pre-selected category only on explicit manual flow; unresolved AI never fabricates a category link.
                request.category_id = None

        result["details"]["customerUrgency"] = request.urgency.value
        result["details"]["decisionState"] = result.get("decision_state", "classified")
        result["details"]["mechanism"] = result.get("mechanism", result["layer"])
        result["details"]["layersAttempted"] = result.get("layers_attempted", [])
        result["details"]["policyVersion"] = cls.pipeline.policy_version
        result["details"]["taxonomyVersion"] = cls.pipeline.taxonomy_version

        from app.services.estimate_service import historical_estimate
        result["details"].update(historical_estimate(db, category.category_id if category else None))

        subcategory = result["details"].get("subcategory")
        if category and isinstance(subcategory, dict) and subcategory.get("name"):
            child = (
                db.query(ServiceCategory)
                .filter(
                    ServiceCategory.parent_category_id == category.category_id,
                    ServiceCategory.is_active.is_(True),
                    ServiceCategory.category_name.ilike(subcategory["name"]),
                )
                .first()
            )
            subcategory["id"] = child.category_id if child else None
            subcategory["registered"] = child is not None

        input_hash = hashlib.sha256(
            "|".join([
                scrubbed_input.casefold(),
                str(category.category_id if category else ""),
                str(result.get("decision_state", "")),
                str(result.get("mechanism", "")),
                str(request.urgency.value),
            ]).encode("utf-8")
        ).hexdigest()

        latest = prior_logs[-1] if prior_logs else None
        if (
            not manual_category
            and not require_manual_review
            and context is None
            and latest is not None
            and latest.input_hash == input_hash
            and latest.category_id == (category.category_id if category else None)
        ):
            return latest

        log = ClassificationLog(
            request=request,
            category=category,
            predicted_urgency=result["urgency"],
            model_name=result["model_name"],
            model_version=result.get("model_version") or (cls.pipeline.model_version if result["layer"] != "user" else result["model_name"]),
            layer=result["layer"],
            decision_state=result.get("decision_state"),
            mechanism=result.get("mechanism"),
            layers_attempted=result.get("layers_attempted"),
            taxonomy_version=cls.pipeline.taxonomy_version,
            policy_version=cls.pipeline.policy_version,
            input_hash=input_hash,
            confidence_score=result["confidence"],
            input_text=scrubbed_input,
            output_json=result["details"],
            status=ClassificationStatus.SUCCESS if result["status"] == "success" else ClassificationStatus.FALLBACK,
        )
        db.add(log)

        if (
            result["layer"] == "llm"
            and result["status"] == "success"
            and not db.query(LabeledRequest)
            .filter(LabeledRequest.request_id == request.request_id, LabeledRequest.status == ReviewQueueStatus.PENDING)
            .first()
        ):
            db.add(
                LabeledRequest(
                    request_id=request.request_id,
                    input_text=scrubbed_input,
                    suggested_category=result["category"],
                    confidence=result["confidence"],
                    feedback_details={
                        "provenance": "llm_suggestion",
                        "modelVersion": log.model_version,
                        "source": "llm",
                        "subcategory": (result["details"].get("subcategory") or {}).get("name"),
                    },
                    status=ReviewQueueStatus.PENDING,
                )
            )

        if result["status"] == "fallback" and result.get("decision_state") != "out_of_scope" and result.get("mechanism") != "manual_selection":
            reason_text = result["details"].get("reason", "Low confidence or similarity")
            if result.get("decision_state") == "unsupported_service" and not reason_text.lower().startswith("unsupported"):
                reason_text = f"Unsupported service: {reason_text}"
            reason_text = reason_text[:250]
            unmatched = (
                db.query(UnmatchedRequest)
                .filter(UnmatchedRequest.request_id == request.request_id, UnmatchedRequest.status == "pending")
                .first()
            )
            if unmatched is None:
                unmatched = UnmatchedRequest(
                    request_id=request.request_id,
                    input_text=scrubbed_input,
                    reason=reason_text,
                )
            else:
                unmatched.input_text = scrubbed_input
                unmatched.reason = reason_text
            db.add(unmatched)

        if result["status"] == "success":
            for unresolved in (
                db.query(UnmatchedRequest)
                .filter(UnmatchedRequest.request_id == request.request_id, UnmatchedRequest.status == "pending")
                .all()
            ):
                unresolved.status = "resolved"

        if commit:
            db.commit()
        else:
            db.flush()
        db.refresh(log)
        return log

    @staticmethod
    def _scrub_pii(text: str) -> str:
        return scrub_pii(text)

    @staticmethod
    def response(log: ClassificationLog) -> dict:
        details = log.output_json or {}
        category_name = log.category.category_name if log.category else "Uncategorized"
        decision_state = (
            log.decision_state
            or details.get("decisionState")
            or ("classified" if log.status == ClassificationStatus.SUCCESS else "needs_clarification")
        )
        mechanism = log.mechanism or details.get("mechanism") or (log.layer or "user")
        layers_attempted = log.layers_attempted if log.layers_attempted is not None else details.get("layersAttempted", [])
        return {
            "requestId": log.request_id,
            "categoryId": log.category_id,
            "categoryName": category_name,
            "predictedUrgency": log.predicted_urgency.value if log.predicted_urgency else "medium",
            "confidence": float(log.confidence_score or 0),
            "status": log.status.value,
            "decisionState": decision_state,
            "mechanism": mechanism,
            "modelName": log.model_name or "unknown",
            "modelVersion": log.model_version,
            "layer": log.layer or "user",
            "layersAttempted": layers_attempted,
            "details": details,
        }
