from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base, BigIntUnsigned, TinyIntUnsigned


class AppFeedback(Base):
    __tablename__ = "app_feedback"
    __table_args__ = (CheckConstraint("rating BETWEEN 1 AND 5", name="chk_app_feedback_rating"),)

    feedback_id: Mapped[int] = mapped_column(BigIntUnsigned, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigIntUnsigned,
        ForeignKey("users.user_id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
        index=True,
    )
    rating: Mapped[int] = mapped_column(TinyIntUnsigned, nullable=False)
    comment: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
