from uuid import uuid4
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, String, Integer, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .base import Base, BigIntUnsigned


class NotificationPreference(Base):
    __tablename__ = 'notification_preferences'
    user_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey('users.user_id', ondelete='CASCADE'), primary_key=True)
    email_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class PushDevice(Base):
    __tablename__ = 'push_devices'
    token: Mapped[str] = mapped_column(String(255), primary_key=True)
    user_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey('users.user_id', ondelete='CASCADE'), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class NotificationDelivery(Base):
    __tablename__ = 'notification_deliveries'
    __table_args__ = (UniqueConstraint('notification_id', 'channel', 'destination'),)
    delivery_id: Mapped[int] = mapped_column(BigIntUnsigned, primary_key=True, autoincrement=True)
    delivery_key: Mapped[str] = mapped_column(String(36), unique=True, default=lambda: str(uuid4()))
    notification_id: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey('notifications.notification_id', ondelete='CASCADE'))
    channel: Mapped[str] = mapped_column(String(10))
    destination: Mapped[str] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(20), default='pending', index=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    next_attempt_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), index=True)
    ticket_id: Mapped[Optional[str]] = mapped_column(String(255))
    last_error: Mapped[Optional[str]] = mapped_column(String(100))
    notification: Mapped['Notification'] = relationship()
