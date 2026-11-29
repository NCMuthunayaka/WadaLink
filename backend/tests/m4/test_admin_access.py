from app.models.provider import ApprovalStatus, Provider
from app.models.user import AccountStatus, User, UserRole
from app.scripts.bootstrap_admin import create_admin


API = "/api/v1"
ADMIN_EMAIL = "administrator@example.com"
ADMIN_PASSWORD = "another-long-password"


def create_admin_account(session_factory):
    with session_factory() as db:
        create_admin(db, "Administrator", ADMIN_EMAIL, ADMIN_PASSWORD)


def test_admin_login_and_provider_approval_flow(client, session_factory):
    create_admin_account(session_factory)
    with session_factory() as db:
        provider_user = User(
            full_name="Pending Provider",
            email="provider@example.com",
            password_hash="unused",
            role=UserRole.PROVIDER,
            account_status=AccountStatus.ACTIVE,
        )
        db.add(provider_user)
        db.commit()
        provider_id = provider_user.user_id
        db.add(Provider(provider_id=provider_id, approval_status=ApprovalStatus.PENDING))
        db.commit()

    login = client.post(
        f"{API}/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
    )
    assert login.status_code == 200
    assert login.json()["user"]["role"] == "admin"
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    pending = client.get(f"{API}/admin/providers/pending", headers=headers)
    assert pending.status_code == 200
    assert pending.json()[0]["providerId"] == provider_id

    decision = client.post(f"{API}/admin/providers/{provider_id}/approve", headers=headers)
    assert decision.status_code == 200
    assert decision.json()["approvalStatus"] == "approved"


def test_admin_endpoints_reject_missing_and_non_admin_tokens(client):
    assert client.get(f"{API}/admin/dashboard").status_code == 401

    registered = client.post(
        f"{API}/auth/register",
        json={
            "full_name": "Customer User",
            "email": "customer@example.com",
            "password": "customer-password",
            "role": "customer",
        },
    )
    assert registered.status_code == 201
    headers = {"Authorization": f"Bearer {registered.json()['access_token']}"}
    assert client.get(f"{API}/admin/dashboard", headers=headers).status_code == 403
