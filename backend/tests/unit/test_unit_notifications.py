from datetime import datetime, timedelta

from app.models.equipment import Equipment, EquipmentStatus
from app.models.equipment_reservation import EquipmentReservation, ReservationStatus
from app.models.notification import Notification
from app.models.notification_delivery import PushDevice
from app.models.service_category import ServiceCategory
from app.scripts.notify_overdue import notify_overdue
from tests.m1.helpers import API, bearer, provider_setup, register


def test_notification_preferences_and_push_devices(client, session_factory):
    user1 = register(client, "notif1@example.com", "customer").json()
    user2 = register(client, "notif2@example.com", "customer").json()
    h1 = bearer(user1["access_token"])
    h2 = bearer(user2["access_token"])

    # Defaults to False
    pref = client.get(f"{API}/notifications/preferences", headers=h1)
    assert pref.status_code == 200
    assert pref.json() == {"email_enabled": False}

    # Toggle on and off
    assert client.put(f"{API}/notifications/preferences", json={"email_enabled": True}, headers=h1).json() == {
        "email_enabled": True
    }
    assert client.put(f"{API}/notifications/preferences", json={"email_enabled": False}, headers=h1).json() == {
        "email_enabled": False
    }

    # Invalid Expo push token rejected
    bad = client.put(f"{API}/notifications/devices", json={"token": "not-an-expo-token"}, headers=h1)
    assert bad.status_code == 422

    # Register up to 10 devices, 11th returns 409
    for i in range(10):
        prefix = "ExpoPushToken" if i % 2 == 0 else "ExponentPushToken"
        r = client.put(f"{API}/notifications/devices", json={"token": f"{prefix}[device_{i}]"}, headers=h1)
        assert r.status_code == 200
        assert r.json() == {"registered": True}

    eleventh = client.put(f"{API}/notifications/devices", json={"token": "ExpoPushToken[device_10]"}, headers=h1)
    assert eleventh.status_code == 409

    # Re-registering an existing token under user2 transfers ownership cleanly
    transfer = client.put(f"{API}/notifications/devices", json={"token": "ExpoPushToken[device_0]"}, headers=h2)
    assert transfer.status_code == 200
    with session_factory() as db:
        row = db.get(PushDevice, "ExpoPushToken[device_0]")
        assert row is not None and row.user_id == user2["user"]["user_id"]

    # Unregister removes device
    removed = client.request("DELETE", f"{API}/notifications/devices", json={"token": "ExpoPushToken[device_0]"}, headers=h2)
    assert removed.status_code == 200
    assert removed.json() == {"registered": False}
    with session_factory() as db:
        assert db.get(PushDevice, "ExpoPushToken[device_0]") is None


def test_list_mark_read_and_mark_all_read_scoped_to_user(client, session_factory):
    u1 = register(client, "reader1@example.com", "customer").json()
    u2 = register(client, "reader2@example.com", "customer").json()
    u1_id, u2_id = u1["user"]["user_id"], u2["user"]["user_id"]

    now = datetime(2026, 6, 1, 12, 0, 0)
    with session_factory() as db:
        n1 = Notification(user_id=u1_id, event_type="e1", title="Older", message="m1", created_at=now - timedelta(minutes=5))
        n2 = Notification(user_id=u1_id, event_type="e2", title="Newer", message="m2", created_at=now)
        n3 = Notification(user_id=u2_id, event_type="e3", title="Other", message="m3", created_at=now)
        db.add_all([n1, n2, n3])
        db.commit()
        n1_id, n3_id = n1.notification_id, n3.notification_id

    h1 = bearer(u1["access_token"])
    items = client.get(f"{API}/notifications", headers=h1).json()
    assert [i["title"] for i in items] == ["Newer", "Older"]
    assert all(i["read"] is False for i in items)

    # Cannot mark another user's notification read
    assert client.post(f"{API}/notifications/{n3_id}/read", headers=h1).status_code == 404

    # Mark single read
    r = client.post(f"{API}/notifications/{n1_id}/read", headers=h1)
    assert r.status_code == 200
    assert r.json() == {"id": n1_id, "read": True}

    # Mark remaining read-all only updates unread count for current user
    bulk = client.post(f"{API}/notifications/read-all", headers=h1)
    assert bulk.status_code == 200
    assert bulk.json() == {"updated": 1}
    assert client.post(f"{API}/notifications/read-all", headers=h1).json() == {"updated": 0}


def test_notify_overdue_script_is_idempotent_per_day(client, session_factory):
    with session_factory() as db:
        cat = ServiceCategory(category_name="Tools", is_active=True)
        db.add(cat)
        db.commit()
        cat_id = cat.category_id

    renter = register(client, "renter@example.com", "customer").json()
    _, owner_id = provider_setup(client, session_factory, [cat_id], email="owner@example.com")
    renter_id = renter["user"]["user_id"]

    now = datetime(2026, 7, 10, 15, 0, 0)
    with session_factory() as db:
        eq = Equipment(owner_provider_id=owner_id, equipment_name="Generator", daily_rate=1500, status=EquipmentStatus.IN_RENT)
        db.add(eq)
        db.flush()

        overdue = EquipmentReservation(
            equipment_id=eq.equipment_id,
            renter_customer_id=renter_id,
            start_datetime=now - timedelta(days=3),
            end_datetime=now - timedelta(hours=2),
            daily_rate_snapshot=1500,
            total_cost=4500,
            status=ReservationStatus.IN_RENT,
        )
        not_due = EquipmentReservation(
            equipment_id=eq.equipment_id,
            renter_customer_id=renter_id,
            start_datetime=now - timedelta(hours=2),
            end_datetime=now + timedelta(days=1),
            daily_rate_snapshot=1500,
            total_cost=1500,
            status=ReservationStatus.IN_RENT,
        )
        returned = EquipmentReservation(
            equipment_id=eq.equipment_id,
            renter_customer_id=renter_id,
            start_datetime=now - timedelta(days=5),
            end_datetime=now - timedelta(days=4),
            daily_rate_snapshot=1500,
            total_cost=1500,
            status=ReservationStatus.RETURNED,
        )
        db.add_all([overdue, not_due, returned])
        db.commit()
        overdue_id = overdue.reservation_id

    with session_factory() as db:
        assert notify_overdue(db, now=now) == 1
        # Running again same day does not duplicate notifications
        assert notify_overdue(db, now=now) == 0

        event = f"rental_overdue_{overdue_id}_{now.date().isoformat()}"
        notified_users = {n.user_id for n in db.query(Notification).filter_by(event_type=event).all()}
        assert notified_users == {renter_id, owner_id}

        # Next day triggers a fresh reminder
        assert notify_overdue(db, now=now + timedelta(days=1)) == 1
