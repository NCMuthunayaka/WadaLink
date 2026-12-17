from sqlalchemy.orm import Session
import re
import time
from copy import deepcopy

from app.ai.pipeline import ClassificationPipeline
from app.ai.groq_classifier import scrub_pii
from app.models.classification_log import ClassificationLog, ClassificationStatus
from app.models.ai_review import LabeledRequest, ReviewQueueStatus, UnmatchedRequest
from app.models.service_category import ServiceCategory
from app.models.service_request import ServiceRequest


class ClassificationService:
    pipeline = ClassificationPipeline()
    _cache: dict[str, tuple[float, dict]] = {}
    _rate: dict[int, list[float]] = {}

    @classmethod
    def classify_request(
        cls, db: Session, request: ServiceRequest, *, require_manual_review: bool = False,
        manual_category: bool = False, context: str | None = None, commit: bool = True
    ) -> ClassificationLog:
        categories = [row.category_name for row in db.query(ServiceCategory).filter(ServiceCategory.is_active.is_(True), ServiceCategory.parent_category_id.is_(None)).all()]
        if manual_category and request.category_id:
            selected = db.get(ServiceCategory, request.category_id)
            result = {"category": selected.category_name, "confidence": 1.0,
                      "urgency": request.urgency.value, "status": "success", "layer": "user",
                      "model_name": "manual", "details": {"safetyTips": [], "categories": categories,
                      "confidenceKind": "customer_selection", "reason": "Category selected by customer."}}
        elif require_manual_review:
            result = {
                "category": "User Picks",
                "confidence": 0.0,
                "urgency": request.urgency.value,
                "status": "fallback",
                "layer": "user",
                "model_name": cls.pipeline.model_name,
                "details": {
                    "safetyTips": [],
                    "categories": categories,
                    "reason": "Manual review requested because no listed category matches.",
                },
            }
        else:
            description = context or request.description
            cache_key = repr((request.customer_id, tuple(sorted(categories)), cls.pipeline.model_version, cls._scrub_pii(f"{request.title} {description}".strip()).lower()))
            now = time.time()
            recent = [stamp for stamp in cls._rate.get(request.customer_id, []) if now - stamp < 3600]
            limited = len(recent) >= 60
            if not limited:
                recent.append(now)
            cls._rate[request.customer_id] = recent
            cached = cls._cache.get(cache_key)
            if limited:
                result = cls.pipeline.classify(None, '', categories)
            else:
                result = deepcopy(cached[1]) if cached and now - cached[0] < 300 else cls.pipeline.classify(request.title, description, categories)
            cls._cache = {key: value for key, value in cls._cache.items() if now - value[0] < 300}
            if not limited:
                cls._cache[cache_key] = (now, deepcopy(result))
        category = db.query(ServiceCategory).filter(
            ServiceCategory.category_name.ilike(result["category"]),
            ServiceCategory.is_active.is_(True),
        ).first()
        if not require_manual_review:
            request.category_id = category.category_id if category else request.category_id
        result['details']['customerUrgency'] = request.urgency.value
        from app.services.estimate_service import historical_estimate
        result['details'].update(historical_estimate(db, category.category_id if category else None))
        subcategory = result['details'].get('subcategory')
        if category and subcategory:
            child = db.query(ServiceCategory).filter(ServiceCategory.parent_category_id == category.category_id, ServiceCategory.is_active.is_(True), ServiceCategory.category_name.ilike(subcategory['name'])).first()
            subcategory['id'] = child.category_id if child else None
            subcategory['registered'] = child is not None
        log = ClassificationLog(
            request=request,
            category=category,
            predicted_urgency=result["urgency"],
            model_name=result["model_name"],
            model_version=cls.pipeline.model_version if result['layer'] != 'user' else result['model_name'],
            layer=result['layer'],
            confidence_score=result["confidence"],
            input_text=cls._scrub_pii(f"{request.title} {request.description}".strip()),
            output_json=result["details"],
            status=ClassificationStatus.SUCCESS if result["status"] == "success" else ClassificationStatus.FALLBACK,
        )
        db.add(log)
        if result['layer'] == 'llm' and not db.query(LabeledRequest).filter(LabeledRequest.request_id == request.request_id, LabeledRequest.status == ReviewQueueStatus.PENDING).first():
            db.add(LabeledRequest(
                request_id=request.request_id,
                input_text=cls._scrub_pii(f"{request.title} {request.description}".strip()),
                suggested_category=result["category"],
                confidence=result["confidence"],
                feedback_details={'provenance': 'llm_suggestion', 'modelVersion': cls.pipeline.model_version, 'source': 'llm', 'subcategory': (result['details'].get('subcategory') or {}).get('name')},
                status=ReviewQueueStatus.PENDING,
            ))
        if result['status'] == 'fallback':
            unmatched = db.query(UnmatchedRequest).filter(
                UnmatchedRequest.request_id == request.request_id,
                UnmatchedRequest.status == "pending",
            ).first()
            if unmatched is None:
                unmatched = UnmatchedRequest(
                    request_id=request.request_id,
                    input_text=cls._scrub_pii(f"{request.title} {request.description}".strip()),
                    reason=result["details"].get("reason", "Low confidence or similarity"),
                )
            else:
                unmatched.input_text = cls._scrub_pii(f"{request.title} {request.description}".strip())
                unmatched.reason = result["details"].get("reason", "Low confidence or similarity")
            db.add(unmatched)
        if result['status'] == 'success':
            for unresolved in db.query(UnmatchedRequest).filter(UnmatchedRequest.request_id == request.request_id, UnmatchedRequest.status == 'pending').all():
                unresolved.status = 'resolved'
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
        category_name = log.category.category_name if log.category else "Uncategorized"
        return {
            "requestId": log.request_id,
            "categoryId": log.category_id,
            "categoryName": category_name,
            "predictedUrgency": log.predicted_urgency.value if log.predicted_urgency else "medium",
            "confidence": float(log.confidence_score or 0),
            "status": log.status.value,
            "modelName": log.model_name,
            "layer": log.layer or 'user',
            "details": log.output_json or {},
        }

