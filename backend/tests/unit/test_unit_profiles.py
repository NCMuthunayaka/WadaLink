from app.models.equipment import Equipment, EquipmentStatus
from app.models.provider import ApprovalStatus
from app.models.quotation import Quotation, QuotationStatus
from app.models.service_category import ServiceCategory
from app.models.user import AccountStatus, User, UserRole
from app.core.security import hash_password
from tests.m1.helpers import API, PASSWORD, add_quotation, bearer, post_job, provider_setup, register


def _seed_category(session_factory, name="Plumbing"):
    with session_factory() as db:
        cat = ServiceCategory(category_name=name, is_active=True)
        db.add(cat)
        db.commit()
        return cat.category_id


def test_customer_profile_get_and_partial_patch(client):
    reg = register(client, "cust@example.com", "customer").json()
    headers = bearer(reg["access_token"])

    me = client.get(f"{API}/users/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "cust@example.com"
    assert me.json()["role"] == "customer"

    updated = client.patch(
        f"{API}/users/me",
        json={
            "full_name": "Updated Customer",
            "phone": "+94771234567",
            "address": "12 Galle Road, Colombo",
            "latitude": 6.9271,
            "longitude": 79.8612,
        },
        headers=headers,
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["name"] == "Updated Customer"
    assert body["phone"] == "+94771234567"
    assert body["address"] == "12 Galle Road, Colombo"
    assert body["latitude"] is not None

    # Partial update only changes specified field
    partial = client.patch(f"{API}/users/me", json={"full_name": "Name Only"}, headers=headers)
    assert partial.status_code == 200
    assert partial.json()["name"] == "Name Only"
    assert partial.json()["address"] == "12 Galle Road, Colombo"


def test_provider_profile_update_and_public_visibility(client, session_factory):
    cat_id = _seed_category(session_factory, "Electrical")
    cust_token = register(client, "viewer@example.com", "customer").json()["access_token"]
    prov_token, prov_id = provider_setup(client, session_factory, [cat_id], email="pro@example.com", approved=False)

    # Customer cannot hit provider profile endpoint
    forbidden = client.patch(
        f"{API}/users/me/provider",
        json={"business_name": "No"},
        headers=bearer(cust_token),
    )
    assert forbidden.status_code == 403

    # Unapproved provider is hidden from public profile
    hidden = client.get(f"{API}/users/providers/{prov_id}", headers=bearer(cust_token))
    assert hidden.status_code == 404

    # Provider updates business details
    patch = client.patch(
        f"{API}/users/me/provider",
        json={
            "business_name": "Spark Works",
            "bio": "Licensed residential electrician",
            "experience_years": 8,
            "hourly_rate": 2500,
            "service_radius_km": 20,
        },
        headers=bearer(prov_token),
    )
    assert patch.status_code == 200
    assert patch.json()["businessName"] == "Spark Works"
    assert patch.json()["experienceYears"] == 8

    # Approve provider -> now visible publicly without private contact info
    from tests.m1.helpers import set_provider
    set_provider(session_factory, prov_id, approval_status=ApprovalStatus.APPROVED)

    public = client.get(f"{API}/users/providers/{prov_id}", headers=bearer(cust_token))
    assert public.status_code == 200
    pub = public.json()
    assert pub["businessName"] == "Spark Works"
    assert "email" not in pub
    assert "phone" not in pub
    assert [c["name"] for c in pub["categories"]] == ["Electrical"]


def test_change_password_validation_and_login_with_new_password(client):
    reg = register(client, "pw@example.com", "customer").json()
    headers = bearer(reg["access_token"])

    wrong = client.post(
        f"{API}/users/me/password",
        json={"current_password": "WrongPassword1!", "new_password": "NewStr0ngPass!"},
        headers=headers,
    )
    assert wrong.status_code == 400

    same = client.post(
        f"{API}/users/me/password",
        json={"current_password": PASSWORD, "new_password": PASSWORD},
        headers=headers,
    )
    assert same.status_code == 400

    ok = client.post(
        f"{API}/users/me/password",
        json={"current_password": PASSWORD, "new_password": "NewStr0ngPass!"},
        headers=headers,
    )
    assert ok.status_code == 204

    old_login = client.post(f"{API}/auth/login", json={"email": "pw@example.com", "password": PASSWORD})
    assert old_login.status_code == 401
    new_login = client.post(f"{API}/auth/login", json={"email": "pw@example.com", "password": "NewStr0ngPass!"})
    assert new_login.status_code == 200


def test_delete_account_blockers_anonymization_and_provider_cleanup(client, session_factory):
    cat_id = _seed_category(session_factory, "Carpentry")
    cust_reg = register(client, "delcust@example.com", "customer").json()
    cust_headers = bearer(cust_reg["access_token"])

    # Wrong password rejected
    bad_pw = client.request("DELETE", f"{API}/users/me", json={"password": "WrongPassword1!"}, headers=cust_headers)
    assert bad_pw.status_code == 400

    # Active request blocks deletion
    job = post_job(client, cust_reg["access_token"], category_id=cat_id)
    blocked = client.request("DELETE", f"{API}/users/me", json={"password": PASSWORD}, headers=cust_headers)
    assert blocked.status_code == 409
    assert "active service requests" in blocked.json()["detail"]

    # Provider submits quotation and owns equipment, then deletes own account
    prov_token, prov_id = provider_setup(client, session_factory, [cat_id], email="delprov@example.com", approved=True)
    add_quotation(session_factory, job["id"], prov_id, status=QuotationStatus.SUBMITTED, price=3000)
    with session_factory() as db:
        db.add(
            Equipment(
                owner_provider_id=prov_id,
                equipment_name="Drill",
                daily_rate=500,
                status=EquipmentStatus.AVAILABLE,
            )
        )
        db.commit()

    del_prov = client.request("DELETE", f"{API}/users/me", json={"password": PASSWORD}, headers=bearer(prov_token))
    assert del_prov.status_code == 204

    # Provider token now rejected and side-effects applied
    assert client.get(f"{API}/users/me", headers=bearer(prov_token)).status_code == 403
    with session_factory() as db:
        user = db.get(User, prov_id)
        assert user.full_name == "Deleted user"
        assert user.email == f"deleted-{prov_id}@deleted.example.com"
        assert user.account_status == AccountStatus.SUSPENDED
        quote = db.query(Quotation).filter_by(provider_id=prov_id).one()
        assert quote.status == QuotationStatus.WITHDRAWN
        equip = db.query(Equipment).filter_by(owner_provider_id=prov_id).one()
        assert equip.status == EquipmentStatus.UNAVAILABLE

    # Admin account cannot self-delete
    with session_factory() as db:
        admin = User(
            full_name="Sys Admin",
            email="sysadmin@example.com",
            password_hash=hash_password(PASSWORD),
            role=UserRole.ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        db.add(admin)
        db.commit()
    admin_token = client.post(
        f"{API}/auth/login",
        json={"email": "sysadmin@example.com", "password": PASSWORD},
    ).json()["access_token"]
    admin_del = client.request("DELETE", f"{API}/users/me", json={"password": PASSWORD}, headers=bearer(admin_token))
    assert admin_del.status_code == 403
