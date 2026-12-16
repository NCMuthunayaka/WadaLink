"""Transactional outbox. No network I/O happens in marketplace requests."""
from datetime import datetime, timedelta, timezone
from sqlalchemy import event
from sqlalchemy.orm import Session
from app.models.notification import Notification
from app.models.notification_delivery import NotificationDelivery, NotificationPreference, PushDevice
from app.models.user import User, AccountStatus
from app.integrations.email import send_email
from app.integrations.push import send_push, check_receipt


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


@event.listens_for(Session, 'before_flush')
def queue_deliveries(session, flush_context, instances):
    for notification in list(session.new):
        if not isinstance(notification, Notification):
            continue
        preference = session.get(NotificationPreference, notification.user_id)
        user = session.get(User, notification.user_id)
        if not user or user.account_status != AccountStatus.ACTIVE:
            continue
        destinations = []
        if preference and preference.email_enabled:
            destinations.append(('email', user.email))
        destinations.extend(('push', d.token) for d in session.query(PushDevice).filter_by(user_id=user.user_id))
        for channel, destination in destinations:
            session.add(NotificationDelivery(notification=notification, channel=channel,
                                             destination=destination, next_attempt_at=utcnow()))


def deliver_one(db: Session) -> bool:
    now = utcnow()
    row = db.query(NotificationDelivery).filter(
        NotificationDelivery.status.in_(['pending', 'accepted']),
        NotificationDelivery.next_attempt_at <= now,
    ).order_by(NotificationDelivery.delivery_id).with_for_update(skip_locked=True).first()
    if not row:
        db.rollback()
        return False
    user = db.get(User, row.notification.user_id)
    preference = db.get(NotificationPreference, row.notification.user_id)
    device = db.get(PushDevice, row.destination) if row.channel == 'push' else None
    allowed = user and user.account_status == AccountStatus.ACTIVE and (
        (row.channel == 'email' and preference and preference.email_enabled and user.email == row.destination)
        or (row.channel == 'push' and device and device.user_id == user.user_id))
    if not allowed:
        row.status = 'skipped'
    else:
        row.attempts += 1
        try:
            if row.channel == 'email':
                send_email(row.destination, row.notification.title, row.delivery_key)
                row.status = 'sent'
            elif row.status == 'accepted':
                receipt = check_receipt(row.ticket_id)
                if receipt is None:
                    if row.attempts >= 100:
                        row.status, row.last_error = 'failed', 'ReceiptUnavailable'
                    else:
                        row.next_attempt_at = now + timedelta(minutes=15)
                else:
                    row.status = 'sent'
            else:
                row.ticket_id = send_push(row.destination, row.notification.notification_id)
                row.status = 'accepted'
                row.next_attempt_at = now + timedelta(minutes=15)
            if row.status != 'failed':
                row.last_error = None
        except Exception as exc:
            # Store only the class: provider responses can contain addresses/tokens.
            row.last_error = type(exc).__name__
            if type(exc).__name__ == 'DeviceNotRegistered' and device:
                db.delete(device)
                row.status = 'failed'
            elif row.attempts >= (100 if row.status == 'accepted' else 5):
                row.status = 'failed'
            else:
                row.next_attempt_at = now + timedelta(seconds=min(3600, 30 * 2 ** min(row.attempts, 7)))
    db.commit()
    return True
