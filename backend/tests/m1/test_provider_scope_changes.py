from app.core.security import create_access_token, hash_password
from app.models.provider import Provider
from app.models.service_category import ServiceCategory
from app.models.user import AccountStatus, User, UserRole

API = "/api/v1"
PASSWORD = "Str0ngPass!"


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def register_provider(client, initial_category_id):
    response = client.post(
        f"{API}/auth/register",
        json={
            "full_name": "Provider Person",
            "email": "provider@example.com",
            "password": PASSWORD,
            "role": "provider",
            "service_category_ids": [initial_category_id],
        },
    )
    assert response.status_code == 201
    return response.json()["access_token"], response.json()["user"]["user_id"]


def create_admin(session_factory):
    with session_factory() as db:
        admin = User(
            full_name="Admin Person",
            email="admin@example.com",
            password_hash=hash_password(PASSWORD),
            role=UserRole.ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        db.add(admin)
        db.commit()
        return create_access_token(subject=admin.user_id, extra_claims={"role": "admin"})


def test_scope_change_keeps_current_categories_until_admin_approval(
    client,
    session_factory,
    make_category,
):
    current_category = make_category("Plumbing")
    requested_category = make_category("Electrical")
    provider_token, provider_id = register_provider(client, current_category)
    admin_token = create_admin(session_factory)

    requested = client.post(
        f"{API}/users/me/provider/scope-changes",
        headers=bearer(provider_token),
        json={"categoryIds": [requested_category]},
    )
    assert requested.status_code == 201
    assert requested.json()["status"] == "pending"

    active = client.get(
        f"{API}/users/me/provider/categories",
        headers=bearer(provider_token),
    )
    assert [int(category["id"]) for category in active.json()] == [current_category]
    duplicate = client.post(
        f"{API}/users/me/provider/scope-changes",
        headers=bearer(provider_token),
        json={"categoryIds": [current_category]},
    )
    assert duplicate.status_code == 409

    pending = client.get(
        f"{API}/admin/provider-scope-changes",
        headers=bearer(admin_token),
    )
    assert pending.status_code == 200
    assert pending.json()[0]["providerId"] == provider_id

    decision = client.post(
        f"{API}/admin/provider-scope-changes/{requested.json()['id']}/approve",
        headers=bearer(admin_token),
        json={"note": "Scope verified"},
    )
    assert decision.status_code == 200
    assert decision.json()["status"] == "approved"
    updated = client.get(
        f"{API}/users/me/provider/categories",
        headers=bearer(provider_token),
    )
    assert [int(category["id"]) for category in updated.json()] == [requested_category]

    history = client.get(
        f"{API}/users/me/provider/scope-changes",
        headers=bearer(provider_token),
    )
    assert history.json()[0]["reviewNote"] == "Scope verified"


def test_scope_change_rejects_inactive_categories(client, session_factory, make_category):
    category_id = make_category("Inactive service")
    with session_factory() as db:
        category = db.get(ServiceCategory, category_id)
        category.is_active = False
        db.commit()

    provider_token, _ = register_provider(client, make_category("Current service"))
    response = client.post(
        f"{API}/users/me/provider/scope-changes",
        headers=bearer(provider_token),
        json={"categoryIds": [category_id]},
    )
    assert response.status_code == 400


def test_non_admin_cannot_review_provider_scope(client, make_category):
    category_id = make_category("Plumbing")
    provider_token, _ = register_provider(client, category_id)
    other_category = make_category("Electrical")
    change = client.post(
        f"{API}/users/me/provider/scope-changes",
        headers=bearer(provider_token),
        json={"categoryIds": [other_category]},
    ).json()
    response = client.post(
        f"{API}/admin/provider-scope-changes/{change['id']}/approve",
        headers=bearer(provider_token),
    )
    assert response.status_code == 403
