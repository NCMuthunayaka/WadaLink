"""Serialized artifact release for the supported single-process deployment."""
import hashlib
import os
from pathlib import Path
import shutil
from threading import Lock
import joblib
from fastapi import HTTPException
from app.ai.pipeline import ClassificationPipeline
from app.models.admin_log import AdminLog
from app.models.ai_job import AITrainingJob
from app.services.classification_service import ClassificationService

_release_lock = Lock()
ROOT = Path(__file__).resolve().parents[3]


def release(job, db, admin, rollback=False):
    with _release_lock:
        directory = ROOT / 'ml/models/jobs' / str(job.job_id)
        source = directory / ('previous.joblib' if rollback else 'candidate.joblib')
        expected = (job.report or {}).get('previousSha256' if rollback else 'artifactSha256')
        if not source.exists() or not expected or hashlib.sha256(source.read_bytes()).hexdigest() != expected:
            raise HTTPException(409, 'Artifact missing or integrity verification failed')
        try:
            artifact = joblib.load(source)
            artifact['model'].predict_proba(['release verification probe'])
        except Exception:
            raise HTTPException(409, 'Artifact failed loading verification')
        destination = ClassificationPipeline.model_path
        if not rollback and destination.exists():
            shutil.copy2(destination, directory / 'previous.joblib')
            job.report = dict(job.report, previousSha256=hashlib.sha256(destination.read_bytes()).hexdigest())
        if os.getenv('AI_MODEL_SHA256') and os.getenv('AI_MODEL_SHA256') != expected:
            raise HTTPException(409, 'Deployment digest pin must be updated by the deployment operator first')
        temporary = destination.with_suffix('.pending')
        shutil.copy2(source, temporary)
        os.replace(temporary, destination)
        loaded = ClassificationPipeline()
        if loaded.model is None:
            raise HTTPException(409, 'Artifact replaced but runtime unavailable; operator recovery required')
        ClassificationService.pipeline = loaded
        ClassificationService._cache.clear()
        if not rollback:
            for previous in db.query(AITrainingJob).filter(AITrainingJob.status == 'active').all():
                previous.status = 'superseded'
        job.status = 'rolled_back' if rollback else 'active'
        db.add(AdminLog(admin_id=admin.user_id, action_type='ai_model_rollback' if rollback else 'ai_model_promote', target_type='ai_training_job', target_id=job.job_id, reason=expected))
        db.commit()
