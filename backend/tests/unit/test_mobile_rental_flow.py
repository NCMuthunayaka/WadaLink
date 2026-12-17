"""Exercise the exact HTTP contracts used by the mobile rental screens."""
from datetime import datetime, timedelta

from app.models.equipment import Equipment
from app.models.provider import ApprovalStatus
from tests.m1.helpers import API, bearer, provider_setup, register


def _approve_equipment(session_factory, equipment_id: int) -> None:
    with session_factory() as db:
        row = db.get(Equipment, equipment_id)
        row.approval_status = ApprovalStatus.APPROVED
        db.commit()


def test_mobile_rental_request_approval_return_and_cancellation(client, session_factory):
    owner_token, _ = provider_setup(client, session_factory, [], email="owner-flow@example.com")
    customer = register(client, "customer-flow@example.com").json()
    owner, renter = bearer(owner_token), bearer(customer["access_token"])
    listing = client.post(f"{API}/equipment/", headers=owner, json={
        "name": "Cordless drill", "category": "Power tools", "price_per_day": 1200,
        "deposit": 2000, "description": "Drill with charger", "pickup_location": "Nugegoda",
        "delivery_fee": 450, "delivery_radius": 20,
    })
    assert listing.status_code == 201, listing.text
    equipment_id = listing.json()["id"]
    _approve_equipment(session_factory, equipment_id)
    catalog = client.get(f"{API}/equipment/", params={"search": "drill", "status": "available", "limit": 50})
    assert [item["id"] for item in catalog.json()] == [equipment_id]
    start = (datetime.now() + timedelta(days=2)).replace(hour=9, minute=30, second=0, microsecond=0)
    end = (start + timedelta(days=2)).replace(hour=16)
    dates = {"equipment_id": equipment_id, "start_date": start.isoformat(), "end_date": end.isoformat()}
    assert client.get(f"{API}/reservations/check-availability", params=dates).json()["available"] is True
    booking_details = {
        **dates,
        "handover_method": "delivery",
        "handover_location": "14 Lake Road, Colombo",
        "customer_note": "Call when outside.",
    }
    response = client.post(f"{API}/reservations/", headers=renter, json=booking_details)
    assert response.status_code == 201, response.text
    booking = response.json()
    assert booking["status"] == "pending"
    assert booking["total_price"] == 2400
    assert booking["hold_amount"] == 2000
    assert booking["handover_method"] == "delivery"
    assert booking["handover_location"] == "14 Lake Road, Colombo"
    assert booking["customer_note"] == "Call when outside."
    assert booking["delivery_fee"] == 450
    assert booking["payment_cleared"] is False
    assert booking["owner_name"] == "Alice Perera"
    reservation_id = booking["id"]
    conflict = client.get(f"{API}/reservations/check-availability", params=dates)
    assert conflict.status_code == 200, conflict.text
    assert conflict.json()["available"] is False
    assert conflict.json()["conflict_start"] == dates["start_date"]
    assert client.post(f"{API}/reservations/", headers=renter, json=dates).status_code == 409
    assert client.get(f"{API}/reservations/my", headers=renter).json()[0]["id"] == reservation_id
    assert client.get(f"{API}/reservations/fleet", headers=owner).json()[0]["id"] == reservation_id
    assert client.patch(f"{API}/reservations/{reservation_id}/status", headers=renter, json={"status": "reserved"}).status_code == 403
    assert client.patch(f"{API}/reservations/{reservation_id}/status", headers=owner, json={"status": "in_rent"}).status_code == 409
    for status in ("reserved", "in_rent", "return_pending", "returned"):
        result = client.patch(f"{API}/reservations/{reservation_id}/status", headers=owner, json={"status": status})
        assert result.status_code == 200, result.text
        assert result.json()["status"] == status
    assert client.get(f"{API}/equipment/{equipment_id}").json()["status"] == "available"
    second = client.post(f"{API}/reservations/", headers=renter, json=dates).json()
    cancelled = client.post(f"{API}/reservations/{second['id']}/cancel", headers=renter, json={"status": "cancelled", "notes": "Plans changed"})
    assert cancelled.status_code == 200, cancelled.text
    assert cancelled.json()["status"] == "cancelled"
    assert client.get(f"{API}/reservations/check-availability", params=dates).json()["available"] is True


def test_availability_rejects_missing_equipment(client):
    start = datetime.now() + timedelta(days=2)
    response = client.get(f"{API}/reservations/check-availability", params={
        "equipment_id": 9999, "start_date": start.isoformat(), "end_date": (start + timedelta(days=1)).isoformat(),
    })
    assert response.status_code == 404


def test_delivery_requires_address_and_listing_delivery_support(client, session_factory):
    owner_token, _ = provider_setup(client, session_factory, [], email="pickup-only@example.com")
    customer_token = register(client, "delivery-customer@example.com").json()["access_token"]
    owner, customer = bearer(owner_token), bearer(customer_token)
    listing = client.post(f"{API}/equipment/", headers=owner, json={
        "name": "Hand saw", "category": "Tools", "price_per_day": 300,
        "pickup_location": "Kandy",
    })
    assert listing.status_code == 201
    _approve_equipment(session_factory, listing.json()["id"])
    start = datetime.now() + timedelta(days=2)
    payload = {
        "equipment_id": listing.json()["id"],
        "start_date": start.isoformat(),
        "end_date": (start + timedelta(days=1)).isoformat(),
        "handover_method": "delivery",
        "handover_location": "No. 2, Kandy",
    }
    response = client.post(f"{API}/reservations/", headers=customer, json=payload)
    assert response.status_code == 409
    del payload["handover_location"]
    assert client.post(f"{API}/reservations/", headers=customer, json=payload).status_code == 422
