"""End-to-end tests for admin approval workflows on provider registration and equipment listings."""
from datetime import datetime, timedelta

from app.core.security import create_access_token, hash_password
from app.models.equipment import Equipment
from app.models.provider import ApprovalStatus
from app.models.service_category import ServiceCategory
from app.models.user import AccountStatus, User, UserRole
from tests.m1.helpers import API, bearer, post_job, provider_setup, register


def _admin_headers(session_factory) -> dict[str, str]:
    with session_factory() as db:
        admin = User(
            full_name="System Admin",
            email="admin-workflow@example.com",
            password_hash=hash_password("Admin@1234"),
            role=UserRole.ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        db.add(admin)
        db.commit()
        token = create_access_token(subject=str(admin.user_id), extra_claims={"role": "admin"})
    return bearer(token)


def test_provider_registration_admin_approval_notifications_and_customer_matching(client, session_factory, monkeypatch):
    monkeypatch.setattr("app.api.v1.requests.ClassificationService.classify_request", lambda *a, **k: None)
    admin = _admin_headers(session_factory)

    with session_factory() as db:
        cat = ServiceCategory(category_name="Electrical Approval Test", is_active=True)
        db.add(cat)
        db.commit()
        cat_id = cat.category_id

    # 1. Provider registers -> starts pending, gets initial notification, appears on admin pending queue.
    reg_res = register(
        client,
        email="new-provider@example.com",
        role="provider",
        service_category_ids=[cat_id],
    )
    assert reg_res.status_code == 201, reg_res.text
    provider_data = reg_res.json()
    provider_token = provider_data["access_token"]
    provider_id = provider_data["user"]["user_id"]
    provider_headers = bearer(provider_token)

    dash = client.get(f"{API}/providers/dashboard", headers=provider_headers)
    assert dash.status_code == 200, dash.text
    assert dash.json()["approvalStatus"] == "pending"

    notifs = client.get(f"{API}/notifications", headers=provider_headers)
    assert notifs.status_code == 200
    assert any(n["type"] == "provider_pending_approval" for n in notifs.json())

    pending_list = client.get(f"{API}/admin/providers/pending", headers=admin)
    assert pending_list.status_code == 200
    assert any(p["providerId"] == provider_id for p in pending_list.json())

    admin_summary = client.get(f"{API}/admin/dashboard", headers=admin)
    assert admin_summary.status_code == 200
    assert admin_summary.json()["pendingApprovals"] >= 1

    # 2. Customer creates a matching request -> pending provider MUST NOT appear on customer side.
    customer_data = register(client, email="needer@example.com").json()
    customer_headers = bearer(customer_data["access_token"])
    job = post_job(client, customer_data["access_token"], categoryId=cat_id)

    matches_before = client.get(f"{API}/requests/{job['id']}/matches", headers=customer_headers)
    assert matches_before.status_code == 200
    assert [p["providerId"] for p in matches_before.json()["providers"]] == []

    # 3. Admin rejects first -> provider receives rejection notification and stays hidden.
    rej = client.post(
        f"{API}/admin/providers/{provider_id}/reject",
        headers=admin,
        json={"reason": "Missing electrical trade license"},
    )
    assert rej.status_code == 200, rej.text
    assert rej.json()["approvalStatus"] == "rejected"

    notifs_after_rej = client.get(f"{API}/notifications", headers=provider_headers).json()
    rej_notif = next((n for n in notifs_after_rej if n["type"] == "provider_reject"), None)
    assert rej_notif is not None
    assert "Missing electrical trade license" in rej_notif["body"]

    matches_rejected = client.get(f"{API}/requests/{job['id']}/matches", headers=customer_headers).json()
    assert matches_rejected["providers"] == []

    # 4. Admin approves -> provider receives approval notification, status updates, and appears to customer.
    app_res = client.post(
        f"{API}/admin/providers/{provider_id}/approve",
        headers=admin,
        json={"reason": "Verified trade credentials"},
    )
    assert app_res.status_code == 200, app_res.text
    assert app_res.json()["approvalStatus"] == "approved"

    assert client.get(f"{API}/providers/dashboard", headers=provider_headers).json()["approvalStatus"] == "approved"

    notifs_after_app = client.get(f"{API}/notifications", headers=provider_headers).json()
    assert any(n["type"] == "provider_approve" for n in notifs_after_app)

    matches_after = client.get(f"{API}/requests/{job['id']}/matches", headers=customer_headers)
    assert matches_after.status_code == 200
    assert [p["providerId"] for p in matches_after.json()["providers"]] == [provider_id]


def test_equipment_creation_admin_approval_rejection_resubmit_and_customer_visibility(client, session_factory):
    admin = _admin_headers(session_factory)
    owner_token, owner_id = provider_setup(client, session_factory, [], email="eq-owner@example.com")
    customer_token = register(client, email="eq-customer@example.com").json()["access_token"]
    owner, customer = bearer(owner_token), bearer(customer_token)

    # 1. Approved provider adds equipment -> starts pending admin approval.
    created = client.post(
        f"{API}/equipment/",
        headers=owner,
        json={
            "name": "Hilti Rotary Hammer",
            "category": "Power Tools",
            "price_per_day": 1800,
            "deposit": 5000,
            "description": "Heavy-duty SDS drill",
            "pickup_location": "Colombo 05",
        },
    )
    assert created.status_code == 201, created.text
    eq = created.json()
    eq_id = eq["id"]
    assert eq["approval_status"] == "pending"

    # Visible in owner fleet and admin pending filter/dashboard.
    fleet = client.get(f"{API}/equipment/fleet", headers=owner)
    assert fleet.status_code == 200
    assert [(item["id"], item["approval_status"]) for item in fleet.json()] == [(eq_id, "pending")]

    admin_dash = client.get(f"{API}/admin/dashboard", headers=admin).json()
    assert admin_dash["pendingEquipmentApprovals"] >= 1

    admin_pending_eq = client.get(f"{API}/admin/equipment", params={"status": "pending"}, headers=admin)
    assert admin_pending_eq.status_code == 200
    assert any(item["equipmentId"] == eq_id and item["approvalStatus"] == "pending" for item in admin_pending_eq.json())

    # Hidden from public/customer catalog and customer detail, visible to owner & admin.
    assert client.get(f"{API}/equipment/").json() == []
    assert client.get(f"{API}/equipment/{eq_id}").status_code == 404
    assert client.get(f"{API}/equipment/{eq_id}", headers=customer).status_code == 404
    assert client.get(f"{API}/equipment/{eq_id}", headers=owner).status_code == 200
    assert client.get(f"{API}/equipment/{eq_id}", headers=admin).status_code == 200

    # Customer cannot book unapproved equipment.
    start = (datetime.now() + timedelta(days=2)).replace(microsecond=0)
    end = start + timedelta(days=1)
    blocked = client.post(
        f"{API}/reservations/",
        headers=customer,
        json={"equipment_id": eq_id, "start_date": start.isoformat(), "end_date": end.isoformat()},
    )
    assert blocked.status_code == 409

    # 2. Admin rejects equipment with reason -> owner notified + rejection reason surfaced.
    rej = client.post(
        f"{API}/admin/equipment/{eq_id}/reject",
        headers=admin,
        json={"reason": "Add clear photo showing serial number"},
    )
    assert rej.status_code == 200, rej.text
    assert rej.json()["approvalStatus"] == "rejected"
    assert rej.json()["rejectionReason"] == "Add clear photo showing serial number"

    owner_notifs = client.get(f"{API}/notifications", headers=owner).json()
    eq_rej_notif = next((n for n in owner_notifs if n["type"] == "equipment_rejected"), None)
    assert eq_rej_notif is not None
    assert "serial number" in eq_rej_notif["body"]

    fleet_after_rej = client.get(f"{API}/equipment/fleet", headers=owner).json()
    assert fleet_after_rej[0]["approval_status"] == "rejected"
    assert fleet_after_rej[0]["rejection_reason"] == "Add clear photo showing serial number"
    assert client.get(f"{API}/equipment/").json() == []

    # 3. Provider updates listing -> resets back to pending for admin re-review.
    edited = client.patch(
        f"{API}/equipment/{eq_id}",
        headers=owner,
        json={"description": "Heavy-duty SDS drill with serial tag photo"},
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["approval_status"] == "pending"
    assert edited.json()["rejection_reason"] is None

    # 4. Admin approves -> owner gets equipment_approved notification & item appears on customer side + can be booked.
    app_eq = client.post(f"{API}/admin/equipment/{eq_id}/approve", headers=admin)
    assert app_eq.status_code == 200, app_eq.text
    assert app_eq.json()["approvalStatus"] == "approved"

    owner_notifs_after = client.get(f"{API}/notifications", headers=owner).json()
    assert any(n["type"] == "equipment_approved" for n in owner_notifs_after)

    catalog = client.get(f"{API}/equipment/").json()
    assert [item["id"] for item in catalog] == [eq_id]
    assert client.get(f"{API}/equipment/{eq_id}", headers=customer).status_code == 200

    booked = client.post(
        f"{API}/reservations/",
        headers=customer,
        json={"equipment_id": eq_id, "start_date": start.isoformat(), "end_date": end.isoformat()},
    )
    assert booked.status_code == 201, booked.text


def test_approved_equipment_of_unapproved_provider_remains_hidden_until_provider_approved(client, session_factory):
    admin = _admin_headers(session_factory)
    pending_token, pending_provider_id = provider_setup(
        client, session_factory, [], email="unapproved-eq-owner@example.com", approved=False
    )
    customer_token = register(client, email="customer-check@example.com").json()["access_token"]
    owner, customer = bearer(pending_token), bearer(customer_token)

    eq = client.post(
        f"{API}/equipment/",
        headers=owner,
        json={"name": "Generator 5kVA", "category": "Generators", "price_per_day": 3500},
    ).json()
    with session_factory() as db:
        row = db.get(Equipment, eq["id"])
        row.approval_status = ApprovalStatus.APPROVED
        db.commit()

    # Even if equipment is marked approved, unapproved provider's listing must stay hidden & unbookable.
    assert client.get(f"{API}/equipment/").json() == []
    start = (datetime.now() + timedelta(days=2)).replace(microsecond=0)
    assert (
        client.post(
            f"{API}/reservations/",
            headers=customer,
            json={
                "equipment_id": eq["id"],
                "start_date": start.isoformat(),
                "end_date": (start + timedelta(days=1)).isoformat(),
            },
        ).status_code
        == 409
    )

    # Once admin approves the provider, the equipment becomes visible on the customer side.
    assert client.post(f"{API}/admin/providers/{pending_provider_id}/approve", headers=admin).status_code == 200
    assert [item["id"] for item in client.get(f"{API}/equipment/").json()] == [eq["id"]]
