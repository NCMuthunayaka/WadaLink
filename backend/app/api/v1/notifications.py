from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.notification import Notification
from app.models.user import User
from app.models.notification_delivery import NotificationPreference, PushDevice
from pydantic import BaseModel, Field

router = APIRouter(prefix='/notifications', tags=['Notifications'])


class Preferences(BaseModel):
    email_enabled: bool


class DeviceRegistration(BaseModel):
    token: str = Field(max_length=255, pattern=r'^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$')


@router.get('/preferences')
def preferences(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    row = db.get(NotificationPreference, user.user_id)
    return {'email_enabled': bool(row and row.email_enabled)}


@router.put('/preferences')
def update_preferences(payload: Preferences, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    row = db.get(NotificationPreference, user.user_id)
    if not row:
        row = NotificationPreference(user_id=user.user_id)
        db.add(row)
    row.email_enabled = payload.email_enabled
    db.commit()
    return {'email_enabled': row.email_enabled}


@router.put('/devices')
def register_device(payload: DeviceRegistration, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    row = db.get(PushDevice, payload.token)
    if not row:
        if db.query(PushDevice).filter_by(user_id=user.user_id).count() >= 10:
            raise HTTPException(409, 'Device limit reached; remove an existing device first')
        row = PushDevice(token=payload.token, user_id=user.user_id)
        db.add(row)
    row.user_id = user.user_id
    db.commit()
    return {'registered': True}


@router.delete('/devices')
def unregister_device(payload: DeviceRegistration, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.query(PushDevice).filter_by(token=payload.token, user_id=user.user_id).delete()
    db.commit()
    return {'registered': False}
def item(n): return {'id': n.notification_id, 'type': n.event_type, 'requestId': str(n.related_request_id) if n.related_request_id else None, 'title': n.title, 'body': n.message or '', 'createdAt': n.created_at, 'read': n.is_read}
@router.get('')
def list_notifications(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return [item(n) for n in db.query(Notification).filter_by(user_id=user.user_id).order_by(Notification.created_at.desc()).limit(100).all()]
@router.post('/{notification_id}/read')
def mark_read(notification_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    notification = db.query(Notification).filter_by(notification_id=notification_id, user_id=user.user_id).first()
    if not notification:
        raise HTTPException(status_code=404, detail='Notification not found')
    notification.is_read = True
    db.commit()
    return {'id': notification_id, 'read': True}

@router.post('/read-all')
def mark_all_read(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    updated = db.query(Notification).filter_by(user_id=user.user_id, is_read=False).update(
        {Notification.is_read: True}, synchronize_session=False
    )
    db.commit()
    return {'updated': updated}
