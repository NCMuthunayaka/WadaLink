from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.models.user import User
from app.models.app_feedback import AppFeedback
from app.schemas.app_feedback_schema import AppFeedbackCreate
from app.schemas.complaint_schema import ComplaintCreate, ComplaintDecision
from app.services import complaint_service

router = APIRouter(prefix="/complaints", tags=["Complaints"])
feedback_router = APIRouter(prefix="/feedback", tags=["Feedback"])


@feedback_router.post("/app")
def create_app_feedback(
    body: AppFeedbackCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    row = AppFeedback(
        user_id=user.user_id,
        rating=body.rating,
        comment=body.comment.strip() if body.comment and body.comment.strip() else None,
    )
    db.add(row)
    db.commit()
    return {"id": row.feedback_id, "rating": row.rating, "comment": row.comment}


@router.post("/requests/{request_id}")
def create_complaint(
    request_id: int,
    body: ComplaintCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return complaint_service.create_for_request(db, request_id, body, user)


@router.get("/admin")
def list_complaints(
    db: Session = Depends(get_db),
    _: User = Depends(require_role("admin")),
):
    return complaint_service.list_admin(db)


@router.patch("/admin/{complaint_id}")
def decide_complaint(
    complaint_id: int,
    body: ComplaintDecision,
    db: Session = Depends(get_db),
    admin: User = Depends(require_role("admin")),
):
    return complaint_service.decide(db, complaint_id, body, admin)
