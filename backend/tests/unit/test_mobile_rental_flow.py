"""Exercise the exact HTTP contracts used by the mobile rental screens."""
from datetime import datetime, timedelta

from tests.m1.helpers import API, bearer, provider_setup, register


def test_mobile_rental_request_approval_return_and_cancellation(client, session_factory):
    owner_token, _ = provider_setup(client, session_factory, [], email="owner-flow@example.com")
    customer = register(client, "customer-flow@example.com").json()
    owner, renter = bearer(owner_token), bearer(customer["access_token"])
    listing = client.post(f"{API}/equipment/", headers=owner, json={
        "name": "Cordless drill", "category": "Power tools", "price_per_day": 1200,
        "deposit": 2000, "description": "Drill with charger", "pickup_location": "Nugegoda",
    })
    assert listing.status_code == 201, listing.text
    equipment_id = listing.json()["id"]
    catalog = client.get(f"{API}/equipment/", params={"search": "drill", "status": "available", "limit": 50})
    assert [item["id"] for item in catalog.json()] == [equipment_id]
    start = (datetime.now() + timedelta(days=2)).replace(hour=9, minute=0, second=0, microsecond=0)
    dates = {"equipment_id": equipment_id, "start_date": start.isoformat(), "end_date": (start + timedelta(days=2)).isoformat()}
    assert client.get(f"{API}/reservations/check-availability", params=dates).json()["available"] is True
    response = client.post(f"{API}/reservations/", headers=renter, json=dates)
    assert response.status_code == 201, response.text
    booking = response.json()
    assert booking["status"] == "pending"
    assert booking["total_price"] == 2400
    assert booking["hold_amount"] == 2000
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
