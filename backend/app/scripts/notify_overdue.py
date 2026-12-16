"""Daily non-financial overdue reminders; no automatic penalties."""
from datetime import datetime, timezone
from app.models.base import SessionLocal
from app.models.equipment_reservation import EquipmentReservation, ReservationStatus
from app.models.equipment import Equipment
from app.models.notification import Notification


def notify_overdue(db, now=None):
    now = now or datetime.now(timezone.utc).replace(tzinfo=None)
    rows = db.query(EquipmentReservation).filter(
        EquipmentReservation.status.in_([ReservationStatus.IN_RENT, ReservationStatus.RETURN_PENDING]),
        EquipmentReservation.end_datetime < now,
    ).with_for_update(skip_locked=True).all()
    count = 0
    for row in rows:
        event = f'rental_overdue_{row.reservation_id}_{now.date().isoformat()}'
        if db.query(Notification).filter_by(event_type=event).first(): continue
        equipment = db.get(Equipment, row.equipment_id)
        for user_id in {row.renter_customer_id, equipment.owner_provider_id}:
            db.add(Notification(user_id=user_id, event_type=event,
                title='Equipment return overdue', message=f'Reservation #{row.reservation_id} is past its return time. Arrange the return through the owner. No automatic penalty has been charged.'))
        count += 1
    db.commit()
    return count


if __name__ == '__main__':
    import app.services.delivery_service  # queue opted-in external delivery
    with SessionLocal() as db:
        print(f'Overdue reservations notified: {notify_overdue(db)}')
