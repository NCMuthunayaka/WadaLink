from datetime import datetime, timedelta

import pytest
from fastapi import HTTPException

from app.models.customer import Customer
from app.models.equipment import Equipment
from app.models.equipment_reservation import EquipmentReservation, ReservationStatus
from app.models.provider import ApprovalStatus, Provider
from app.models.review import Review
from app.models.service_request import RequestStatus, ServiceRequest
from app.models.user import AccountStatus, User, UserRole
from app.schemas.review_schema import ReviewCreate
from app.services.review_service import (
    create_request_review,
    create_reservation_review,
    list_reservation_reviews,
    public_provider_reviews,
    rating_summary,
)


def _participants(db):
    customer = User(
        user_id=101,
        full_name="Rental Customer",
        email="customer-reviews@example.com",
        password_hash="hash",
        role=UserRole.CUSTOMER,
        account_status=AccountStatus.ACTIVE,
    )
    provider = User(
        user_id=202,
        full_name="Provider Reviewer",
        email="provider-reviews@example.com",
        password_hash="hash",
        role=UserRole.PROVIDER,
        account_status=AccountStatus.ACTIVE,
    )
    customer_profile = Customer(customer_id=101)
    provider_profile = Provider(
        provider_id=202,
        approval_status=ApprovalStatus.APPROVED,
        service_radius_km=10,
    )
    request = ServiceRequest(
        request_id=301,
        customer_id=101,
        selected_provider_id=202,
        title="Repair",
        description="Repair a leaking tap",
        address="Test address",
        status=RequestStatus.COMPLETED,
    )
    equipment = Equipment(
        equipment_id=401,
        owner_provider_id=202,
        equipment_name="Drill",
        daily_rate=10,
    )
    reservation = EquipmentReservation(
        reservation_id=501,
        equipment_id=401,
        renter_customer_id=101,
        start_datetime=datetime.now(),
        end_datetime=datetime.now() + timedelta(days=1),
        daily_rate_snapshot=10,
        total_cost=10,
        status=ReservationStatus.RETURNED,
    )
    db.add_all(
        [
            customer,
            provider,
            customer_profile,
            provider_profile,
            request,
            equipment,
            reservation,
        ]
    )
    db.commit()
    return customer, provider


def test_completed_job_and_returned_rental_allow_mutual_single_reviews(session_factory):
    with session_factory() as db:
        customer, provider = _participants(db)
        body = ReviewCreate(rating=5, comment="  Great service  ")

        assert create_request_review(db, 301, body, customer)["comment"] == "Great service"
        assert create_request_review(
            db, 301, ReviewCreate(rating=4), provider
        )["revieweeId"] == 101
        with pytest.raises(HTTPException) as duplicate:
            create_request_review(db, 301, body, customer)
        assert duplicate.value.status_code == 409

        assert create_reservation_review(
            db, 501, ReviewCreate(rating=4, comment="Easy handover"), customer
        )["revieweeId"] == 202
        assert create_reservation_review(
            db, 501, ReviewCreate(rating=5), provider
        )["revieweeId"] == 101

        rental_reviews = list_reservation_reviews(db, 501, customer)
        assert len(rental_reviews) == 2
        provider_summary = rating_summary(db, 202)
        assert provider_summary["reviewCount"] == 2
        assert provider_summary["ratingDistribution"] == {
            "1": 0,
            "2": 0,
            "3": 0,
            "4": 1,
            "5": 1,
        }
        public = public_provider_reviews(db, 202)
        assert {review["comment"] for review in public} == {"Great service", "Easy handover"}
        assert all(set(review) == {"rating", "comment", "createdAt"} for review in public)


def test_unreturned_rental_cannot_be_reviewed(session_factory):
    with session_factory() as db:
        customer, _ = _participants(db)
        reservation = db.get(EquipmentReservation, 501)
        reservation.status = ReservationStatus.IN_RENT
        db.commit()

        with pytest.raises(HTTPException) as not_returned:
            create_reservation_review(db, 501, ReviewCreate(rating=5), customer)
        assert not_returned.value.status_code == 409
