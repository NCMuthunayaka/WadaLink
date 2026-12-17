"""Comprehensive regression tests for Master AI Enhancement requirements."""
import json
from types import SimpleNamespace
import httpx
import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from app.ai import groq_classifier
from app.ai.context import language, significant_char_count, urgency_assessment
from app.ai.keyword_fallback import analyze_keywords, classify_text
from app.ai.pipeline import ClassificationPipeline, category_guidance
from app.ai.retrieval import resolve_category_name
from app.models.ai_job import AITrainingJob
from app.models.ai_review import LabeledRequest, ModelRegistry
from app.models.classification_log import ClassificationLog
from app.models.customer import Customer
from app.models.provider import ApprovalStatus, Provider
from app.models.provider_score import ProviderScore
from app.models.service_category import ServiceCategory
from app.models.service_request import RequestStatus, ServiceRequest
from app.models.user import User
from app.scripts.bootstrap_admin import create_admin
from app.services.admin_service import reassign_service_request_category
from app.services.classification_service import ClassificationService
from app.services.matching_service import MatchingService
from app.services.model_release import release
from tests.m1.helpers import bearer, register


def _admin_headers(client, session_factory):
    with session_factory() as db:
        create_admin(db, "AI Admin", "master-ai-admin@example.com", "AdminPass1234!")
    res = client.post("/api/v1/auth/login", json={"email": "master-ai-admin@example.com", "password": "AdminPass1234!"})
    return bearer(res.json()["access_token"])


def test_seeded_taxonomy_aliases_resolve_cleanly():
    seeded = ["Electrician", "Plumbing", "AC Repair", "Carpentry", "Masonry"]
    assert resolve_category_name("Electrical", seeded) == "Electrician"
    assert resolve_category_name("HVAC", seeded) == "AC Repair"
    assert resolve_category_name("Masonry Tiling", seeded) == "Masonry"


def test_groq_unclear_is_never_overridden_by_keywords(monkeypatch):
    import app.ai.pipeline as pipeline_mod

    p = ClassificationPipeline()
    p.model = None
    monkeypatch.setattr(pipeline_mod, "groq_classify", lambda *_: {"category": "unclear", "confidence": 0.9, "model": "llama-3.3-70b-versatile", "reason": "Need appliance vs wiring detail"})
    result = p.classify("Water heater issue", "The water heater is not working properly", ["Electrical", "Plumbing"])
    assert result["decision_state"] == "needs_clarification"
    assert result["status"] == "fallback"
    assert result["layer"] == "llm"
    assert result["details"]["clarification"]["question"]


def test_groq_new_service_returns_unsupported_service(monkeypatch):
    import app.ai.pipeline as pipeline_mod

    p = ClassificationPipeline()
    p.model = None
    monkeypatch.setattr(pipeline_mod, "groq_classify", lambda *_: {"category": "new_service", "confidence": 0.92, "model": "llama-3.3-70b-versatile", "reason": "Drone cinematography not listed"})
    result = p.classify("Drone shoot", "Need an aerial wedding drone pilot with 4K video", ["Electrical", "Plumbing"])
    assert result["decision_state"] == "unsupported_service"
    assert result["status"] == "fallback"
    assert result["details"]["unsupportedService"] is True
    assert result["model_name"] == "llama-3.3-70b-versatile"


def test_groq_attribution_uses_configured_model_id(monkeypatch):
    import app.ai.pipeline as pipeline_mod

    p = ClassificationPipeline()
    p.model = None
    monkeypatch.setattr(pipeline_mod, "groq_classify", lambda *_: {"category": "Electrical", "confidence": 0.88, "model": "llama-3.3-70b-versatile"})
    result = p.classify("Outlet", "Flickering dining light switch needs inspection", ["Electrical", "Plumbing"])
    assert result["decision_state"] == "classified"
    assert result["layer"] == "llm"
    assert result["mechanism"] == "groq_llm"
    assert result["model_name"] == "llama-3.3-70b-versatile"
    assert result["model_version"] == "llama-3.3-70b-versatile"


def test_multi_service_detection_and_hazards_preserved():
    p = ClassificationPipeline()
    p.model = None
    result = p.classify(
        "Storm damage",
        "My roof is leaking and the electrical wiring is damaged with sparks",
        ["Roofing Waterproofing", "Electrical", "Plumbing"],
    )
    assert result["decision_state"] == "needs_clarification"
    assert len(result["details"].get("multipleServices", [])) >= 2
    assert "electrical hazard" in result["details"]["riskIndicators"]
    assert len(result["details"]["safetyTips"]) >= 1
    assert result["urgency"] == "high"


def test_category_dependent_info_never_leaks_unrelated_advice():
    elec = category_guidance("Electrician")
    plumb = category_guidance("Plumbing")
    assert "electrician" in elec["credentials"].lower()
    assert "plumbing" not in elec["credentials"].lower()
    assert "plumbing" in plumb["credentials"].lower()
    assert elec["estimateStatus"] == "unavailable"


def test_multilingual_unicode_and_negation_handling():
    assert language("විදුලි වයර් ගැටලුවක්") == "si"
    assert language("தண்ணீர் குழாய் கசிவு") == "ta"
    assert language("gedara watura enawa pipa eka kadalai") == "singlish"
    assert language("මගේ AC එක cool නෑ") == "mixed"
    assert significant_char_count("කැඩුණු") >= 3

    negated = analyze_keywords("I do not need electrical repair, my plumbing pipe is broken")
    assert "Electrical" not in negated["evidence"]
    assert "Plumbing" in negated["evidence"]


def test_independent_hazards_preserved_even_on_short_or_oos():
    p = ClassificationPipeline()
    p.model = None
    oos = p.classify(None, "Write me a poem about electrical sparks and gas leak", ["Electrical"])
    assert oos["decision_state"] == "out_of_scope"
    assert oos["urgency"] == "emergency"
    assert len(oos["details"]["safetyTips"]) >= 1

    short = p.classify(None, "fire", ["Electrical"])
    assert short["urgency"] == "emergency"
    assert len(short["details"]["safetyTips"]) >= 1


def test_retrieval_failure_does_not_crash_classification(monkeypatch):
    import app.ai.pipeline as pipeline_mod

    monkeypatch.setattr(pipeline_mod, "retrieval", lambda: (_ for _ in ()).throw(RuntimeError("index failed")))
    p = ClassificationPipeline()
    result = p.classify("Broken sink", "The kitchen water pipe is leaking water under the sink", ["Plumbing", "Electrical"])
    assert result["status"] in {"success", "fallback"}
    assert result["details"]["retrievalError"] == "RuntimeError"


def test_groq_circuit_breaker_on_429_and_pii_scrubbing(monkeypatch):
    groq_classifier.reset_circuit_breaker()
    monkeypatch.setenv("AI_ALLOW_EXTERNAL", "true")
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setenv("AI_GROQ_COOLDOWN_SECONDS", "60")

    scrubbed = groq_classifier.scrub_pii("NIC 912345678V at 45/2 Temple Mawatha phone +94771234567")
    assert "912345678V" not in scrubbed
    assert "94771234567" not in scrubbed
    assert "Temple Mawatha" not in scrubbed

    calls = []

    def rate_limited(*args, **kwargs):
        calls.append(kwargs)
        return httpx.Response(429, headers={"Retry-After": "10"}, request=httpx.Request("POST", args[0]))

    monkeypatch.setattr(groq_classifier.httpx, "post", rate_limited)
    assert groq_classifier.classify("Broken pump", ["Plumbing"]) is None
    assert groq_classifier.health()["circuitOpen"] is True
    # Subsequent call while circuit is open does not hit httpx.post
    assert groq_classifier.classify("Broken pump", ["Plumbing"]) is None
    assert len(calls) == 1
    groq_classifier.reset_circuit_breaker()


def test_duplicate_log_suppression_on_reclassify(client, session_factory, monkeypatch):
    monkeypatch.setattr("app.ai.pipeline.groq_classify", lambda *_: None)
    ClassificationService._cache.clear()
    ClassificationService._rate.clear()
    customer = register(client).json()
    headers = bearer(customer["access_token"])
    with session_factory() as db:
        db.add(ServiceCategory(category_name="Plumbing", is_active=True))
        db.commit()

    created = client.post("/api/v1/requests", headers=headers, json={
        "title": "Water leak",
        "description": "The kitchen water pipe is leaking badly under the sink",
        "address": "Colombo",
    })
    request_id = created.json()["id"]
    first_count = None
    with session_factory() as db:
        first_count = db.query(ClassificationLog).filter_by(request_id=request_id).count()
    assert client.post(f"/api/v1/requests/{request_id}/classify", headers=headers).status_code == 200
    with session_factory() as db:
        assert db.query(ClassificationLog).filter_by(request_id=request_id).count() == first_count


def test_matching_deterministic_ties_missing_coords_and_sort_price(client, session_factory):
    from sqlalchemy import create_engine
    from sqlalchemy.orm import Session
    from app.models.base import Base

    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        c_user = User(user_id=1, full_name="Cust", email="c@t.lk", password_hash="x", role="customer", account_status="active")
        p1_u = User(user_id=2, full_name="Prov One", email="p1@t.lk", password_hash="x", role="provider", account_status="active")
        p2_u = User(user_id=3, full_name="Prov Two", email="p2@t.lk", password_hash="x", role="provider", account_status="active")
        cat = ServiceCategory(category_name="Plumbing", is_active=True)
        db.add_all([c_user, p1_u, p2_u, cat])
        db.flush()
        db.add(Customer(customer_id=1))
        db.add_all([
            Provider(provider_id=2, approval_status=ApprovalStatus.APPROVED, service_categories=[cat], hourly_rate=500, service_radius_km=10, latitude=None, longitude=None),
            Provider(provider_id=3, approval_status=ApprovalStatus.APPROVED, service_categories=[cat], hourly_rate=200, service_radius_km=10, latitude=6.9271, longitude=79.8612),
        ])
        db.flush()
        req = ServiceRequest(customer_id=1, category_id=cat.category_id, title="Fix sink", description="Sink leaking", address="Colombo", latitude=6.9271, longitude=79.8612, budget_max=1000, status=RequestStatus.OPEN)
        db.add(req)
        db.commit()

        priced = MatchingService.match(db, req, preference="nearest", sort="price")
        assert priced["preference"] == "nearest"
        assert priced["providers"][0]["providerId"] == 3
        assert priced["providers"][1]["distanceKm"] is None
        assert "proximity" in priced["providers"][1]["missingFactors"]

        # Verify ProviderScore rank_position reflects weighted order rather than display price order.
        p2_score = db.query(ProviderScore).filter_by(request_id=req.request_id, provider_id=3).one()
        assert p2_score.rank_position == priced["providers"][0]["weightedRank"]


def test_admin_conflict_resolution_and_rollback_preserves_active_job(client, session_factory, tmp_path, monkeypatch):
    headers = _admin_headers(client, session_factory)
    with session_factory() as db:
        cat_a = ServiceCategory(category_name="Plumbing", is_active=True)
        cat_b = ServiceCategory(category_name="Electrical", is_active=True)
        db.add_all([cat_a, cat_b])
        db.flush()
        l1 = LabeledRequest(input_text="Fix sink drain", suggested_category="Plumbing", confidence=1.0, status="approved")
        l2 = LabeledRequest(input_text="Fix sink drain", suggested_category="Electrical", confidence=1.0, status="approved")
        db.add_all([l1, l2])
        db.commit()
        l2_id = l2.labeled_id

    assert client.get("/api/v1/admin/ai/approved-export", headers=headers).status_code == 409
    resolved = client.post(f"/api/v1/admin/ai/review-queue/{l2_id}/resolve-conflict", headers=headers, json={"category": "reject"})
    assert resolved.status_code == 200
    assert client.get("/api/v1/admin/ai/approved-export", headers=headers).status_code == 200

    # Test promotion + rollback restores prior active job and updates ModelRegistry
    import hashlib
    import app.services.model_release as mr

    model_a = Pipeline([("tfidf", TfidfVectorizer()), ("clf", LogisticRegression())]).fit(
        ["pipe leak", "broken tap", "other stuff", "random item"], ["plumbing", "plumbing", "other", "other"]
    )
    model_b = Pipeline([("tfidf", TfidfVectorizer()), ("clf", LogisticRegression())]).fit(
        ["pipe leak", "wiring spark", "other stuff", "random item"], ["plumbing", "electrical", "other", "other"]
    )
    monkeypatch.setattr(mr, "ROOT", tmp_path)
    live_path = tmp_path / "ml/models/service-category.joblib"
    live_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": model_a, "vectorizer": model_a.named_steps["tfidf"], "examples": ["pipe leak", "other stuff"]}, live_path)
    monkeypatch.setattr(ClassificationPipeline, "model_path", live_path)

    with session_factory() as db:
        admin = db.query(User).filter_by(role="admin").one()
        j1 = AITrainingJob(requested_by=admin.user_id, status="active", report={"artifactSha256": hashlib.sha256(live_path.read_bytes()).hexdigest(), "eligible": True, "test": {"accuracy": 0.88}})
        db.add(j1)
        db.flush()
        cand_dir = tmp_path / "ml/models/jobs" / "2"
        cand_dir.mkdir(parents=True, exist_ok=True)
        cand_file = cand_dir / "candidate.joblib"
        joblib.dump({"model": model_b, "vectorizer": model_b.named_steps["tfidf"], "examples": ["pipe leak", "other stuff"]}, cand_file)
        sha_b = hashlib.sha256(cand_file.read_bytes()).hexdigest()
        j2 = AITrainingJob(requested_by=admin.user_id, status="candidate", report={"artifactSha256": sha_b, "eligible": True, "test": {"accuracy": 0.9}})
        db.add(j2)
        db.commit()

        release(j2, db, admin, rollback=False)
        assert j2.status == "active"
        assert db.get(AITrainingJob, j1.job_id).status == "superseded"
        assert db.query(ModelRegistry).filter_by(status="active").count() == 1

        release(j2, db, admin, rollback=True)
        assert j2.status == "rolled_back"
        assert db.get(AITrainingJob, j1.job_id).status == "active"
        assert db.query(ModelRegistry).filter_by(status="active").count() == 1
