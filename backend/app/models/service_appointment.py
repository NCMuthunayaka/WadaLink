import enum
from datetime import datetime
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, ForeignKey, Index, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, BigIntUnsigned, TimestampMixin, db_enum

if TYPE_CHECKING:
    from .quotation import Quotation
    from .service_request import ServiceRequest


class AppointmentStatus(str, enum.Enum):
    BOOKED = "booked"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class ServiceAppointment(TimestampMixin, Base):
    __tablename__ = "service_appointments"
    __table_args__ = (
        UniqueConstraint("request_id", name="uq_service_appointments_request"),
        UniqueConstraint("quotation_id", name="uq_service_appointments_quotation"),
        Index("idx_service_appointments_provider_status", "provider_id", "status"),
    )

    appointment_id: Mapped[int] = mapped_column(
        BigIntUnsigned, primary_key=True, autoincrement=True
    )
    request_id: Mapped[int] = mapped_column(
        BigIntUnsigned,
        ForeignKey("service_requests.request_id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    quotation_id: Mapped[int] = mapped_column(
        BigIntUnsigned,
        ForeignKey("quotations.quotation_id", ondelete="RESTRICT", onupdate="CASCADE"),
        nullable=False,
    )
    customer_id: Mapped[int] = mapped_column(
        BigIntUnsigned,
        ForeignKey("customers.customer_id", ondelete="RESTRICT", onupdate="CASCADE"),
        nullable=False,
    )
    provider_id: Mapped[int] = mapped_column(
        BigIntUnsigned,
        ForeignKey("providers.provider_id", ondelete="RESTRICT", onupdate="CASCADE"),
        nullable=False,
    )
    scheduled_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    status: Mapped[AppointmentStatus] = mapped_column(
        db_enum(AppointmentStatus, "appointment_status"),
        nullable=False,
        default=AppointmentStatus.BOOKED,
        server_default=AppointmentStatus.BOOKED.value,
    )
    cancellation_reason: Mapped[Optional[str]] = mapped_column(Text)

    request: Mapped["ServiceRequest"] = relationship(foreign_keys=[request_id])
    quotation: Mapped["Quotation"] = relationship(foreign_keys=[quotation_id])

    def __repr__(self) -> str:
        return (
            f"<ServiceAppointment id={self.appointment_id} "
            f"request={self.request_id} status={self.status.value}>"
        )
