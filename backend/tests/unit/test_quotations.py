from datetime import datetime
from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.main import app
from app.models.provider import ApprovalStatus, Provider
from app.models.service_appointment import AppointmentStatus, ServiceAppointment
from app.schemas.quotation import QuotationCreate
from tests.m1.helpers import API, bearer, post_job, register, register_provider


def test_quotation_routes_are_registered():
    paths = app.openapi()['paths']
    assert '/api/v1/quotations' in paths
    assert '/api/v1/quotations/request/{request_id}' in paths
    assert '/api/v1/quotations/request/{request_id}/select/{quotation_id}' in paths
    assert '/api/v1/appointments/request/{request_id}' in paths


def test_quotation_payload_validates_price_and_request():
    payload = QuotationCreate(
        request_id=4,
        proposed_price=Decimal('125.50'),
        estimated_duration_hours=Decimal('2.5'),
        available_from=datetime(2026, 11, 22, 14, 0),
        message='Materials and labour included.',
    )
    assert payload.request_id == 4
    assert payload.proposed_price == Decimal('125.50')

    with pytest.raises(ValidationError):
        QuotationCreate(request_id=0, proposed_price=-1)


def test_selecting_quote_persists_retry_safe_appointment_and_tracks_job(client, session_factory):
    customer = register(client, "booking-customer@example.com").json()
    provider = register_provider(client, session_factory, "booking-provider@example.com")
    customer_token = customer["access_token"]
    provider_token = provider["access_token"]
    provider_id = provider["user"]["user_id"]
    with session_factory() as db:
        db.get(Provider, provider_id).approval_status = ApprovalStatus.APPROVED
        db.commit()

    request = post_job(
        client,
        customer_token,
        preferredDate="2026-12-10",
        preferredTimeSlot="Morning",
    )
    quote_response = client.post(
        f"{API}/quotations",
        json={
            "request_id": int(request["id"]),
            "proposed_price": "1250.00",
            "available_from": "2026-12-10T09:00:00",
        },
        headers=bearer(provider_token),
    )
    assert quote_response.status_code == 201
    quotation_id = quote_response.json()["id"]

    selected = client.post(
        f"{API}/quotations/request/{request['id']}/select/{quotation_id}",
        headers=bearer(customer_token),
    )
    assert selected.status_code == 200

    appointment_response = client.get(
        f"{API}/appointments/request/{request['id']}",
        headers=bearer(customer_token),
    )
    assert appointment_response.status_code == 200
    appointment = appointment_response.json()
    assert appointment["quotationId"] == quotation_id
    assert appointment["status"] == "booked"
    assert appointment["preferredDate"] == "2026-12-10"
    assert appointment["preferredTimeSlot"] == "Morning"
    assert appointment["scheduledAt"].startswith("2026-12-10T09:00:00")

    retry = client.post(
        f"{API}/quotations/request/{request['id']}/select/{quotation_id}",
        headers=bearer(customer_token),
    )
    assert retry.status_code == 200
    assert client.get(
        f"{API}/appointments/request/{request['id']}",
        headers=bearer(provider_token),
    ).json()["id"] == appointment["id"]

    assert client.post(
        f"{API}/providers/jobs/{request['id']}/start",
        headers=bearer(provider_token),
    ).status_code == 200
    assert client.get(
        f"{API}/appointments/request/{request['id']}",
        headers=bearer(customer_token),
    ).json()["status"] == AppointmentStatus.IN_PROGRESS.value

    assert client.post(
        f"{API}/providers/jobs/{request['id']}/complete",
        headers=bearer(provider_token),
    ).status_code == 200
    assert client.get(
        f"{API}/appointments/request/{request['id']}",
        headers=bearer(customer_token),
    ).json()["status"] == AppointmentStatus.COMPLETED.value

    with session_factory() as db:
        assert db.query(ServiceAppointment).filter_by(request_id=int(request["id"])).count() == 1
