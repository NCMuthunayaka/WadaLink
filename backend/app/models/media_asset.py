from datetime import datetime
from typing import Optional

from sqlalchemy import BigInteger, DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base


class MediaAsset(Base):
    __tablename__ = "media_assets"

    media_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    uploader_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.user_id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
        index=True,
    )
    request_id: Mapped[Optional[int]] = mapped_column(
        BigInteger,
        ForeignKey("service_requests.request_id", ondelete="CASCADE", onupdate="CASCADE"),
        index=True,
    )
    equipment_id: Mapped[Optional[int]] = mapped_column(
        BigInteger,
        ForeignKey("equipment.equipment_id", ondelete="CASCADE", onupdate="CASCADE"),
        index=True,
    )
    provider_id: Mapped[Optional[int]] = mapped_column(
        BigInteger,
        ForeignKey("providers.provider_id", ondelete="CASCADE", onupdate="CASCADE"),
        index=True,
    )
    storage_key: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    content_type: Mapped[str] = mapped_column(String(32), nullable=False)
    size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now()
    )
