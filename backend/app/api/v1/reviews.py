from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.review_schema import ReviewCreate
from app.services import review_service

router = APIRouter(prefix="/reviews", tags=["Reviews"])


@router.get("/request/{request_id}")
def list_request_reviews(
    request_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return review_service.list_request_reviews(db, request_id, user)


@router.post("/request/{request_id}")
def create_request_review(
    request_id: int,
    body: ReviewCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return review_service.create_request_review(db, request_id, body, user)


@router.get("/reservation/{reservation_id}")
def list_reservation_reviews(
    reservation_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return review_service.list_reservation_reviews(db, reservation_id, user)


@router.post("/reservation/{reservation_id}")
def create_reservation_review(
    reservation_id: int,
    body: ReviewCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return review_service.create_reservation_review(db, reservation_id, body, user)
