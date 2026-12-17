import enum
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Index, JSON, Numeric, String, Text, false
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, BigIntUnsigned, TimestampMixin, db_enum
from .provider import ApprovalStatus

if TYPE_CHECKING:
    from .equipment_reservation import EquipmentReservation
    from .provider import Provider


class EquipmentStatus(str, enum.Enum):
    AVAILABLE = "available"
    RESERVED = "reserved"
    IN_RENT = "in_rent"
    RETURN_PENDING = "return_pending"
    MAINTENANCE = "maintenance"
    UNAVAILABLE = "unavailable"
    SUSPENDED = "suspended"


class Equipment(TimestampMixin, Base):
    __tablename__ = "equipment"
    __table_args__ = (
        CheckConstraint("daily_rate >= 0", name="chk_eq_rate"),
        CheckConstraint("deposit_amount >= 0", name="chk_eq_deposit"),
        CheckConstraint("delivery_fee >= 0", name="chk_eq_delivery_fee"),
        CheckConstraint("delivery_radius >= 0", name="chk_eq_delivery_radius"),
        Index("idx_eq_status_category", "status", "category"),
        Index("idx_eq_approval_status", "approval_status"),
    )

    equipment_id: Mapped[int] = mapped_column(BigIntUnsigned, primary_key=True, autoincrement=True)
    owner_provider_id: Mapped[int] = mapped_column(
        BigIntUnsigned,
        ForeignKey("providers.provider_id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
        index=True,
    )
    equipment_name: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    category: Mapped[Optional[str]] = mapped_column(String(100))
    daily_rate: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    deposit_amount: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    image_url: Mapped[Optional[str]] = mapped_column(String(2048))
    delivery_fee: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), nullable=False, default=Decimal("0.00"), server_default="0.00"
    )
    delivery_radius: Mapped[int] = mapped_column(nullable=False, default=0, server_default="0")
    tags: Mapped[Optional[list[str]]] = mapped_column(JSON)
    pickup_location: Mapped[Optional[str]] = mapped_column(String(255))
    return_location: Mapped[Optional[str]] = mapped_column(String(255))
    condition_description: Mapped[Optional[str]] = mapped_column(Text)
    status: Mapped[EquipmentStatus] = mapped_column(
        db_enum(EquipmentStatus, "equipment_status"),
        nullable=False,
        default=EquipmentStatus.AVAILABLE,
        server_default=EquipmentStatus.AVAILABLE.value,
    )
    approval_status: Mapped[ApprovalStatus] = mapped_column(
        db_enum(ApprovalStatus, "approval_status"),
        nullable=False,
        default=ApprovalStatus.PENDING,
        server_default=ApprovalStatus.PENDING.value,
    )
    approved_by: Mapped[Optional[int]] = mapped_column(
        BigIntUnsigned,
        ForeignKey("users.user_id", ondelete="SET NULL", onupdate="CASCADE"),
    )
    approved_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    rejection_reason: Mapped[Optional[str]] = mapped_column(Text)
    model: Mapped[Optional[str]] = mapped_column(String(100))
    brand: Mapped[Optional[str]] = mapped_column(String(100))
    location: Mapped[Optional[str]] = mapped_column(String(120))
    district: Mapped[Optional[str]] = mapped_column(String(80))
    is_flagged: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    flag_reason: Mapped[Optional[str]] = mapped_column(Text)
    lockbox_pin: Mapped[Optional[str]] = mapped_column(String(20))

    owner: Mapped["Provider"] = relationship(back_populates="equipment")
    reservations: Mapped[List["EquipmentReservation"]] = relationship(back_populates="equipment")

    def __repr__(self) -> str:
        return f"<Equipment id={self.equipment_id} name={self.equipment_name!r} approval={self.approval_status.value}>"
