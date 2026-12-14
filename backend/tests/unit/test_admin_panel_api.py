from decimal import Decimal

from app.core.security import hash_password
from app.models.customer import Customer
from app.models.equipment import Equipment, EquipmentStatus
from app.models.provider import ApprovalStatus, Provider
from app.models.review import Review
from app.models.service_category import ServiceCategory
from app.models.service_request import RequestStatus, ServiceRequest, UrgencyLevel
from app.models.user import AccountStatus, User, UserRole


def _seed_admin_test_data(session):
    admin = User(
        full_name="Test Admin",
        email="admin@test.lk",
        password_hash=hash_password("AdminPass123!"),
        role=UserRole.ADMIN,
        account_status=AccountStatus.ACTIVE,
    )
    cust_user = User(
        full_name="Test Customer",
        email="cust@test.lk",
        password_hash=hash_password("CustPass123!"),
        role=UserRole.CUSTOMER,
        account_status=AccountStatus.ACTIVE,
    )
    prov_user = User(
        full_name="Kasun Perera",
        email="kasun@test.lk",
        password_hash=hash_password("ProvPass123!"),
        role=UserRole.PROVIDER,
        account_status=AccountStatus.ACTIVE,
    )
    session.add_all([admin, cust_user, prov_user])
    session.flush()

    session.add(Customer(customer_id=cust_user.user_id, address="Colombo 03"))
    session.add(
        Provider(
            provider_id=prov_user.user_id,
            business_name="Perera Electricals",
            trade="Electrician",
            city="Colombo",
            province="Western Province",
            nic="198923401928",
            nic_verified=True,
            approval_status=ApprovalStatus.PENDING,
        )
    )
    cat1 = ServiceCategory(category_name="Electrician", is_active=True)
    cat2 = ServiceCategory(category_name="Plumbing", is_active=True)
    session.add_all([cat1, cat2])
    session.flush()

    sr = ServiceRequest(
        customer_id=cust_user.user_id,
        category_id=cat1.category_id,
        selected_provider_id=prov_user.provider_id if False else prov_user.user_id,
        title="Fix DB Board",
        description="Tripping breaker in kitchen",
        urgency=UrgencyLevel.HIGH,
        address="Colombo 03",
        city="Colombo",
        district="Colombo",
        status=RequestStatus.COMPLETED,
    )
    session.add(sr)
    session.flush()

    eq = Equipment(
        owner_provider_id=prov_user.user_id,
        equipment_name="Rotary Drill",
        category="Power Tools",
        daily_rate=Decimal("1500.00"),
        location="Colombo 07",
        district="Colombo",
        status=EquipmentStatus.RETURN_PENDING,
        is_flagged=True,
        flag_reason="Late return check",
    )
    session.add(eq)

    rev = Review(
        request_id=sr.request_id,
        reviewer_id=cust_user.user_id,
        reviewee_id=prov_user.user_id,
        rating=2,
        comment="Disputed charge",
        is_flagged=True,
        flag_title="Billing Dispute",
        moderation_status="flagged",
    )
    session.add(rev)
    session.commit()
    return {
        "prov_id": prov_user.user_id,
        "cat2_id": cat2.category_id,
        "sr_id": sr.request_id,
        "eq_id": eq.equipment_id,
        "rev_id": rev.review_id,
    }


def test_admin_login_and_full_admin_workflow(client, session_factory):
    with session_factory() as session:
        ids = _seed_admin_test_data(session)

    # Non-admin rejected from /auth/admin/login
    bad_login = client.post(
        "/api/v1/auth/admin/login",
        json={"email": "cust@test.lk", "password": "CustPass123!"},
    )
    assert bad_login.status_code == 403

    # Admin login succeeds
    login_res = client.post(
        "/api/v1/auth/admin/login",
        json={"email": "admin@test.lk", "password": "AdminPass123!"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Dashboard
    dash = client.get("/api/v1/admin/dashboard", headers=headers)
    assert dash.status_code == 200
    dash_json = dash.json()
    assert dash_json["pendingApprovals"] == 1
    assert dash_json["flaggedReviews"] == 1
    assert dash_json["provinces"]["Western"] == 1

    # Providers list, approve, export
    provs = client.get("/api/v1/admin/providers?status=pending", headers=headers)
    assert provs.status_code == 200
    assert len(provs.json()) == 1

    approve_p = client.post(
        f"/api/v1/admin/providers/{ids['prov_id']}/approve",
        headers=headers,
    )
    assert approve_p.status_code == 200
    assert approve_p.json()["approvalStatus"] == "approved"

    export_p = client.get("/api/v1/admin/providers/export", headers=headers)
    assert export_p.status_code == 200
    assert "Kasun Perera" in export_p.text

    # Service requests moderation
    srs = client.get("/api/v1/admin/service-requests", headers=headers)
    assert srs.status_code == 200
    assert len(srs.json()) == 1

    reassign = client.patch(
        f"/api/v1/admin/service-requests/{ids['sr_id']}/category",
        json={"category_id": ids["cat2_id"]},
        headers=headers,
    )
    assert reassign.status_code == 200
    assert reassign.json()["category"] == "Plumbing"

    flag_sr = client.post(
        f"/api/v1/admin/service-requests/{ids['sr_id']}/flag",
        json={"reason": "Suspicious wording"},
        headers=headers,
    )
    assert flag_sr.status_code == 200
    assert flag_sr.json()["isFlagged"] is True

    # Equipment moderation
    eqs = client.get("/api/v1/admin/equipment?status=flagged", headers=headers)
    assert eqs.status_code == 200
    assert len(eqs.json()) == 1

    inspect_eq = client.post(
        f"/api/v1/admin/equipment/{ids['eq_id']}/inspect_return",
        headers=headers,
    )
    assert inspect_eq.status_code == 200
    assert inspect_eq.json()["status"] == "available"

    # Reviews & chat investigation
    revs = client.get("/api/v1/admin/reviews?filter=flagged", headers=headers)
    assert revs.status_code == 200
    assert len(revs.json()) == 1

    chat = client.get(f"/api/v1/admin/reviews/{ids['rev_id']}/chat", headers=headers)
    assert chat.status_code == 200
    assert chat.json()["requestId"] == ids["sr_id"]

    hide_rev = client.post(
        f"/api/v1/admin/reviews/{ids['rev_id']}/hide",
        json={"reason": "Abusive content"},
        headers=headers,
    )
    assert hide_rev.status_code == 200
    assert hide_rev.json()["moderationStatus"] == "hidden"

    # Audit logs + CSV export
    logs = client.get("/api/v1/admin/logs", headers=headers)
    assert logs.status_code == 200
    assert len(logs.json()) >= 4

    export_logs = client.get("/api/v1/admin/logs/export", headers=headers)
    assert export_logs.status_code == 200
    assert "Log ID" in export_logs.text
