from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.app_feedback import AppFeedback
from app.models.complaint import Complaint
from app.models.service_request import RequestStatus, ServiceRequest
from app.models.user import User
from app.schemas.complaint_schema import ComplaintCreate, ComplaintDecision


def _item(row: Complaint) -> dict:
    return {
        "id": row.complaint_id,
        "requestId": row.request_id,
        "reporterId": row.reporter_id,
        "reportedUserId": row.reported_user_id,
        "reason": row.reason,
        "details": row.details,
        "status": row.status,
        "adminNote": row.admin_note,
        "createdAt": row.created_at,
    }


def create_for_request(db: Session, request_id: int, body: ComplaintCreate, reporter: User) -> dict:
    request = db.get(ServiceRequest, request_id)
    if request is None:
        raise HTTPException(404, "Service request not found")
    if request.status not in {RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS, RequestStatus.COMPLETED}:
        raise HTTPException(409, "Reports are available once a provider is assigned")
    if reporter.user_id == request.customer_id:
        target_id = request.selected_provider_id
    elif reporter.user_id == request.selected_provider_id:
        target_id = request.customer_id
    else:
        raise HTTPException(403, "Only the customer or assigned provider can report this interaction")
    if target_id is None:
        raise HTTPException(409, "This request has no assigned service provider")
    if db.query(Complaint).filter_by(request_id=request_id, reporter_id=reporter.user_id).first():
        raise HTTPException(409, "You have already reported this service request")
    row = Complaint(
        request_id=request_id,
        reporter_id=reporter.user_id,
        reported_user_id=target_id,
        reason=body.reason,
        details=body.details.strip(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _item(row)


def list_admin(db: Session) -> list[dict]:
    rows = db.query(Complaint).order_by(Complaint.created_at.desc(), Complaint.complaint_id.desc()).limit(500).all()
    results = []
    for row in rows:
        result = _item(row)
        request = db.get(ServiceRequest, row.request_id)
        result["requestTitle"] = request.title if request else None
        result["reporterName"] = db.get(User, row.reporter_id).full_name
        result["reportedUserName"] = db.get(User, row.reported_user_id).full_name
        results.append(result)
    return results


def list_app_feedback(db: Session) -> list[dict]:
    rows = db.query(AppFeedback).order_by(AppFeedback.created_at.desc()).limit(500).all()
    return [
        {
            "id": row.feedback_id,
            "userId": row.user_id,
            "userName": db.get(User, row.user_id).full_name,
            "role": db.get(User, row.user_id).role.value,
            "rating": row.rating,
            "comment": row.comment,
            "createdAt": row.created_at,
        }
        for row in rows
    ]


def decide(db: Session, complaint_id: int, body: ComplaintDecision, admin: User) -> dict:
    row = db.get(Complaint, complaint_id)
    if row is None:
        raise HTTPException(404, "Complaint not found")
    row.status = body.status
    row.admin_note = body.note.strip() if body.note and body.note.strip() else None
    row.resolved_by = admin.user_id
    db.commit()
    db.refresh(row)
    return _item(row)
