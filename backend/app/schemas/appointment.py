from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel

from app.models.service_appointment import ServiceAppointment


AppointmentStatusValue = Literal["booked", "in_progress", "completed", "cancelled"]


class AppointmentResponse(BaseModel):
    id: str
    requestId: str
    quotationId: str
    customerId: str
    providerId: str
    scheduledAt: datetime | None
    preferredDate: date | None
    preferredTimeSlot: str | None
    status: AppointmentStatusValue
    cancellationReason: str | None
    createdAt: datetime
    updatedAt: datetime


def appointment_response(appointment: ServiceAppointment) -> dict:
    request = appointment.request
    return {
        "id": str(appointment.appointment_id),
        "requestId": str(appointment.request_id),
        "quotationId": str(appointment.quotation_id),
        "customerId": str(appointment.customer_id),
        "providerId": str(appointment.provider_id),
        "scheduledAt": appointment.scheduled_at,
        "preferredDate": request.preferred_date,
        "preferredTimeSlot": request.preferred_time_slot,
        "status": appointment.status.value,
        "cancellationReason": appointment.cancellation_reason,
        "createdAt": appointment.created_at,
        "updatedAt": appointment.updated_at,
    }
