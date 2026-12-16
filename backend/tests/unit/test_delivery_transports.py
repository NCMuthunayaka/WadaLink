import httpx
import pytest
from app.integrations import email, push


def test_resend_transport_is_idempotent_and_omits_private_message(monkeypatch):
    monkeypatch.setenv('RESEND_API_KEY', 'test-only')
    monkeypatch.setenv('EMAIL_FROM', 'WedaLink <test@example.com>')
    calls = []
    def post(url, **kwargs):
        calls.append((url, kwargs))
        return httpx.Response(200, json={'id': 'email-id'}, request=httpx.Request('POST', url))
    monkeypatch.setattr(email.httpx, 'post', post)
    for _ in range(2): email.send_email('recipient@example.com', 'Private job details', 'delivery-uuid')
    assert calls[0][1]['headers']['Idempotency-Key'] == calls[1][1]['headers']['Idempotency-Key']
    assert 'Private job details' not in str(calls[0][1]['json'])


def test_push_ticket_and_receipt_and_unregistered_device(monkeypatch):
    replies = iter([{'status': 'ok', 'id': 'ticket'}, {}, {'ticket': {'status': 'ok'}}, {'status': 'error', 'details': {'error': 'DeviceNotRegistered'}}])
    monkeypatch.setattr(push, '_post', lambda *a: next(replies))
    assert push.send_push('ExponentPushToken[test]', 1) == 'ticket'
    assert push.check_receipt('ticket') is None
    assert push.check_receipt('ticket')['status'] == 'ok'
    with pytest.raises(push.DeviceNotRegistered): push.send_push('ExponentPushToken[invalid]', 1)
