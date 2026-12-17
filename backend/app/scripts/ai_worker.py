"""Run `python -m app.scripts.ai_worker` under a supervisor; --once handles one queued job."""
import argparse
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import subprocess
import sys
import time
import csv
from app.models.base import SessionLocal
from app.models.ai_job import AITrainingJob
from app.models.ai_review import LabeledRequest, ReviewQueueStatus
from app.ai.groq_classifier import scrub_pii
from app.ai.retrieval import canonical

ROOT = Path(__file__).resolve().parents[3]


def recover_stale_jobs(max_age_minutes: int = 60) -> int:
    cutoff = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=max_age_minutes)
    with SessionLocal() as db:
        stale = db.query(AITrainingJob).filter(AITrainingJob.status == 'running', AITrainingJob.created_at < cutoff).all()
        for job in stale:
            job.status = 'failed'
            job.error = 'WorkerTimeoutOrCrashRecovered'
            job.completed_at = datetime.now(timezone.utc).replace(tzinfo=None)
        if stale:
            db.commit()
        return len(stale)


def process_one():
    recover_stale_jobs()
    with SessionLocal() as db:
        job = db.query(AITrainingJob).filter(AITrainingJob.status == 'queued').order_by(AITrainingJob.job_id).with_for_update(skip_locked=True).first()
        if job is None:
            return False
        job.status = 'running'
        job_id = job.job_id
        db.commit()
    output = ROOT / 'ml/models/jobs' / str(job_id)
    try:
        output.parent.mkdir(parents=True, exist_ok=True)
        approved = output.parent / f'{job_id}-approved.csv'
        with SessionLocal() as db, approved.open('w', encoding='utf-8', newline='') as handle:
            writer = csv.DictWriter(handle, fieldnames=['text', 'category', 'subcategory', 'status', 'reviewed_by'])
            writer.writeheader()
            for row in db.query(LabeledRequest).filter(LabeledRequest.status == ReviewQueueStatus.APPROVED, LabeledRequest.reviewed_by.isnot(None)).all():
                label = canonical(row.suggested_category)
                writer.writerow({'text': scrub_pii(row.input_text), 'category': 'ac_refrigeration' if label == 'hvac' else label, 'subcategory': (row.feedback_details or {}).get('subcategory', '').lower().replace(' ', '_') if (row.feedback_details or {}).get('subcategory') else '', 'status': 'approved', 'reviewed_by': row.reviewed_by})
        subprocess.run([sys.executable, str(ROOT / 'ml/src/experiment.py'), '--output', str(output), '--approved', str(approved)], cwd=ROOT, check=True, timeout=1800, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        report = json.loads((output / 'evaluation.json').read_text(encoding='utf-8'))
        with SessionLocal() as db:
            job = db.get(AITrainingJob, job_id)
            job.status, job.report = 'candidate', report
            job.completed_at = datetime.now(timezone.utc).replace(tzinfo=None)
            db.commit()
    except Exception as exc:
        with SessionLocal() as db:
            job = db.get(AITrainingJob, job_id)
            job.status, job.error = 'failed', type(exc).__name__
            job.completed_at = datetime.now(timezone.utc).replace(tzinfo=None)
            db.commit()
    return True


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--once', action='store_true')
    args = parser.parse_args()
    while True:
        handled = process_one()
        if args.once:
            break
        if not handled:
            time.sleep(5)
