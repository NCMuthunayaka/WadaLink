from datetime import datetime
from typing import TYPE_CHECKING, Optional

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, String, Text, UniqueConstraint, false, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base, BigIntUnsigned, TinyIntUnsigned

if TYPE_CHECKING:
    from .service_request import ServiceRequest
    from .user import User


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (
        UniqueConstraint("request_id", "reviewer_id", name="uq_review_request_reviewer"),
        UniqueConstraint("reservation_id", "reviewer_id", name="uq_review_reservation_reviewer"),
        CheckConstraint(
            "(request_id IS NOT NULL AND reservation_id IS NULL) OR "
            "(request_id IS NULL AND reservation_id IS NOT NULL)",
            name="chk_review_one_interaction",
        ),
        CheckConstraint("rating BETWEEN 1 AND 5", name="chk_rev_rating"),
        CheckConstraint("reviewer_id <> reviewee_id", name="chk_rev_not_self"),
    )

    review_id: Mapped[int] = mapped_column(BigIntUnsigned, primary_key=True, autoincrement=True)
    request_id: Mapped[Optional[int]] = mapped_column(
        BigIntUnsigned,
        ForeignKey("service_requests.request_id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True,
    )
    reservation_id: Mapped[Optional[int]] = mapped_column(
        BigIntUnsigned,
        ForeignKey("equipment_reservations.reservation_id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=True,
        index=True,
    )
    reviewer_id: Mapped[int] = mapped_column(
        BigIntUnsigned,
        ForeignKey("users.user_id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    reviewee_id: Mapped[int] = mapped_column(
        BigIntUnsigned,
        ForeignKey("users.user_id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
        index=True,
    )
    rating: Mapped[int] = mapped_column(TinyIntUnsigned, nullable=False)
    comment: Mapped[Optional[str]] = mapped_column(Text)
    is_flagged: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    flag_title: Mapped[Optional[str]] = mapped_column(String(150))
    flag_reason: Mapped[Optional[str]] = mapped_column(Text)
    moderation_status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="approved", server_default="approved"
    )
    alert_info: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)

    request: Mapped[Optional["ServiceRequest"]] = relationship(back_populates="reviews")
    # Two FKs to users -> foreign_keys must be explicit
    reviewer: Mapped["User"] = relationship(
        back_populates="reviews_written", foreign_keys=[reviewer_id]
    )
    reviewee: Mapped["User"] = relationship(
        back_populates="reviews_received", foreign_keys=[reviewee_id]
    )

    def __repr__(self) -> str:
        return f"<Review id={self.review_id} rating={self.rating}>"
