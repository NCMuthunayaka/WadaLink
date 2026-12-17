from datetime import datetime
from typing import Optional
from sqlalchemy import DateTime, ForeignKey, JSON, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column
from .base import Base, BigIntUnsigned


class AITrainingJob(Base):
    __tablename__ = 'ai_training_jobs'
    job_id: Mapped[int] = mapped_column(BigIntUnsigned, primary_key=True, autoincrement=True)
    requested_by: Mapped[int] = mapped_column(BigIntUnsigned, ForeignKey('users.user_id', ondelete='RESTRICT'), nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default='queued', index=True)
    report: Mapped[Optional[dict]] = mapped_column(JSON)
    error: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
