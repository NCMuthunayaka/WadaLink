from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_role
from app.models.service_appointment import ServiceAppointment
from app.models.service_request import ServiceRequest
from app.models.user import User
from app.schemas.appointment import AppointmentResponse, appointment_response

router = APIRouter(prefix="/appointments", tags=["Service Appointments"])


@router.get("/request/{request_id}", response_model=AppointmentResponse)
def get_request_appointment(
    request_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("customer", "provider")),
):
    request = db.get(ServiceRequest, request_id)
    if request is None or user.user_id not in {
        request.customer_id,
        request.selected_provider_id,
    }:
        raise HTTPException(status_code=404, detail="Appointment not found")

    appointment = (
        db.query(ServiceAppointment)
        .filter(ServiceAppointment.request_id == request_id)
        .first()
    )
    if appointment is None:
        raise HTTPException(status_code=404, detail="Appointment not found")
    return appointment_response(appointment)


@router.get("/my", response_model=list[AppointmentResponse])
def list_my_appointments(
    db: Session = Depends(get_db),
    user: User = Depends(require_role("customer", "provider")),
):
    query = db.query(ServiceAppointment)
    if user.role.value == "customer":
        query = query.filter(ServiceAppointment.customer_id == user.user_id)
    else:
        query = query.filter(ServiceAppointment.provider_id == user.user_id)
    return [
        appointment_response(row)
        for row in query.order_by(ServiceAppointment.created_at.desc()).all()
    ]
