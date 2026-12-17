"""Orchestrated hybrid classification pipeline with strict separation of concerns."""
from pathlib import Path
import hashlib
import json
import logging
import os
import re
import time

from app.ai.context import clarification, language, normalize, significant_char_count, urgency_assessment
from app.ai.groq_classifier import classify as groq_classify, health as groq_health
from app.ai.keyword_fallback import analyze_keywords, classify_text
from app.ai.retrieval import canonical, resolve_category_name, retrieval
from app.ai.scope import has_prompt_injection, outside_service_scope

try:
    import joblib
except ImportError:  # pragma: no cover
    joblib = None

logger = logging.getLogger(__name__)

_MODEL_CATEGORY_MAP = {
    "Hvac": "HVAC",
    "Ac Refrigeration": "HVAC",
    "Ac Repair": "HVAC",
    "Electrical": "Electrical",
    "Plumbing": "Plumbing",
}

_CATEGORY_GUIDANCE = {
    "electrical": {
        "serviceSummary": "Electrical installation, fault tracing, wiring, or fixture inspection.",
        "credentials": "Mains wiring, distribution boards, and earthing work should be carried out by a qualified electrician.",
    },
    "plumbing": {
        "serviceSummary": "Pipework, drainage, fixture repair, or water-supply inspection.",
        "credentials": "Pressurized supply lines, water heaters, and concealed leaks require an experienced plumbing technician.",
    },
    "hvac": {
        "serviceSummary": "Air conditioning, ventilation, cooling, or refrigeration servicing.",
        "credentials": "Compressor, refrigerant, and condenser electrical work require a certified HVAC technician.",
    },
    "roofing_waterproofing": {
        "serviceSummary": "Roofing repair, flashing, guttering, or waterproofing inspection.",
        "credentials": "Roof-height repairs and structural waterproofing should be performed by a qualified roofing specialist with safety gear.",
    },
    "appliance_repair": {
        "serviceSummary": "Domestic appliance diagnostics and component repair.",
        "credentials": "Mains-powered appliances and heating elements should be serviced by an appliance repair technician.",
    },
    "welding_metalwork": {
        "serviceSummary": "Metal fabrication, gate welding, or structural steel repair.",
        "credentials": "Load-bearing gates, grilles, and structural welds require a qualified welder.",
    },
    "solar_power": {
        "serviceSummary": "Solar panel, inverter, battery, or DC/AC solar circuit servicing.",
        "credentials": "High-voltage DC arrays and grid/hybrid inverters must be handled by a qualified solar technician.",
    },
}


def category_guidance(category_name: str | None) -> dict:
    """Return validated, conservative category-dependent metadata only after category resolution."""
    if not category_name or category_name in {"User Picks", "General Maintenance", "Uncategorized"}:
        return {
            "serviceSummary": None,
            "credentials": "Confirm provider experience and safety credentials for your specific job before hiring.",
            "estimateStatus": "unavailable",
            "estimateReason": "Insufficient verified historical evidence; request a provider quotation.",
            "costRange": None,
            "durationHours": None,
            "currency": "LKR",
        }
    info = _CATEGORY_GUIDANCE.get(canonical(category_name), {})
    return {
        "serviceSummary": info.get("serviceSummary") or f"{category_name} inspection, maintenance, or repair service.",
        "credentials": info.get("credentials") or f"Verify the provider's relevant experience in {category_name} before confirming the booking.",
        "estimateStatus": "unavailable",
        "estimateReason": "Insufficient verified historical evidence; request a provider quotation.",
        "costRange": None,
        "durationHours": None,
        "currency": "LKR",
    }


def _confidence_label(score: float, decision_state: str) -> str:
    if decision_state != "classified" or score < 0.55:
        return "More information required"
    if score >= 0.78:
        return "Strong match"
    return "Possible match"


def _detect_multiple_services(text: str, active_categories: list[str] | None) -> list[str]:
    """Detect descriptions containing multiple distinct service needs across clauses."""
    clauses = [part.strip() for part in re.split(r"\b(?:and\s+also|and|also|plus)\b|[;,]", text, flags=re.I) if part.strip()]
    if len(clauses) < 2:
        return []
    overall = analyze_keywords(text)
    distinct = overall["distinctCategories"]
    if len(distinct) < 2:
        return []
    clause_tops: list[str] = []
    for clause in clauses:
        sub = analyze_keywords(clause)
        if sub["distinctCategories"]:
            mapped = resolve_category_name(sub["distinctCategories"][0], active_categories) if active_categories is not None else sub["distinctCategories"][0]
            if mapped and mapped not in clause_tops:
                clause_tops.append(mapped)
    if len(clause_tops) >= 2:
        return clause_tops
    return []


class ClassificationPipeline:
    model_path = Path(__file__).resolve().parents[3] / "ml" / "models" / "service-category.joblib"

    def __init__(self):
        self.thresholds = json.loads(Path(__file__).with_name("threshold.json").read_text(encoding="utf-8"))
        self.policy_version = self.thresholds.get("policy_version", "hybrid-policy-v2")
        self.taxonomy_version = self.thresholds.get("taxonomy_version", "wadalink-23-v1")
        self.model = None
        self.examples = []
        self.vectorizer = None
        self.example_vectors = None
        self.load_error = None
        self.artifact_sha256 = None

        if joblib and self.model_path.exists():
            try:
                self.artifact_sha256 = hashlib.sha256(self.model_path.read_bytes()).hexdigest()
                expected = os.getenv("AI_MODEL_SHA256")
                if expected and expected != self.artifact_sha256:
                    raise ValueError("Artifact integrity mismatch")
                loaded = joblib.load(self.model_path)
            except Exception as exc:
                self.load_error = type(exc).__name__
                logger.warning("AI model loading failed: %s", self.load_error)
                loaded = {}
            if isinstance(loaded, dict):
                self.model = loaded.get("model")
                self.examples = loaded.get("examples", [])
                self.vectorizer = loaded.get("vectorizer")
            else:
                self.model = loaded
            if self.model is not None:
                try:
                    self.model.predict_proba(["model startup probe"])
                    if self.vectorizer is not None and self.examples:
                        self.example_vectors = self.vectorizer.transform(self.examples)
                except Exception as exc:
                    self.load_error = type(exc).__name__
                    self.model = None
        self.model_name = "tfidf-logistic-v1" if self.model else "keyword-fallback-v1"
        self.model_version = self.artifact_sha256[:16] if self.model else self.model_name

    def health(self) -> dict:
        try:
            ret_health = retrieval().health()
        except Exception as exc:
            ret_health = {"lexicalAvailable": False, "semanticAvailable": False, "semanticError": type(exc).__name__}
        return {
            "modelAvailable": self.model is not None,
            "modelName": self.model_name,
            "modelVersion": self.model_version,
            "policyVersion": self.policy_version,
            "taxonomyVersion": self.taxonomy_version,
            "artifactSha256": self.artifact_sha256,
            "loadError": self.load_error,
            "thresholds": self.thresholds,
            **groq_health(),
            **ret_health,
        }

    def classify(
        self,
        title: str | None,
        description: str,
        categories: list[str] | None = None,
        *,
        previous_questions: list[str] | None = None,
    ) -> dict:
        start = time.perf_counter()
        raw_text = f"{title or ''} {description or ''}"
        text = normalize(raw_text)
        hazard = urgency_assessment(text)

        try:
            result = self._orchestrate(text, categories, hazard, previous_questions=previous_questions)
        except Exception as exc:
            logger.warning("AI orchestration failed (%s); falling back safely", type(exc).__name__)
            try:
                result = self._orchestrate(text, categories, hazard, skip_model=True, previous_questions=previous_questions)
                result["details"]["inferenceError"] = True
            except Exception:
                result = self._build_fallback(
                    categories=categories,
                    hazard=hazard,
                    decision_state="temporarily_unavailable",
                    mechanism="unavailable",
                    model_name="unavailable",
                    model_version="unavailable",
                    reason="Automatic classification is temporarily unavailable. You can choose a category manually.",
                    layers_attempted=[{"layer": "orchestrator", "outcome": "error"}],
                )

        # Preserve independent hazard/urgency signals on every outcome.
        result["urgency"] = hazard["suggestedUrgency"]
        details = result["details"]
        details.setdefault("riskIndicators", hazard["riskIndicators"])
        details.setdefault("safetyTips", hazard["safetyTips"])
        details.setdefault("urgencyReason", hazard["urgencyReason"])
        details.setdefault("suggestedUrgency", hazard["suggestedUrgency"])
        details.update(
            language=language(text),
            policyVersion=self.policy_version,
            taxonomyVersion=self.taxonomy_version,
            decisionState=result["decision_state"],
            mechanism=result["mechanism"],
            layersAttempted=result["layers_attempted"],
            confidenceLabel=_confidence_label(result["confidence"], result["decision_state"]),
            promptInjectionDetected=has_prompt_injection(text),
            latencyMs=round((time.perf_counter() - start) * 1000, 2),
        )
        return result

    def _build_fallback(
        self,
        *,
        categories: list[str] | None,
        hazard: dict,
        decision_state: str,
        mechanism: str,
        model_name: str,
        model_version: str,
        reason: str,
        layers_attempted: list[dict],
        layer: str = "user",
        evidence: dict | None = None,
    ) -> dict:
        details = {
            **hazard,
            **category_guidance(None),
            "categories": list(categories or []),
            "reason": reason,
            "confidenceKind": "insufficient_evidence",
            "evidence": evidence or {},
        }
        return {
            "category": "User Picks",
            "confidence": 0.0,
            "urgency": hazard["suggestedUrgency"],
            "status": "fallback",
            "decision_state": decision_state,
            "layer": layer,
            "mechanism": mechanism,
            "model_name": model_name,
            "model_version": model_version,
            "layers_attempted": layers_attempted,
            "details": details,
        }

    def _orchestrate(
        self,
        text: str,
        categories: list[str] | None,
        hazard: dict,
        *,
        skip_model: bool = False,
        previous_questions: list[str] | None = None,
    ) -> dict:
        suggestions = list(categories or [])
        layers_attempted: list[dict] = []

        # Step 1: Out-of-scope check on complete input (title + description)
        if outside_service_scope(text):
            layers_attempted.append({"layer": "scope", "outcome": "out_of_scope"})
            return self._build_fallback(
                categories=suggestions,
                hazard=hazard,
                decision_state="out_of_scope",
                mechanism="out_of_scope",
                model_name="scope-guard-v1",
                model_version=self.policy_version,
                reason="This does not appear to be a service booking. Choose a category manually if you still want to post a job.",
                layers_attempted=layers_attempted,
            )

        # Step 2: Minimum meaningful input check (Unicode-safe character count)
        if significant_char_count(text) < 8:
            layers_attempted.append({"layer": "validation", "outcome": "too_short"})
            fallback = self._build_fallback(
                categories=suggestions,
                hazard=hazard,
                decision_state="needs_clarification",
                mechanism="clarification_required",
                model_name=self.model_name,
                model_version=self.model_version,
                reason="Description is too short to classify reliably.",
                layers_attempted=layers_attempted,
            )
            fallback["details"]["clarification"] = clarification(
                text, suggestions, previous_questions=previous_questions, reason_hint=fallback["details"]["reason"]
            )
            return fallback

        # Step 3: Multi-service check across distinct clauses
        multi = _detect_multiple_services(text, categories)
        if len(multi) >= 2:
            layers_attempted.append({"layer": "multi_service", "outcome": "multiple_candidates", "candidates": multi})
            ordered_suggestions = [c for c in multi if c in suggestions] + [c for c in suggestions if c not in multi]
            fallback = self._build_fallback(
                categories=ordered_suggestions or multi,
                hazard=hazard,
                decision_state="needs_clarification",
                mechanism="clarification_required",
                model_name="multi-service-guard-v1",
                model_version=self.policy_version,
                reason=f"Your request mentions multiple services ({', '.join(multi[:3])}). Please choose which primary service to handle first.",
                layers_attempted=layers_attempted,
                evidence={"multipleServices": multi},
            )
            fallback["details"]["multipleServices"] = multi
            fallback["details"]["clarification"] = clarification(
                text, ordered_suggestions or multi, multiple_services=multi, previous_questions=previous_questions
            )
            return fallback

        # Step 4: Safe candidate retrieval (optional local semantic embeddings + lexical examples)
        semantic_candidates: list[dict] = []
        semantic_available = False
        lexical_available = False
        retrieval_error = None
        index_obj = None
        try:
            index_obj = retrieval()
            ret_health = index_obj.health()
            semantic_available = bool(ret_health.get("semanticAvailable"))
            lexical_available = bool(ret_health.get("lexicalAvailable"))
            semantic_candidates = index_obj.candidates(text)
            layers_attempted.append({
                "layer": "retrieval",
                "outcome": "ok" if semantic_candidates else ("available_empty" if semantic_available else "semantic_unavailable"),
            })
        except Exception as exc:
            retrieval_error = type(exc).__name__
            layers_attempted.append({"layer": "retrieval", "outcome": f"error:{retrieval_error}"})
            logger.warning("Candidate retrieval failed safely: %s", retrieval_error)

        evidence: dict = {
            "localModelProbability": None,
            "margin": None,
            "trainingExampleSimilarity": None,
            "semanticSimilarity": semantic_candidates[0]["similarity"] if semantic_candidates else None,
            "semanticTopCategory": semantic_candidates[0]["category"] if semantic_candidates else None,
            "keywordEvidence": None,
            "llmConfidence": None,
            "mechanismAgreement": None,
            "categoryValidated": False,
        }

        kw_analysis = analyze_keywords(text)
        evidence["keywordEvidence"] = kw_analysis["evidence"]

        model_predicted_other = False
        decided: dict | None = None

        # Step 5: Local ML classifier (if loaded)
        if self.model is not None and not skip_model:
            try:
                probabilities = self.model.predict_proba([text])[0]
                index = int(probabilities.argmax())
                sorted_probabilities = sorted(probabilities, reverse=True)
                margin = float(sorted_probabilities[0] - sorted_probabilities[1]) if len(sorted_probabilities) > 1 else 1.0
                prob = float(probabilities[index])

                similarity = 0.0
                if self.vectorizer is not None and self.examples:
                    query_vector = self.vectorizer.transform([text])
                    if self.example_vectors is None:
                        self.example_vectors = self.vectorizer.transform(self.examples)
                    from sklearn.metrics.pairwise import cosine_similarity
                    similarity = float(cosine_similarity(query_vector, self.example_vectors).max())

                raw_label = str(self.model.classes_[index]).replace("_", " ").title()
                mapped_label = _MODEL_CATEGORY_MAP.get(raw_label, raw_label)
                resolved_ml_category = (
                    None
                    if mapped_label == "Other"
                    else resolve_category_name(mapped_label, categories) if categories is not None else mapped_label
                )

                evidence["localModelProbability"] = round(prob, 4)
                evidence["margin"] = round(margin, 4)
                evidence["trainingExampleSimilarity"] = round(similarity, 4)

                if categories:
                    probabilities_by_name = {canonical(str(name)): float(p) for name, p in zip(self.model.classes_, probabilities)}
                    suggestions.sort(key=lambda name: probabilities_by_name.get(canonical(name), 0.0), reverse=True)

                strong_thresholds = (
                    prob >= self.thresholds["confidence"]
                    and margin >= self.thresholds["margin"]
                    and similarity >= self.thresholds["similarity"]
                )
                if mapped_label == "Other" and strong_thresholds:
                    model_predicted_other = True

                semantic_contradicts = (
                    bool(semantic_candidates)
                    and semantic_candidates[0]["similarity"] >= self.thresholds.get("semantic_contradiction_similarity", 0.75)
                    and resolved_ml_category is not None
                    and canonical(resolved_ml_category) != semantic_candidates[0]["category"]
                )

                if strong_thresholds and resolved_ml_category and not semantic_contradicts:
                    evidence["categoryValidated"] = True
                    evidence["mechanismAgreement"] = "local_ml_strong"
                    decided = {
                        "category": resolved_ml_category,
                        "confidence": round(prob, 4),
                        "layer": "model",
                        "mechanism": "local_ml",
                        "model_name": self.model_name,
                        "model_version": self.model_version,
                        "confidence_kind": "local_model_uncalibrated_probability",
                        "reason": "Matched using the local classification model.",
                    }
                    layers_attempted.append({"layer": "model", "outcome": "accepted", "category": resolved_ml_category})
                else:
                    outcome = "semantic_contradiction" if semantic_contradicts else ("predicted_other" if model_predicted_other else "uncertain")
                    layers_attempted.append({"layer": "model", "outcome": outcome})
            except Exception as exc:
                layers_attempted.append({"layer": "model", "outcome": f"error:{type(exc).__name__}"})
                logger.warning("Local ML model failed during classify (%s); falling back", type(exc).__name__)

        # Step 6: Optional Groq LLM when local ML did not decide
        groq_status: str | None = None
        if decided is None:
            llm_categories = suggestions if categories is not None else []
            llm = groq_classify(text, llm_categories)
            if llm:
                evidence["llmConfidence"] = llm["confidence"]
                if llm["category"] == "unclear":
                    groq_status = "unclear"
                    layers_attempted.append({"layer": "llm", "outcome": "unclear", "model": llm.get("model")})
                    fallback = self._build_fallback(
                        categories=suggestions,
                        hazard=hazard,
                        decision_state="needs_clarification",
                        mechanism="clarification_required",
                        model_name=llm.get("model") or os.getenv("GROQ_MODEL", "groq-llm"),
                        model_version=llm.get("model") or os.getenv("GROQ_MODEL", "groq-llm"),
                        layer="llm",
                        reason=llm.get("reason") or "More details are needed before choosing a category.",
                        layers_attempted=layers_attempted,
                        evidence=evidence,
                    )
                    fallback["details"].update(
                        semanticCandidates=semantic_candidates,
                        semanticAvailable=semantic_available,
                        lexicalAvailable=lexical_available,
                        retrievalError=retrieval_error,
                        clarification=clarification(text, suggestions, previous_questions=previous_questions, reason_hint=llm.get("reason")),
                    )
                    return fallback
                if llm["category"] == "new_service":
                    groq_status = "new_service"
                    layers_attempted.append({"layer": "llm", "outcome": "new_service", "model": llm.get("model")})
                    fallback = self._build_fallback(
                        categories=suggestions,
                        hazard=hazard,
                        decision_state="unsupported_service",
                        mechanism="unsupported_service",
                        model_name=llm.get("model") or os.getenv("GROQ_MODEL", "groq-llm"),
                        model_version=llm.get("model") or os.getenv("GROQ_MODEL", "groq-llm"),
                        layer="llm",
                        reason=llm.get("reason") or "Service not available yet",
                        layers_attempted=layers_attempted,
                        evidence=evidence,
                    )
                    fallback["details"].update(
                        unsupportedService=True,
                        semanticCandidates=semantic_candidates,
                        semanticAvailable=semantic_available,
                        lexicalAvailable=lexical_available,
                        retrievalError=retrieval_error,
                    )
                    return fallback
                resolved_llm = resolve_category_name(llm["category"], categories) if categories is not None else llm["category"]
                if resolved_llm and llm["confidence"] >= self.thresholds.get("llm_confidence", 0.65):
                    evidence["categoryValidated"] = True
                    evidence["mechanismAgreement"] = "groq_llm_verified_category"
                    model_id = llm.get("model") or os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
                    decided = {
                        "category": resolved_llm,
                        "confidence": round(float(llm["confidence"]), 4),
                        "layer": "llm",
                        "mechanism": "groq_llm",
                        "model_name": model_id,
                        "model_version": model_id,
                        "confidence_kind": "llm_self_reported_uncalibrated",
                        "reason": llm.get("reason") or "Classified using Groq fallback reasoning.",
                    }
                    layers_attempted.append({"layer": "llm", "outcome": "accepted", "category": resolved_llm, "model": model_id})
                else:
                    layers_attempted.append({"layer": "llm", "outcome": "below_threshold_or_invalid"})
            else:
                layers_attempted.append({"layer": "llm", "outcome": "skipped_or_unavailable"})

        # Step 7: Conservative keyword fallback (never runs if Groq explicitly said unclear or new_service)
        if decided is None and groq_status is None:
            kw_result = classify_text(text)
            raw_kw_cat = kw_result["category"]
            resolved_kw = (
                resolve_category_name(raw_kw_cat, categories)
                if categories is not None
                else raw_kw_cat
            )
            strength = kw_result["details"].get("evidenceStrength")
            accepted = (
                resolved_kw is not None
                and resolved_kw != "General Maintenance"
                and raw_kw_cat != "General Maintenance"
                and strength in {"strong", "moderate"}
                and kw_result["confidence"] >= 0.6
            )
            if accepted:
                evidence["categoryValidated"] = True
                evidence["mechanismAgreement"] = f"keyword_{strength}"
                decided = {
                    "category": resolved_kw,
                    "confidence": round(float(kw_result["confidence"]), 4),
                    "layer": "keyword",
                    "mechanism": "keyword_fallback",
                    "model_name": "keyword-fallback-v1",
                    "model_version": "keyword-fallback-v1",
                    "confidence_kind": "heuristic_keyword_uncalibrated",
                    "reason": "Matched using conservative keyword rules.",
                }
                layers_attempted.append({"layer": "keyword", "outcome": "accepted", "category": resolved_kw})
            else:
                layers_attempted.append({"layer": "keyword", "outcome": f"rejected:{strength}"})

        # Step 8: Resolve final classified outcome & generate category-dependent info strictly AFTER decision
        if decided is not None:
            final_category = decided["category"]
            guidance = category_guidance(final_category)
            subcat = None
            if index_obj is not None:
                try:
                    subcat = index_obj.subcategory(text, final_category)
                except Exception:
                    subcat = None
            details = {
                **hazard,
                **guidance,
                "categories": suggestions,
                "reason": decided["reason"],
                "confidenceKind": decided["confidence_kind"],
                "evidence": evidence,
                "margin": evidence["margin"],
                "similarity": evidence["trainingExampleSimilarity"],
                "semanticCandidates": semantic_candidates,
                "semanticAvailable": semantic_available,
                "lexicalAvailable": lexical_available,
                "retrievalError": retrieval_error,
                "subcategory": subcat,
            }
            return {
                "category": final_category,
                "confidence": decided["confidence"],
                "urgency": hazard["suggestedUrgency"],
                "status": "success",
                "decision_state": "classified",
                "layer": decided["layer"],
                "mechanism": decided["mechanism"],
                "model_name": decided["model_name"],
                "model_version": decided["model_version"],
                "layers_attempted": layers_attempted,
                "details": details,
            }

        # Step 9: Distinguish unsupported service vs clarification required
        has_any_candidate = bool(kw_analysis["ranked"]) or bool(semantic_candidates)
        if model_predicted_other and not has_any_candidate:
            decision_state = "unsupported_service"
            mechanism = "unsupported_service"
            reason = "This request does not match WadaLink's supported service categories yet."
        else:
            decision_state = "needs_clarification"
            mechanism = "clarification_required"
            reason = "Need a bit more information to identify the right service category."

        fallback = self._build_fallback(
            categories=suggestions,
            hazard=hazard,
            decision_state=decision_state,
            mechanism=mechanism,
            model_name=self.model_name,
            model_version=self.model_version,
            reason=reason,
            layers_attempted=layers_attempted,
            evidence=evidence,
        )
        fallback["details"].update(
            margin=evidence["margin"],
            similarity=evidence["trainingExampleSimilarity"],
            semanticCandidates=semantic_candidates,
            semanticAvailable=semantic_available,
            lexicalAvailable=lexical_available,
            retrievalError=retrieval_error,
        )
        if decision_state == "unsupported_service":
            fallback["details"]["unsupportedService"] = True
        elif decision_state == "needs_clarification":
            fallback["details"]["clarification"] = clarification(
                text,
                suggestions,
                previous_questions=previous_questions,
            )
        return fallback
