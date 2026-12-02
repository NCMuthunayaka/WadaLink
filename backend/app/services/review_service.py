from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.equipment import Equipment
from app.models.equipment_reservation import EquipmentReservation, ReservationStatus
from app.models.review import Review
from app.models.service_request import RequestStatus, ServiceRequest
from app.models.user import User, UserRole
from app.schemas.review_schema import ReviewCreate

PRIOR_REVIEW_COUNT = 5
FALLBACK_PRIOR_RATING = 3.0


def bayesian_rating(average: float, count: int, prior: float) -> float:
    return (count * average + PRIOR_REVIEW_COUNT * prior) / (count + PRIOR_REVIEW_COUNT)


def global_rating_prior(db: Session) -> float:
    average = db.query(func.avg(Review.rating)).scalar()
    return float(average) if average is not None else FALLBACK_PRIOR_RATING


def rating_summary(db: Session, reviewee_id: int) -> dict:
    average, count = (
        db.query(func.avg(Review.rating), func.count(Review.review_id))
        .filter(Review.reviewee_id == reviewee_id)
        .one()
    )
    distribution_rows = (
        db.query(Review.rating, func.count(Review.review_id))
        .filter(Review.reviewee_id == reviewee_id)
        .group_by(Review.rating)
        .all()
    )
    distribution = {str(rating): 0 for rating in range(1, 6)}
    distribution.update({str(rating): int(total) for rating, total in distribution_rows})
    raw_average = float(average) if average is not None else None
    score = (
        round(bayesian_rating(raw_average, int(count), global_rating_prior(db)), 2)
        if raw_average is not None
        else None
    )
    return {
        "rating": score,
        "averageRating": round(raw_average, 2) if raw_average is not None else None,
        "reviewCount": int(count),
        "ratingDistribution": distribution,
    }


def item(review: Review) -> dict:
    return {
        "id": review.review_id,
        "requestId": review.request_id,
        "reservationId": review.reservation_id,
        "reviewerId": review.reviewer_id,
        "revieweeId": review.reviewee_id,
        "rating": review.rating,
        "comment": review.comment,
        "createdAt": review.created_at,
    }


def _persist_review(db: Session, review: Review) -> dict:
    db.add(review)
    try:
        db.commit()
        db.refresh(review)
    except IntegrityError as exc:
        db.rollback()
        message = str(exc.orig)
        constraint_name = getattr(getattr(exc.orig, "diag", None), "constraint_name", None)
        is_duplicate = constraint_name in {
            "uq_review_request_reviewer",
            "uq_review_reservation_reviewer",
        } or any(
            name in message
            for name in (
                "reviews.request_id, reviews.reviewer_id",
                "reviews.reservation_id, reviews.reviewer_id",
                "uq_review_request_reviewer",
                "uq_review_reservation_reviewer",
            )
        )
        if not is_duplicate:
            raise
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "You already reviewed this interaction",
        ) from None
    return item(review)


def create_request_review(db: Session, request_id: int, body: ReviewCreate, user: User) -> dict:
    request = db.get(ServiceRequest, request_id)
    if request is None or request.status != RequestStatus.COMPLETED:
        raise HTTPException(status.HTTP_409_CONFLICT, "Reviews are available after completion")
    if user.user_id == request.customer_id:
        reviewee_id = request.selected_provider_id
    elif user.user_id == request.selected_provider_id:
        reviewee_id = request.customer_id
    else:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not a participant in this job")
    if not reviewee_id:
        raise HTTPException(status.HTTP_409_CONFLICT, "No review target exists")
    return _persist_review(
        db,
        Review(
            request_id=request_id,
            reviewer_id=user.user_id,
            reviewee_id=reviewee_id,
            rating=body.rating,
            comment=body.comment.strip() if body.comment and body.comment.strip() else None,
        ),
    )


def list_request_reviews(db: Session, request_id: int, user: User) -> list[dict]:
    request = db.get(ServiceRequest, request_id)
    if request is None or user.user_id not in {request.customer_id, request.selected_provider_id}:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not a participant in this job")
    rows = (
        db.query(Review)
        .filter(Review.request_id == request_id)
        .order_by(Review.created_at.asc(), Review.review_id.asc())
        .all()
    )
    return [item(review) for review in rows]


def create_reservation_review(
    db: Session,
    reservation_id: int,
    body: ReviewCreate,
    user: User,
) -> dict:
    reservation = db.get(EquipmentReservation, reservation_id)
    if reservation is None or reservation.status != ReservationStatus.RETURNED:
        raise HTTPException(status.HTTP_409_CONFLICT, "Rental reviews are available after return")
    equipment = db.get(Equipment, reservation.equipment_id)
    if equipment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Rental not found")
    if user.role == UserRole.CUSTOMER and user.user_id == reservation.renter_customer_id:
        reviewee_id = equipment.owner_provider_id
    elif user.role == UserRole.PROVIDER and user.user_id == equipment.owner_provider_id:
        reviewee_id = reservation.renter_customer_id
    else:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not a participant in this rental")
    return _persist_review(
        db,
        Review(
            reservation_id=reservation_id,
            reviewer_id=user.user_id,
            reviewee_id=reviewee_id,
            rating=body.rating,
            comment=body.comment.strip() if body.comment and body.comment.strip() else None,
        ),
    )


def list_reservation_reviews(db: Session, reservation_id: int, user: User) -> list[dict]:
    reservation = db.get(EquipmentReservation, reservation_id)
    equipment = db.get(Equipment, reservation.equipment_id) if reservation else None
    if reservation is None or equipment is None or user.user_id not in {
        reservation.renter_customer_id,
        equipment.owner_provider_id,
    }:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not a participant in this rental")
    rows = (
        db.query(Review)
        .filter(Review.reservation_id == reservation_id)
        .order_by(Review.created_at.asc(), Review.review_id.asc())
        .all()
    )
    return [item(review) for review in rows]


def public_provider_reviews(db: Session, provider_id: int) -> list[dict]:
    rows = (
        db.query(Review)
        .filter(Review.reviewee_id == provider_id, Review.comment.is_not(None))
        .order_by(Review.created_at.desc(), Review.review_id.desc())
        .limit(20)
        .all()
    )
    return [
        {"rating": review.rating, "comment": review.comment, "createdAt": review.created_at}
        for review in rows
    ]