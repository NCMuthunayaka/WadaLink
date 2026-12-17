from pathlib import Path
import re
import json
import hashlib
import logging
import os
import time
from app.ai.context import normalize, language, clarification
from app.ai.retrieval import retrieval, canonical
from app.ai.groq_classifier import classify as groq_classify

from app.ai.keyword_fallback import classify_text
from app.ai.scope import outside_service_scope

try:
    import joblib
except ImportError:  # pragma: no cover
    joblib = None


class ClassificationPipeline:
    model_path = Path(__file__).resolve().parents[3] / "ml" / "models" / "service-category.joblib"

    def __init__(self):
        self.thresholds = json.loads(Path(__file__).with_name("threshold.json").read_text())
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
                logging.getLogger(__name__).warning("AI model loading failed: %s", self.load_error)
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

    def health(self):
        return {"modelAvailable": self.model is not None, "modelVersion": self.model_version,
                "artifactSha256": self.artifact_sha256, "loadError": self.load_error,
                "llmConfigured": bool(os.getenv("GROQ_API_KEY")),
                "llmAuthorized": os.getenv("AI_ALLOW_EXTERNAL", "false").lower() == "true"}

    def classify(self, title: str | None, description: str, categories=None) -> dict:
        start = time.perf_counter()
        try:
            result = self._classify(title, description, categories)
        except Exception:
            logging.getLogger(__name__).warning("AI inference failed; manual selection available")
            try:
                result = self._classify(title, description, categories, skip_model=True)
                result['details']['inferenceError'] = True
            except Exception:
                result = {'category': 'User Picks', 'confidence': 0.0, 'urgency': classify_text(description)['urgency'], 'status': 'fallback', 'layer': 'user', 'model_name': self.model_name, 'details': {'safetyTips': [], 'categories': categories or [], 'reason': 'Automatic classification is unavailable'}}
        result['details'].update(language=language(description), modelVersion=self.model_version,
                                 latencyMs=round((time.perf_counter()-start)*1000, 2))
        if not outside_service_scope(description):
            index = retrieval()
            semantic = index.candidates(f"{title or ''} {description}")
            result['details']['semanticCandidates'] = semantic
            if semantic and semantic[0]['similarity'] >= .75 and result['status'] == 'success' and canonical(result['category']) != semantic[0]['category']:
                result.update(category='User Picks', confidence=0.0, status='fallback', layer='user')
                result['details']['reason'] = 'Classification evidence disagrees; please clarify.'
            if result['status'] == 'success':
                result['details']['subcategory'] = index.subcategory(description, result['category'])
            result['details']['semanticAvailable'] = index.semantic is not None
        if result['status'] == 'fallback':
            result['details']['clarification'] = clarification(description, result['details'].get('categories', []))
        result['details']['latencyMs'] = round((time.perf_counter()-start)*1000, 2)
        return result

    def _classify(self, title, description, categories, skip_model=False):
        suggestions = list(categories or [])
        text = normalize(f"{title or ''} {description}")
        if outside_service_scope(text):
            return {'category': 'User Picks', 'confidence': 0.0, 'urgency': 'medium',
                    'status': 'fallback', 'layer': 'user', 'model_name': self.model_name,
                    'details': {'safetyTips': [], 'categories': suggestions,
                                'reason': 'This does not appear to be a service booking. Choose a category manually if you need a service professional.'}}
        if len(re.sub(r"\W", "", text)) < 8:
            return {
                "category": "User Picks",
                "confidence": 0.0,
                "urgency": classify_text(text or "repair")["urgency"],
                "details": {"safetyTips": [], "categories": categories or [], "reason": "Description is too short to classify reliably."},
                "status": "fallback",
                "model_name": self.model_name,
                "layer": "user",
            }
        if self.model and not skip_model:
            probabilities = self.model.predict_proba([text])[0]
            index = probabilities.argmax()
            sorted_probabilities = sorted(probabilities, reverse=True)
            margin = float(sorted_probabilities[0] - sorted_probabilities[1]) if len(sorted_probabilities) > 1 else 1.0
            similarity = 0.0
            if self.vectorizer is not None and self.examples:
                query_vector = self.vectorizer.transform([text])
                example_vectors = self.example_vectors
                if example_vectors is None:
                    example_vectors = self.vectorizer.transform(self.examples)
                    self.example_vectors = example_vectors
                from sklearn.metrics.pairwise import cosine_similarity
                similarity = float(cosine_similarity(query_vector, example_vectors).max())
            result = classify_text(text)
            category_name = str(self.model.classes_[index]).replace("_", " ").title()
            result["category"] = {
                "Hvac": "HVAC",
                "Ac Refrigeration": "HVAC",
                "Electrical": "Electrical",
                "Plumbing": "Plumbing",
            }.get(category_name, category_name)
            result["confidence"] = round(float(probabilities[index]), 4)
            result['details']['confidenceKind'] = 'local_model_uncalibrated_probability'
            result["details"]["margin"] = round(margin, 4)
            result["details"]["similarity"] = round(similarity, 4)
            result["status"] = "success" if result["confidence"] >= self.thresholds['confidence'] and margin >= self.thresholds['margin'] and similarity >= self.thresholds['similarity'] and result["category"] != "Other" else "fallback"
            result['layer'] = 'model'
            if categories:
                probabilities_by_name = {str(name).replace('_', ' ').casefold(): float(prob) for name, prob in zip(self.model.classes_, probabilities)}
                suggestions.sort(key=lambda name: probabilities_by_name.get(name.casefold(), 0), reverse=True)
            if categories is not None and result['category'] not in categories:
                result['status'] = 'fallback'
            if result["status"] == "fallback":
                result["category"] = "User Picks"
        else:
            result = classify_text(text)
            result['status'] = 'fallback'
        if result['status'] != 'success':
            llm = groq_classify(text, categories or [])
            if llm and llm['category'] in (categories or []) and llm['confidence'] >= self.thresholds.get('llm_confidence', 0.65):
                result.update(llm, layer='llm', status='success')
                result['details']['confidenceKind'] = 'llm_self_reported_uncalibrated'
            elif llm and llm['category'] == 'new_service':
                result.update(category='User Picks', layer='user', status='fallback', confidence=0.0)
                result['details']['reason'] = 'Service not available yet'
            else:
                keyword = classify_text(text)
                accepted = keyword['confidence'] >= 0.6 and keyword['category'] != 'General Maintenance'
                accepted = accepted and (not categories or keyword['category'] in categories)
                result.update(keyword)
                result.update(layer='keyword' if accepted else 'user', status='success' if accepted else 'fallback')
                if not accepted:
                    result.update(category='User Picks', confidence=0.0)
        result['details']['categories'] = suggestions
        result["model_name"] = self.model_name
        return result

