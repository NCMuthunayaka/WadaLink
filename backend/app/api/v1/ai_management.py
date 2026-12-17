"""Operational AI administration. All endpoints require an administrator."""
from collections import Counter
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.ai.groq_classifier import classify as groq_classify, scrub_pii
from app.ai.retrieval import canonical, examples, invalidate_retrieval_cache, retrieval
from app.core.database import get_db
from app.core.dependencies import require_role
from app.models.admin_log import AdminLog
from app.models.ai_job import AITrainingJob
from app.models.ai_review import LabeledRequest, ModelRegistry, ReviewQueueStatus
from app.models.classification_log import ClassificationLog
from app.models.service_category import ServiceCategory
from app.models.user import User
from app.services.classification_service import ClassificationService

router = APIRouter(prefix="/admin/ai", tags=["AI Management"])
ROOT = Path(__file__).resolve().parents[4]


@router.get("/overview")
def overview(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    counts = dict(db.query(ClassificationLog.layer, func.count()).group_by(ClassificationLog.layer).all())
    state_counts = dict(db.query(ClassificationLog.decision_state, func.count()).group_by(ClassificationLog.decision_state).all())
    mechanism_counts = dict(db.query(ClassificationLog.mechanism, func.count()).group_by(ClassificationLog.mechanism).all())
    total = sum(counts.values())
    successful = db.query(ClassificationLog).filter(ClassificationLog.status == "success").count()
    clarification_count = state_counts.get("needs_clarification", 0)
    unsupported_count = state_counts.get("unsupported_service", 0)
    manual_count = state_counts.get("manual_selection", 0) + counts.get("user", 0) - state_counts.get("needs_clarification", 0) - state_counts.get("unsupported_service", 0)
    manual_count = max(0, state_counts.get("manual_selection", 0))

    # Explicitly bounded latency sample; historical records without timing are excluded.
    recent = db.query(ClassificationLog).order_by(ClassificationLog.classification_id.desc()).limit(1000).all()
    latency = sorted(
        float(r.output_json["latencyMs"])
        for r in recent
        if r.output_json and isinstance(r.output_json.get("latencyMs"), (int, float))
    )
    ret_health = retrieval().health()
    return {
        "totalClassifications": total,
        "successfulClassifications": successful,
        "clarificationCount": clarification_count,
        "clarificationRate": (clarification_count / total) if total else None,
        "unsupportedCount": unsupported_count,
        "unsupportedRate": (unsupported_count / total) if total else None,
        "manualCount": manual_count,
        "manualRate": (manual_count / total) if total else None,
        "decisionStateCounts": {k or "legacy": v for k, v in state_counts.items()},
        "mechanismCounts": {k or "legacy": v for k, v in mechanism_counts.items()},
        "layerCounts": counts,
        "layerRates": {key: counts.get(key, 0) / total if total else None for key in ["model", "llm", "keyword", "user", "admin"]},
        "meanLatencyMs": sum(latency) / len(latency) if latency else None,
        "p95LatencyMs": latency[min(len(latency) - 1, int(len(latency) * 0.95))] if latency else None,
        "latencySampleSize": len(latency),
        "health": ClassificationService.pipeline.health(),
        "semanticAvailable": bool(ret_health.get("semanticAvailable")),
        "lexicalAvailable": bool(ret_health.get("lexicalAvailable")),
    }


@router.get("/training-data")
def training_data(
    status: str = "approved",
    search: str = "",
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    approved_rows = db.query(LabeledRequest).filter(LabeledRequest.status == ReviewQueueStatus.APPROVED).all()
    labels_by_key: dict[str, set[str]] = {}
    counts_by_key: dict[str, int] = {}
    for apr in approved_rows:
        key = " ".join(scrub_pii(apr.input_text).casefold().split())
        cat_c = canonical(apr.suggested_category)
        labels_by_key.setdefault(key, set()).add("ac_refrigeration" if cat_c == "hvac" else cat_c)
        counts_by_key[key] = counts_by_key.get(key, 0) + 1

    query = db.query(LabeledRequest)
    if status != "all":
        query = query.filter(LabeledRequest.status == status)
    if search:
        query = query.filter(LabeledRequest.input_text.ilike("%" + search[:200] + "%"))
    total = query.count()
    rows = query.order_by(LabeledRequest.labeled_id.desc()).offset(offset).limit(limit).all()
    items = []
    for row in rows:
        prediction = (
            db.query(ClassificationLog)
            .filter(ClassificationLog.request_id == row.request_id)
            .order_by(ClassificationLog.classification_id)
            .first()
        )
        key = " ".join(scrub_pii(row.input_text).casefold().split())
        has_conflict = len(labels_by_key.get(key, set())) > 1
        duplicate_count = counts_by_key.get(key, 0)
        items.append(
            {
                "id": row.labeled_id,
                "requestId": row.request_id,
                "text": row.input_text,
                "category": row.suggested_category,
                "status": row.status,
                "reviewedBy": row.reviewed_by,
                "confidence": row.confidence,
                "feedback": row.feedback_details,
                "conflictDetected": has_conflict,
                "duplicateCount": duplicate_count,
                "originalPrediction": {
                    "categoryId": prediction.category_id,
                    "source": prediction.layer,
                    "mechanism": prediction.mechanism,
                    "modelVersion": prediction.model_version,
                    "confidence": float(prediction.confidence_score or 0),
                    "details": prediction.output_json,
                }
                if prediction
                else None,
            }
        )
    conflict_keys = sum(1 for vals in labels_by_key.values() if len(vals) > 1)
    return {"items": items, "total": total, "offset": offset, "limit": limit, "conflictGroups": conflict_keys}


@router.get("/dataset")
def dataset(_: User = Depends(require_role("admin"))):
    path = ROOT / "ml/data/raw/data_clean.csv"
    if not path.exists():
        return {"available": False}
    import csv

    with path.open(encoding="utf-8-sig", newline="") as source:
        rows = list(csv.DictReader(source))
    groups = {}
    for row in rows:
        groups.setdefault(" ".join(row["text"].casefold().split()), set()).add((row["category"], row["subcategory"]))
    return {
        "available": True,
        "rows": len(rows),
        "categories": dict(Counter(r["category"] for r in rows)),
        "languages": dict(Counter(r["language"] for r in rows)),
        "duplicates": len(rows) - len(groups),
        "conflicts": sum(len(labels) > 1 for labels in groups.values()),
        "provenance": dict(Counter(r["source"] for r in rows)),
    }


@router.get("/categories")
def categories(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    return [
        {"id": r.category_id, "name": r.category_name, "parentId": r.parent_category_id, "active": r.is_active}
        for r in db.query(ServiceCategory).order_by(ServiceCategory.category_name).all()
    ]


class CategoryStatus(BaseModel):
    active: bool


class SpecializationUpdate(BaseModel):
    subcategoryId: int
    enabled: bool = True


@router.post("/specializations/{provider_id}")
def specialization(
    provider_id: int,
    payload: SpecializationUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    from app.models.provider import Provider

    provider = db.get(Provider, provider_id)
    child = db.get(ServiceCategory, payload.subcategoryId)
    if not provider or not child or not child.is_active or not child.parent_category_id:
        raise HTTPException(422, "Choose an existing provider and active subcategory")
    if not any(c.category_id == child.parent_category_id for c in provider.service_categories):
        raise HTTPException(422, "Provider must have the approved parent category first")
    if payload.enabled and child not in provider.service_categories:
        provider.service_categories.append(child)
    elif not payload.enabled and child in provider.service_categories:
        provider.service_categories.remove(child)
    db.add(
        AdminLog(
            admin_id=admin.user_id,
            action_type="ai_provider_specialization",
            target_type="provider",
            target_id=provider_id,
            reason=f"{child.category_id}: {payload.enabled}",
        )
    )
    db.commit()
    return {"providerId": provider_id, "subcategoryId": child.category_id, "enabled": payload.enabled}


@router.post("/categories/{category_id}/status")
def category_status(
    category_id: int,
    payload: CategoryStatus,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    row = db.get(ServiceCategory, category_id)
    if not row:
        raise HTTPException(404, "Category not found")
    row.is_active = payload.active
    db.add(
        AdminLog(
            admin_id=admin.user_id,
            action_type="ai_category_status",
            target_type="service_category",
            target_id=category_id,
            reason=str(payload.active),
        )
    )
    db.commit()
    invalidate_retrieval_cache()
    ClassificationService._cache.clear()
    return {"id": category_id, "active": row.is_active}


@router.post("/categories/import-subcategories")
def import_subcategories(db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    parents = {canonical(r.category_name): r for r in db.query(ServiceCategory).filter(ServiceCategory.parent_category_id.is_(None)).all()}
    existing = {r.category_name.casefold(): r for r in db.query(ServiceCategory).all()}
    added, conflicts = 0, []
    for key, name in sorted({(canonical(r["category"]), r["subcategory"].replace("_", " ").capitalize()) for r in examples()}):
        if key not in parents:
            continue
        parent = parents[key]
        if name.casefold() in existing:
            if existing[name.casefold()].parent_category_id != parent.category_id:
                conflicts.append(name)
            continue
        child = ServiceCategory(category_name=name, parent_category_id=parent.category_id, is_active=True)
        db.add(child)
        existing[name.casefold()] = child
        added += 1
    db.add(
        AdminLog(
            admin_id=admin.user_id,
            action_type="ai_subcategory_import",
            target_type="service_category",
            reason=f"Added {added}; conflicts {len(conflicts)}",
        )
    )
    db.commit()
    invalidate_retrieval_cache()
    ClassificationService._cache.clear()
    return {"added": added, "conflictsRequireReview": conflicts}


@router.get("/history")
def history(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    rows = (
        db.query(AdminLog)
        .filter(
            or_(
                AdminLog.action_type.like("ai_%"),
                AdminLog.action_type.like("unmatched_request_%"),
                AdminLog.action_type.like("category_proposal_%"),
                AdminLog.action_type == "request_reassign_category",
            )
        )
        .order_by(AdminLog.log_id.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": r.log_id,
            "action": r.action_type,
            "reviewer": r.admin_id,
            "targetId": r.target_id,
            "reason": r.reason,
            "createdAt": r.created_at,
        }
        for r in rows
    ]


@router.get("/models")
def models(db: Session = Depends(get_db), _: User = Depends(require_role("admin"))):
    registry = [
        {
            "id": m.model_id,
            "modelName": m.model_name,
            "modelVersion": m.model_version,
            "validationAccuracy": m.validation_accuracy,
            "status": m.status,
            "createdAt": m.created_at,
        }
        for m in db.query(ModelRegistry).order_by(ModelRegistry.model_id.desc()).limit(20).all()
    ]
    return {
        "health": ClassificationService.pipeline.health(),
        "registry": registry,
        "jobs": [
            {
                "id": r.job_id,
                "status": r.status,
                "requestedBy": r.requested_by,
                "createdAt": r.created_at,
                "completedAt": r.completed_at,
                "report": r.report,
                "error": r.error,
            }
            for r in db.query(AITrainingJob).order_by(AITrainingJob.job_id.desc()).limit(50).all()
        ],
    }


@router.post("/health/probe-llm")
def probe_llm(admin: User = Depends(require_role("admin")), db: Session = Depends(get_db)):
    """Explicit admin probe to test live Groq reachability when authorized."""
    health = ClassificationService.pipeline.health()
    if not health.get("llmConfigured"):
        return {"ok": False, "reason": "GROQ_API_KEY is not configured.", "health": health}
    if not health.get("llmAuthorized"):
        return {"ok": False, "reason": "AI_ALLOW_EXTERNAL is false; external LLM calls are disabled.", "health": health}
    sample = groq_classify("My kitchen sink pipe is leaking", ["Plumbing", "Electrical"])
    db.add(
        AdminLog(
            admin_id=admin.user_id,
            action_type="ai_llm_probe",
            target_type="ai_system",
            reason="ok" if sample else "unavailable",
        )
    )
    db.commit()
    return {
        "ok": sample is not None,
        "result": sample,
        "health": ClassificationService.pipeline.health(),
    }


@router.post("/models/train", status_code=202)
def train(db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    # Serialize queue submissions against this admin; the worker serializes artifact writes.
    db.query(User).filter(User.user_id == admin.user_id).with_for_update().first()
    if db.query(AITrainingJob).filter(AITrainingJob.status.in_(["queued", "running"])).count():
        raise HTTPException(409, "A training job is already queued or running")
    job = AITrainingJob(requested_by=admin.user_id, status="queued")
    db.add(job)
    db.flush()
    db.add(AdminLog(admin_id=admin.user_id, action_type="ai_training_queued", target_type="ai_training_job", target_id=job.job_id))
    db.commit()
    return {"id": job.job_id, "status": job.status}


@router.post("/models/{job_id}/promote")
def promote(job_id: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    job = db.query(AITrainingJob).filter(AITrainingJob.job_id == job_id).with_for_update().first()
    if not job:
        raise HTTPException(404, "Candidate not found")
    if job.status != "candidate" or not job.report or not job.report.get("eligible"):
        raise HTTPException(409, "Candidate requires independent validation and must meet the incumbent quality gate")
    from app.services.model_release import release

    release(job, db, admin)
    return {"id": job_id, "status": job.status, "health": ClassificationService.pipeline.health()}


@router.post("/models/{job_id}/rollback")
def rollback(job_id: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    job = db.query(AITrainingJob).filter(AITrainingJob.job_id == job_id).with_for_update().first()
    if not job or job.status != "active":
        raise HTTPException(409, "Select the active deployment to roll back")
    from app.services.model_release import release

    release(job, db, admin, rollback=True)
    return {"id": job_id, "status": job.status, "health": ClassificationService.pipeline.health()}
