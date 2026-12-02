from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.job_dispatch_event import JobDispatchEvent
from app.models.provider import Provider
from app.models.service_request import RequestStatus, ServiceRequest
from app.models.user import User, UserRole
from app.schemas.job_tracking import ProviderLocationUpdate


def _event_response(event: JobDispatchEvent) -> dict:
    return {
        "id": event.event_id,
        "type": event.event_type,
        "latitude": float(event.latitude) if event.latitude is not None else None,
        "longitude": float(event.longitude) if event.longitude is not None else None,
        "etaMinutes": event.eta_minutes,
        "message": event.message,
        "createdAt": event.created_at,
    }


def share_provider_location(
    db: Session,
    user: User,
    request_id: int,
    payload: ProviderLocationUpdate,
) -> dict:
    provider = db.get(Provider, user.user_id)
    request = db.get(ServiceRequest, request_id)
    if provider is None or request is None or request.selected_provider_id != user.user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Active job not found")
    if request.status not in {RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS}:
        raise HTTPException(status.HTTP_409_CONFLICT, "Location sharing is only available for active jobs")

    db.query(JobDispatchEvent).filter(
        JobDispatchEvent.request_id == request_id,
        JobDispatchEvent.event_type == "location_shared",
    ).delete(synchronize_session=False)
    event = JobDispatchEvent(
        request_id=request_id,
        provider_id=provider.provider_id,
        event_type="location_shared",
        latitude=payload.latitude,
        longitude=payload.longitude,
        eta_minutes=payload.eta_minutes,
        message=payload.message.strip() if payload.message and payload.message.strip() else None,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return _event_response(event)


def get_job_tracking(db: Session, user: User, request_id: int) -> dict:
    request = db.get(ServiceRequest, request_id)
    if request is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")
    is_customer = user.role == UserRole.CUSTOMER and request.customer_id == user.user_id
    is_selected_provider = (
        user.role == UserRole.PROVIDER
        and request.selected_provider_id == user.user_id
    )
    if not is_customer and not is_selected_provider:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found")

    events = (
        db.query(JobDispatchEvent)
        .filter(JobDispatchEvent.request_id == request_id)
        .order_by(JobDispatchEvent.created_at.asc(), JobDispatchEvent.event_id.asc())
        .all()
    )
    location = next(
        (event for event in reversed(events) if event.event_type == "location_shared"),
        None,
    )
    location_is_visible = request.status in {RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS}
    return {
        "requestId": request.request_id,
        "status": request.status.value,
        "serviceLocation": {
            "latitude": float(request.latitude) if request.latitude is not None else None,
            "longitude": float(request.longitude) if request.longitude is not None else None,
            "address": request.address,
        },
        "providerLocation": (
            _event_response(location)
            if location is not None and location_is_visible
            else None
        ),
        "events": [
            _event_response(event)
            for event in events
            if event.event_type != "location_shared"
        ],
    }
