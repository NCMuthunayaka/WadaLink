from datetime import datetime, timedelta, timezone
import pytest
from app.models.notification import Notification
from app.models.notification_delivery import NotificationDelivery
from app.models.equipment_reservation import EquipmentReservation, ReservationStatus
from app.models.equipment import Equipment
from app.models.provider import ApprovalStatus
from app.core.rate_limit import WindowLimiter
from app.scripts.notify_overdue import notify_overdue
from tests.m1.helpers import API, register, bearer, provider_setup, post_job


def test_customer_provider_journey_and_outsider_access(client, session_factory, monkeypatch):
    monkeypatch.setattr('app.api.v1.requests.ClassificationService.classify_request', lambda *a, **k: None)
    customer = register(client).json()
    outsider = register(client, 'outsider@example.com').json()
    provider_token, _ = provider_setup(client, session_factory, [])
    customer_headers, provider_headers, other_headers = bearer(customer['access_token']), bearer(provider_token), bearer(outsider['access_token'])
    job = post_job(client, customer['access_token'])
    path = f"{API}/chat/{job['id']}"
    assert client.get(path, headers=customer_headers).status_code == 403
    quote = client.post(f'{API}/quotations', headers=provider_headers, json={'request_id': int(job['id']), 'proposed_price': 1500})
    assert quote.status_code == 201, quote.text
    selected = client.post(f"{API}/quotations/request/{job['id']}/select/{quote.json()['id']}", headers=customer_headers)
    assert selected.status_code == 200
    assert client.post(path, headers=customer_headers, json={'text': 'Please bring tools'}).status_code == 201
    assert client.get(path, headers=provider_headers).json()[0]['text'] == 'Please bring tools'
    assert client.get(path, headers=other_headers).status_code == 403
    assert client.post(path, headers=other_headers, json={'text': 'Intrusion'}).status_code == 403
    assert client.post(path, headers=customer_headers, json={'text': ''}).status_code == 422
    for action in ('start', 'complete'):
        assert client.post(f"{API}/providers/jobs/{job['id']}/{action}", headers=provider_headers).status_code == 200
    review_path = f"{API}/reviews/request/{job['id']}"
    assert client.post(review_path, headers=other_headers, json={'rating': 5}).status_code in (403, 404)
    assert client.post(review_path, headers=customer_headers, json={'rating': 5, 'comment': 'Completed'}).status_code == 200
    assert client.post(review_path, headers=provider_headers, json={'rating': 4}).status_code == 200
    assert client.post(review_path, headers=customer_headers, json={'rating': 5}).status_code == 409
    notifications = client.get(f'{API}/notifications', headers=customer_headers).json()
    assert notifications
    notification_id = notifications[0]['id']
    assert client.post(f'{API}/notifications/{notification_id}/read', headers=other_headers).status_code == 404
    assert client.post(f'{API}/notifications/{notification_id}/read', headers=customer_headers).json()['read']
    assert client.patch(f'{API}/users/me', headers=customer_headers, json={'full_name': 'Updated Customer'}).status_code == 200
    assert client.patch(f'{API}/users/me', headers=customer_headers, json={'latitude': 999}).status_code == 422
    assert client.patch(f'{API}/users/me/provider', headers=customer_headers, json={'bio': 'Invalid role'}).status_code == 403


def test_job_link_privacy_overdue_and_expired_hold(client, session_factory, monkeypatch):
    monkeypatch.setattr('app.api.v1.requests.ClassificationService.classify_request', lambda *a, **k: None)
    customer = register(client).json()
    other = register(client, 'other@example.com').json()
    owner_token, _ = provider_setup(client, session_factory, [])
    renter, owner = bearer(customer['access_token']), bearer(owner_token)
    job = post_job(client, customer['access_token'])
    foreign_job = post_job(client, other['access_token'])
    equipment = client.post(f'{API}/equipment/', headers=owner, json={'name': 'Drill', 'category': 'Tools', 'price_per_day': 500}).json()
    with session_factory() as db:
        row = db.get(Equipment, equipment['id'])
        row.approval_status = ApprovalStatus.APPROVED
        db.commit()
    start = datetime.now() + timedelta(days=2)
    body = {'equipment_id': equipment['id'], 'start_date': start.isoformat(), 'end_date': (start + timedelta(days=1)).isoformat(), 'related_request_id': int(foreign_job['id'])}
    assert client.post(f'{API}/reservations/', headers=renter, json=body).status_code == 404
    body['related_request_id'] = int(job['id'])
    booking = client.post(f'{API}/reservations/', headers=renter, json=body)
    assert booking.status_code == 201, booking.text
    reservation = booking.json()
    assert reservation['related_request_id'] == int(job['id'])
    assert reservation['owner_phone'] is None and reservation['renter_phone'] is None
    with session_factory() as db:
        row = db.get(EquipmentReservation, reservation['id'])
        row.created_at = datetime.now() - timedelta(days=2)
        db.commit()
    second = client.post(f'{API}/reservations/', headers=renter, json=body)
    assert second.status_code == 201
    assert client.patch(f"{API}/reservations/{reservation['id']}/status", headers=owner, json={'status': 'reserved'}).status_code == 409
    with session_factory() as db:
        row = db.get(EquipmentReservation, second.json()['id'])
        row.status = ReservationStatus.IN_RENT
        row.start_datetime = datetime.now() - timedelta(days=3)
        row.end_datetime = datetime.now() - timedelta(days=1)
        db.commit()
        assert notify_overdue(db) == 1
        assert notify_overdue(db) == 0
    assert client.get(f"{API}/reservations/{second.json()['id']}", headers=renter).json()['overdue'] is True


def test_email_failure_is_retried_without_losing_in_app_notification(client, session_factory, monkeypatch):
    from app.services import delivery_service
    customer = register(client).json()
    headers = bearer(customer['access_token'])
    assert client.put(f'{API}/notifications/preferences', headers=headers, json={'email_enabled': True}).status_code == 200
    with session_factory() as db:
        db.add(Notification(user_id=customer['user']['user_id'], event_type='test', title='Update'))
        db.commit()
        assert db.query(NotificationDelivery).count() == 1
        monkeypatch.setattr(delivery_service, 'send_email', lambda *a: (_ for _ in ()).throw(TimeoutError()))
        assert delivery_service.deliver_one(db)
        row = db.query(NotificationDelivery).one()
        assert row.status == 'pending' and row.attempts == 1
        assert db.query(Notification).count() == 1
        row.next_attempt_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(seconds=1)
        db.commit()
        monkeypatch.setattr(delivery_service, 'send_email', lambda *a: None)
        assert delivery_service.deliver_one(db)
        assert db.query(NotificationDelivery).one().status == 'sent'


def test_push_opt_out_cancels_queued_delivery(client, session_factory, monkeypatch):
    from app.services import delivery_service
    user = register(client).json(); headers = bearer(user['access_token'])
    token = 'ExponentPushToken[test-device]'
    assert client.put(f'{API}/notifications/devices', headers=headers, json={'token': token}).status_code == 200
    assert client.put(f'{API}/notifications/devices', headers=headers, json={'token': 'bad'}).status_code == 422
    with session_factory() as db:
        db.add(Notification(user_id=user['user']['user_id'], event_type='test', title='Update'))
        db.commit()
    assert client.request('DELETE', f'{API}/notifications/devices', headers=headers, json={'token': token}).status_code == 200
    monkeypatch.setattr(delivery_service, 'send_push', lambda *a: pytest.fail('Opted-out device must not be contacted'))
    with session_factory() as db:
        assert delivery_service.deliver_one(db)
        assert db.query(NotificationDelivery).one().status == 'skipped'


def test_rate_limit_expiry_and_http_enforcement(client):
    clock = [0]
    limiter = WindowLimiter(clock=lambda: clock[0])
    assert limiter.allow('ip', 1)[0]
    assert not limiter.allow('ip', 1)[0]
    clock[0] = 61
    assert limiter.allow('ip', 1)[0]
    for _ in range(20):
        assert client.post(f'{API}/auth/login', json={}).status_code == 422
    response = client.post(f'{API}/auth/login', json={})
    assert response.status_code == 429 and int(response.headers['Retry-After']) > 0
