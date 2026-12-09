import enum
from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Index, JSON, String, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, BigIntUnsigned, TimestampMixin


class ProviderScopeStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class ProviderScopeChange(TimestampMixin, Base):
    __tablename__ = "provider_scope_changes"
    __table_args__ = (
        Index("idx_provider_scope_status", "status", "created_at"),
        Index("idx_provider_scope_provider", "provider_id", "created_at"),
        Index(
            "uq_provider_scope_pending",
            "provider_id",
            unique=True,
            postgresql_where=text("status = 'pending'"),
            sqlite_where=text("status = 'pending'"),
        ),
    )

    scope_change_id: Mapped[int] = mapped_column(
        BigIntUnsigned,
        primary_key=True,
        autoincrement=True,
    )
    provider_id: Mapped[int] = mapped_column(
        BigIntUnsigned,
        ForeignKey("providers.provider_id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    requested_category_ids: Mapped[list[int]] = mapped_column(JSON, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default=ProviderScopeStatus.PENDING.value)
    reviewed_by: Mapped[Optional[int]] = mapped_column(
        BigIntUnsigned,
        ForeignKey("users.user_id", ondelete="SET NULL", onupdate="CASCADE"),
    )
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    review_note: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
