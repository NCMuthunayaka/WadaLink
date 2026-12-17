"""Operational AI administration. All endpoints require an administrator."""
from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import require_role
from app.models.user import User
from app.models.ai_job import AITrainingJob
from app.models.ai_review import LabeledRequest, ReviewQueueStatus
from app.models.classification_log import ClassificationLog
from app.models.service_category import ServiceCategory
from app.models.admin_log import AdminLog
from app.services.classification_service import ClassificationService
from app.ai.retrieval import canonical, examples, retrieval

router = APIRouter(prefix='/admin/ai', tags=['AI Management'])
ROOT = Path(__file__).resolve().parents[4]


@router.get('/overview')
def overview(db: Session = Depends(get_db), _: User = Depends(require_role('admin'))):
    counts = dict(db.query(ClassificationLog.layer, func.count()).group_by(ClassificationLog.layer).all())
    total = sum(counts.values())
    # Explicitly bounded latency sample; historical records without timing are excluded.
    recent = db.query(ClassificationLog).order_by(ClassificationLog.classification_id.desc()).limit(1000).all()
    latency = sorted(float(r.output_json['latencyMs']) for r in recent if r.output_json and isinstance(r.output_json.get('latencyMs'), (int, float)))
    return {'totalClassifications': total, 'successfulClassifications': db.query(ClassificationLog).filter(ClassificationLog.status == 'success').count(),
            'layerCounts': counts, 'layerRates': {key: counts.get(key, 0)/total if total else None for key in ['model', 'llm', 'keyword', 'user']},
            'meanLatencyMs': sum(latency)/len(latency) if latency else None,
            'p95LatencyMs': latency[min(len(latency)-1, int(len(latency)*.95))] if latency else None,
            'latencySampleSize': len(latency), 'health': ClassificationService.pipeline.health(),
            'semanticAvailable': retrieval().semantic is not None}


@router.get('/training-data')
def training_data(status: str = 'approved', search: str = '', offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=100), db: Session = Depends(get_db), _: User = Depends(require_role('admin'))):
    query = db.query(LabeledRequest)
    if status != 'all':
        query = query.filter(LabeledRequest.status == status)
    if search:
        query = query.filter(LabeledRequest.input_text.ilike('%' + search[:200] + '%'))
    total = query.count()
    rows = query.order_by(LabeledRequest.labeled_id.desc()).offset(offset).limit(limit).all()
    items = []
    for row in rows:
        prediction = db.query(ClassificationLog).filter(ClassificationLog.request_id == row.request_id).order_by(ClassificationLog.classification_id).first()
        items.append({'id': row.labeled_id, 'requestId': row.request_id, 'text': row.input_text, 'category': row.suggested_category,
                      'status': row.status, 'reviewedBy': row.reviewed_by, 'confidence': row.confidence,
                      'feedback': row.feedback_details,
                      'originalPrediction': {'categoryId': prediction.category_id, 'source': prediction.layer, 'modelVersion': prediction.model_version, 'confidence': float(prediction.confidence_score or 0), 'details': prediction.output_json} if prediction else None})
    return {'items': items, 'total': total, 'offset': offset, 'limit': limit}


@router.get('/dataset')
def dataset(_: User = Depends(require_role('admin'))):
    path = ROOT / 'ml/data/raw/data_clean.csv'
    if not path.exists():
        return {'available': False}
    import csv
    with path.open(encoding='utf-8-sig', newline='') as source:
        rows = list(csv.DictReader(source))
    groups = {}
    for row in rows:
        groups.setdefault(' '.join(row['text'].casefold().split()), set()).add((row['category'], row['subcategory']))
    return {'available': True, 'rows': len(rows), 'categories': dict(Counter(r['category'] for r in rows)),
            'languages': dict(Counter(r['language'] for r in rows)), 'duplicates': len(rows)-len(groups),
            'conflicts': sum(len(labels) > 1 for labels in groups.values()), 'provenance': dict(Counter(r['source'] for r in rows))}


@router.get('/categories')
def categories(db: Session = Depends(get_db), _: User = Depends(require_role('admin'))):
    return [{'id': r.category_id, 'name': r.category_name, 'parentId': r.parent_category_id, 'active': r.is_active} for r in db.query(ServiceCategory).order_by(ServiceCategory.category_name).all()]


class CategoryStatus(BaseModel):
    active: bool


class SpecializationUpdate(BaseModel):
    subcategoryId: int
    enabled: bool = True


@router.post('/specializations/{provider_id}')
def specialization(provider_id: int, payload: SpecializationUpdate, db: Session = Depends(get_db), admin: User = Depends(require_role('admin'))):
    from app.models.provider import Provider
    provider = db.get(Provider, provider_id)
    child = db.get(ServiceCategory, payload.subcategoryId)
    if not provider or not child or not child.is_active or not child.parent_category_id:
        raise HTTPException(422, 'Choose an existing provider and active subcategory')
    if not any(c.category_id == child.parent_category_id for c in provider.service_categories):
        raise HTTPException(422, 'Provider must have the approved parent category first')
    if payload.enabled and child not in provider.service_categories:
        provider.service_categories.append(child)
    elif not payload.enabled and child in provider.service_categories:
        provider.service_categories.remove(child)
    db.add(AdminLog(admin_id=admin.user_id, action_type='ai_provider_specialization', target_type='provider', target_id=provider_id, reason=f'{child.category_id}: {payload.enabled}'))
    db.commit()
    return {'providerId': provider_id, 'subcategoryId': child.category_id, 'enabled': payload.enabled}


@router.post('/categories/{category_id}/status')
def category_status(category_id: int, payload: CategoryStatus, db: Session = Depends(get_db), admin: User = Depends(require_role('admin'))):
    row = db.get(ServiceCategory, category_id)
    if not row:
        raise HTTPException(404, 'Category not found')
    row.is_active = payload.active
    db.add(AdminLog(admin_id=admin.user_id, action_type='ai_category_status', target_type='service_category', target_id=category_id, reason=str(payload.active)))
    db.commit()
    return {'id': category_id, 'active': row.is_active}


@router.post('/categories/import-subcategories')
def import_subcategories(db: Session = Depends(get_db), admin: User = Depends(require_role('admin'))):
    parents = {canonical(r.category_name): r for r in db.query(ServiceCategory).filter(ServiceCategory.parent_category_id.is_(None)).all()}
    existing = {r.category_name.casefold(): r for r in db.query(ServiceCategory).all()}
    added, conflicts = 0, []
    for key, name in sorted({(canonical(r['category']), r['subcategory'].replace('_', ' ').capitalize()) for r in examples()}):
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
    db.add(AdminLog(admin_id=admin.user_id, action_type='ai_subcategory_import', target_type='service_category', reason=f'Added {added}; conflicts {len(conflicts)}'))
    db.commit()
    return {'added': added, 'conflictsRequireReview': conflicts}


@router.get('/history')
def history(db: Session = Depends(get_db), _: User = Depends(require_role('admin'))):
    rows = db.query(AdminLog).filter(AdminLog.action_type.like('ai_%')).order_by(AdminLog.log_id.desc()).limit(100).all()
    return [{'id': r.log_id, 'action': r.action_type, 'reviewer': r.admin_id, 'targetId': r.target_id, 'reason': r.reason, 'createdAt': r.created_at} for r in rows]


@router.get('/models')
def models(db: Session = Depends(get_db), _: User = Depends(require_role('admin'))):
    return {'health': ClassificationService.pipeline.health(), 'jobs': [{'id': r.job_id, 'status': r.status, 'requestedBy': r.requested_by, 'createdAt': r.created_at, 'completedAt': r.completed_at, 'report': r.report, 'error': r.error} for r in db.query(AITrainingJob).order_by(AITrainingJob.job_id.desc()).limit(50).all()]}


@router.post('/models/train', status_code=202)
def train(db: Session = Depends(get_db), admin: User = Depends(require_role('admin'))):
    # Serialize queue submissions against this admin; the worker serializes artifact writes.
    db.query(User).filter(User.user_id == admin.user_id).with_for_update().first()
    if db.query(AITrainingJob).filter(AITrainingJob.status.in_(['queued', 'running'])).count():
        raise HTTPException(409, 'A training job is already queued or running')
    job = AITrainingJob(requested_by=admin.user_id, status='queued')
    db.add(job)
    db.flush()
    db.add(AdminLog(admin_id=admin.user_id, action_type='ai_training_queued', target_type='ai_training_job', target_id=job.job_id))
    db.commit()
    return {'id': job.job_id, 'status': job.status}


@router.post('/models/{job_id}/promote')
def promote(job_id: int, db: Session = Depends(get_db), admin: User = Depends(require_role('admin'))):
    job = db.query(AITrainingJob).filter(AITrainingJob.job_id == job_id).with_for_update().first()
    if not job:
        raise HTTPException(404, 'Candidate not found')
    if job.status != 'candidate' or not job.report or not job.report.get('eligible'):
        raise HTTPException(409, 'Candidate requires independent validation and must meet the incumbent quality gate')
    from app.services.model_release import release
    release(job, db, admin)
    return {'id': job_id, 'status': job.status, 'health': ClassificationService.pipeline.health()}


@router.post('/models/{job_id}/rollback')
def rollback(job_id: int, db: Session = Depends(get_db), admin: User = Depends(require_role('admin'))):
    job = db.query(AITrainingJob).filter(AITrainingJob.job_id == job_id).with_for_update().first()
    if not job or job.status != 'active':
        raise HTTPException(409, 'Select the active deployment to roll back')
    from app.services.model_release import release
    release(job, db, admin, rollback=True)
    return {'id': job_id, 'status': job.status, 'health': ClassificationService.pipeline.health()}
