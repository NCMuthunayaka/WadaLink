from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.equipment import Equipment, EquipmentStatus
from app.models.equipment_reservation import EquipmentReservation, ReservationStatus
from app.models.customer import Customer
from app.models.notification import Notification
from app.models.provider import ApprovalStatus, Provider
from app.models.user import User
from app.models.service_request import ServiceRequest, RequestStatus
from app.schemas.equipment_reservation import ReservationCreate, ReservationResponse, ReservationStatusUpdate


class ReservationService:
    PENDING_HOLD_HOURS = 24
    ALLOWED_TRANSITIONS = {
        ReservationStatus.PENDING: {ReservationStatus.RESERVED, ReservationStatus.CANCELLED},
        ReservationStatus.RESERVED: {ReservationStatus.IN_RENT, ReservationStatus.CANCELLED},
        ReservationStatus.IN_RENT: {ReservationStatus.RETURN_PENDING},
        ReservationStatus.RETURN_PENDING: {ReservationStatus.RETURNED},
        ReservationStatus.RETURNED: set(),
        ReservationStatus.CANCELLED: set(),
    }
    ACTIVE_STATUSES = [
        ReservationStatus.PENDING,
        ReservationStatus.RESERVED,
        ReservationStatus.IN_RENT,
        ReservationStatus.RETURN_PENDING,
    ]

    @staticmethod
    def check_conflict(db: Session, equipment_id: int, start_date: datetime, end_date: datetime,
                       exclude_reservation_id: Optional[int] = None):
        if end_date <= start_date:
            raise HTTPException(status_code=422, detail="end_date must be after start_date")
        query = db.query(EquipmentReservation).filter(
            EquipmentReservation.equipment_id == equipment_id,
            EquipmentReservation.status.in_(ReservationService.ACTIVE_STATUSES),
            EquipmentReservation.start_datetime < end_date,
            EquipmentReservation.end_datetime > start_date,
        )
        cutoff = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(hours=ReservationService.PENDING_HOLD_HOURS)
        query = query.filter(
            (EquipmentReservation.status != ReservationStatus.PENDING)
            | (EquipmentReservation.created_at >= cutoff)
        )
        if exclude_reservation_id is not None:
            query = query.filter(EquipmentReservation.reservation_id != exclude_reservation_id)
        return query.first()

    @classmethod
    def create_reservation(cls, db: Session, reservation_in: ReservationCreate, renter_id: int):
        renter = db.query(Customer).filter(Customer.customer_id == renter_id).first()
        if not renter:
            raise HTTPException(status_code=403, detail="A customer profile is required to rent equipment")
        if reservation_in.related_request_id is not None:
            job = db.get(ServiceRequest, reservation_in.related_request_id)
            if not job or job.customer_id != renter_id:
                raise HTTPException(status_code=404, detail="Service request not found")
            if job.status in {RequestStatus.CANCELLED, RequestStatus.COMPLETED}:
                raise HTTPException(status_code=409, detail="Only an active service request can be linked")
        equipment = (
            db.query(Equipment)
            .filter(Equipment.equipment_id == reservation_in.equipment_id)
            .with_for_update()
            .populate_existing()
            .first()
        )
        if not equipment:
            raise HTTPException(status_code=404, detail="Equipment not found")
        owner_provider = db.get(Provider, equipment.owner_provider_id)
        if equipment.approval_status != ApprovalStatus.APPROVED or not owner_provider or owner_provider.approval_status != ApprovalStatus.APPROVED:
            raise HTTPException(status_code=409, detail="Equipment is pending admin approval and cannot be reserved yet")
        if equipment.status in {
            EquipmentStatus.MAINTENANCE,
            EquipmentStatus.UNAVAILABLE,
            EquipmentStatus.SUSPENDED,
        }:
            raise HTTPException(status_code=409, detail="Equipment is not available for reservation")
        if reservation_in.handover_method == "delivery" and (
            equipment.delivery_radius is None or equipment.delivery_radius <= 0
        ):
            raise HTTPException(status_code=409, detail="Delivery is not available for this listing")
        conflict = cls.check_conflict(db, equipment.equipment_id, reservation_in.start_date, reservation_in.end_date)
        if conflict:
            raise HTTPException(status_code=409, detail="Equipment is already reserved for the selected dates")
        days = max(1, (reservation_in.end_date.date() - reservation_in.start_date.date()).days)
        item = EquipmentReservation(
            equipment_id=equipment.equipment_id,
            renter_customer_id=renter_id,
            related_request_id=reservation_in.related_request_id,
            start_datetime=reservation_in.start_date,
            end_datetime=reservation_in.end_date,
            daily_rate_snapshot=equipment.daily_rate,
            total_cost=days * equipment.daily_rate,
            handover_method=reservation_in.handover_method,
            handover_location=(
                reservation_in.handover_location.strip()
                if reservation_in.handover_method == "delivery"
                else equipment.pickup_location
            ),
            customer_note=(reservation_in.customer_note.strip() or None) if reservation_in.customer_note else None,
            status=ReservationStatus.PENDING,
        )
        db.add(item)
        db.flush()
        cls._sync_equipment_status(db, equipment)
        db.add_all(
            [
                Notification(
                    user_id=renter_id,
                    event_type="reservation_confirmed",
                    title="Equipment request sent",
                    message=f"Your request for {equipment.equipment_name} was sent to the provider for approval.",
                ),
                Notification(
                    user_id=equipment.owner_provider_id,
                    event_type="reservation_received",
                    title="New equipment reservation",
                    message=f"{equipment.equipment_name} has a new reservation request.",
                ),
            ]
        )
        db.commit()
        db.refresh(item)
        return cls._to_response(db, item, equipment)

    @classmethod
    def update_reservation_status(cls, db: Session, reservation_id: int, status_in: ReservationStatusUpdate, user_id: int):
        new_status = status_in.status.strip().lower()
        try:
            target_status = ReservationStatus(new_status)
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid status '{new_status}'")
        reservation = db.query(EquipmentReservation).filter(EquipmentReservation.reservation_id == reservation_id).first()
        if not reservation:
            raise HTTPException(status_code=404, detail="Reservation not found")
        equipment = (
            db.query(Equipment)
            .filter(Equipment.equipment_id == reservation.equipment_id)
            .with_for_update()
            .populate_existing()
            .first()
        )
        if equipment is None or equipment.owner_provider_id != user_id:
            raise HTTPException(status_code=403, detail="Only the equipment owner can update this reservation")
        reservation = (
            db.query(EquipmentReservation)
            .filter(EquipmentReservation.reservation_id == reservation_id)
            .with_for_update()
            .populate_existing()
            .first()
        )
        if target_status == reservation.status:
            return cls._to_response(db, reservation, equipment)
        if target_status not in cls.ALLOWED_TRANSITIONS[reservation.status]:
            raise HTTPException(
                status_code=409,
                detail=f"Cannot change reservation from '{reservation.status.value}' to '{new_status}'",
            )
        if target_status == ReservationStatus.RESERVED:
            if cls.check_conflict(db, equipment.equipment_id, reservation.start_datetime,
                                  reservation.end_datetime, reservation.reservation_id):
                raise HTTPException(status_code=409, detail="These dates are no longer available")
        reservation.status = target_status
        if status_in.notes:
            reservation.decision_note = status_in.notes.strip()[:2000]
        if target_status == ReservationStatus.RESERVED:
            reservation.reserved_at = datetime.now(timezone.utc).replace(tzinfo=None)
        if target_status == ReservationStatus.RETURNED:
            reservation.returned_at = datetime.now(timezone.utc).replace(tzinfo=None)
        cls._sync_equipment_status(db, equipment)
        db.add(
            Notification(
                user_id=reservation.renter_customer_id,
                event_type="reservation_status_updated",
                title="Equipment reservation updated",
                message=(
                    f"Your equipment request for {equipment.equipment_name} is now {target_status.value.replace('_', ' ')}."
                    + (f" Note: {reservation.decision_note}" if reservation.decision_note else "")
                ),
            )
        )
        db.commit()
        db.refresh(reservation)
        return cls._to_response(db, reservation, equipment)

    @classmethod
    def cancel_by_customer(cls, db: Session, reservation_id: int, customer_id: int, note: Optional[str] = None):
        reservation = db.query(EquipmentReservation).filter(
            EquipmentReservation.reservation_id == reservation_id,
            EquipmentReservation.renter_customer_id == customer_id,
        ).first()
        if not reservation:
            raise HTTPException(status_code=404, detail="Reservation not found")
        equipment = db.query(Equipment).filter(Equipment.equipment_id == reservation.equipment_id).with_for_update().populate_existing().first()
        reservation = db.query(EquipmentReservation).filter(
            EquipmentReservation.reservation_id == reservation_id
        ).with_for_update().populate_existing().one()
        if reservation.status not in {ReservationStatus.PENDING, ReservationStatus.RESERVED}:
            raise HTTPException(status_code=409, detail="This reservation can no longer be cancelled")
        reservation.status = ReservationStatus.CANCELLED
        if note:
            reservation.decision_note = note.strip()[:2000]
        cls._sync_equipment_status(db, equipment)
        db.add(Notification(
            user_id=equipment.owner_provider_id,
            event_type="reservation_cancelled",
            title="Equipment request cancelled",
            message=f"The customer cancelled the request for {equipment.equipment_name}.",
        ))
        db.commit()
        db.refresh(reservation)
        return cls._to_response(db, reservation, equipment)

    @classmethod
    def _sync_equipment_status(cls, db: Session, equipment: Equipment) -> None:
        # Production sessions disable autoflush. Persist the new reservation
        # status before querying, otherwise inventory stays one transition behind.
        db.flush()
        if equipment.status in {
            EquipmentStatus.MAINTENANCE,
            EquipmentStatus.UNAVAILABLE,
            EquipmentStatus.SUSPENDED,
        }:
            return
        active_statuses = {
            row[0]
            for row in db.query(EquipmentReservation.status)
            .filter(
                EquipmentReservation.equipment_id == equipment.equipment_id,
                EquipmentReservation.status.in_(cls.ACTIVE_STATUSES),
            )
            .all()
        }
        if ReservationStatus.IN_RENT in active_statuses:
            equipment.status = EquipmentStatus.IN_RENT
        elif ReservationStatus.RETURN_PENDING in active_statuses:
            equipment.status = EquipmentStatus.RETURN_PENDING
        elif active_statuses:
            equipment.status = EquipmentStatus.RESERVED
        else:
            equipment.status = EquipmentStatus.AVAILABLE

    @classmethod
    def get_user_reservations(cls, db: Session, user_id: int):
        rows = db.query(EquipmentReservation).filter(
            EquipmentReservation.renter_customer_id == user_id
        ).order_by(EquipmentReservation.reservation_id.desc()).all()
        return [cls._to_response(db, row) for row in rows]

    @classmethod
    def get_reservation_by_id(cls, db: Session, reservation_id: int, user_id: int, user_role: str):
        row = db.query(EquipmentReservation).filter(EquipmentReservation.reservation_id == reservation_id).first()
        if not row:
            return None
        equipment = db.query(Equipment).filter(Equipment.equipment_id == row.equipment_id).first()
        is_customer_owner = user_role == "customer" and row.renter_customer_id == user_id
        is_equipment_owner = (
            user_role == "provider"
            and equipment is not None
            and equipment.owner_provider_id == user_id
        )
        if not is_customer_owner and not is_equipment_owner:
            raise HTTPException(status_code=403, detail="You do not have access to this reservation")
        return cls._to_response(db, row, equipment)

    @staticmethod
    def _to_response(db: Session, row: EquipmentReservation, equipment: Optional[Equipment] = None):
        equipment = equipment or db.query(Equipment).filter(Equipment.equipment_id == row.equipment_id).first()
        renter = db.query(Customer).filter(Customer.customer_id == row.renter_customer_id).first()
        renter_name = renter.user.full_name if renter and renter.user else None
        renter_user = db.get(User, row.renter_customer_id)
        owner_user = db.get(User, equipment.owner_provider_id) if equipment else None
        owner_provider = db.get(Provider, equipment.owner_provider_id) if equipment else None
        days = max(1, (row.end_datetime.date() - row.start_datetime.date()).days)
        return ReservationResponse(
            id=row.reservation_id,
            equipment_id=row.equipment_id,
            related_request_id=row.related_request_id,
            overdue=(row.status in {ReservationStatus.IN_RENT, ReservationStatus.RETURN_PENDING}
                     and row.end_datetime.replace(tzinfo=None) < datetime.now(timezone.utc).replace(tzinfo=None)),
            equipment_name=equipment.equipment_name if equipment else None,
            equipment_image_url=equipment.image_url if equipment else None,
            renter_id=row.renter_customer_id,
            renter_name=renter_name,
            start_date=row.start_datetime,
            end_date=row.end_datetime,
            total_days=days,
            daily_price=float(row.daily_rate_snapshot),
            total_price=float(row.total_cost),
            hold_amount=float(equipment.deposit_amount if equipment else 0),
            delivery_fee=(
                float(equipment.delivery_fee or 0)
                if equipment and row.handover_method == "delivery"
                else 0
            ),
            handover_method=row.handover_method,
            handover_location=row.handover_location,
            customer_note=row.customer_note,
            owner_name=owner_user.full_name if owner_user else None,
            owner_business_name=owner_provider.business_name if owner_provider else None,
            owner_phone=None,
            renter_phone=None,
            status=row.status.value,
            payment_cleared=False,
            created_at=row.created_at,
            updated_at=None,
            notes=row.decision_note,
            pickup_location=equipment.pickup_location if equipment else None,
            return_location=equipment.return_location if equipment else None,
        )
