import base64

from datetime import datetime, timedelta

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.models.provider import ApprovalStatus, Provider
from app.models.user import AccountStatus, User, UserRole
from tests.m1.helpers import API, bearer, post_job, provider_setup, register, register_provider


_PIXEL_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2cAAAAASUVORK5CYII="
)


def test_request_images_are_limited_to_job_participants(client, monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "MEDIA_ROOT", str(tmp_path))
    customer = register(client, "media-owner@example.com").json()
    stranger = register(client, "media-stranger@example.com").json()
    request = post_job(client, customer["access_token"])

    upload = client.post(
        f"{API}/media/upload",
        data={"entity_type": "service_request", "entity_id": request["id"]},
        files={"file": ("request.png", _PIXEL_PNG, "image/png")},
        headers=bearer(customer["access_token"]),
    )
    assert upload.status_code == 201
    asset = upload.json()
    assert asset["sizeBytes"] == len(_PIXEL_PNG)
    assert asset["url"].startswith("/api/v1/media/private/")

    listing = client.get(
        f"{API}/media/requests/{request['id']}",
        headers=bearer(customer["access_token"]),
    )
    assert listing.status_code == 200
    assert [item["id"] for item in listing.json()] == [asset["id"]]

    private_path = asset["url"]
    assert client.get(private_path, headers=bearer(stranger["access_token"])).status_code == 404
    response = client.get(private_path, headers=bearer(customer["access_token"]))
    assert response.status_code == 200
    assert response.content == _PIXEL_PNG


def test_provider_gallery_images_are_public_and_owner_can_upload(
    client, session_factory, monkeypatch, tmp_path
):
    monkeypatch.setattr(settings, "MEDIA_ROOT", str(tmp_path))
    provider = register_provider(client, session_factory, "media-provider@example.com")
    provider_id = provider["user"]["user_id"]
    with session_factory() as db:
        db.get(Provider, provider_id).approval_status = ApprovalStatus.APPROVED
        db.commit()
    upload = client.post(
        f"{API}/media/upload",
        data={"entity_type": "provider", "entity_id": provider_id},
        files={"file": ("profile.png", _PIXEL_PNG, "image/png")},
        headers=bearer(provider["access_token"]),
    )
    assert upload.status_code == 201
    assert upload.json()["url"].startswith("/api/v1/media/public/")

    gallery = client.get(f"{API}/media/providers/{provider_id}")
    assert gallery.status_code == 200
    assert len(gallery.json()) == 1
    public_path = gallery.json()[0]["url"]
    image = client.get(public_path)
    assert image.status_code == 200
    assert image.content == _PIXEL_PNG


def test_image_upload_rejects_unsupported_media_type(client, monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "MEDIA_ROOT", str(tmp_path))
    customer = register(client, "media-invalid@example.com").json()
    request = post_job(client, customer["access_token"])
    response = client.post(
        f"{API}/media/upload",
        data={"entity_type": "service_request", "entity_id": request["id"]},
        files={"file": ("not-an-image.txt", b"plain text", "text/plain")},
        headers=bearer(customer["access_token"]),
    )
    assert response.status_code == 415


def test_equipment_photo_visibility_for_owner_admin_and_after_approval(
    client, session_factory, monkeypatch, tmp_path
):
    monkeypatch.setattr(settings, "MEDIA_ROOT", str(tmp_path))
    with session_factory() as db:
        admin = User(
            full_name="Media Admin",
            email="media-admin@example.com",
            password_hash=hash_password("Admin@1234"),
            role=UserRole.ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        db.add(admin)
        db.commit()
        admin_headers = bearer(create_access_token(subject=str(admin.user_id), extra_claims={"role": "admin"}))

    owner_token, _ = provider_setup(client, session_factory, [], email="eq-media-owner@example.com", approved=True)
    customer_token = register(client, "eq-media-customer@example.com").json()["access_token"]
    owner_headers, customer_headers = bearer(owner_token), bearer(customer_token)

    created = client.post(
        f"{API}/equipment/",
        headers=owner_headers,
        json={"name": "Bosch Grinder", "category": "Tools", "price_per_day": 950},
    )
    assert created.status_code == 201, created.text
    equipment_id = created.json()["id"]

    # Simulate common mobile image/jpg content type on PNG bytes; backend normalizes via magic bytes.
    upload = client.post(
        f"{API}/media/upload",
        data={"entity_type": "equipment", "entity_id": equipment_id},
        files={"file": ("grinder.png", _PIXEL_PNG, "image/jpg")},
        headers=owner_headers,
    )
    assert upload.status_code == 201, upload.text
    media_url = upload.json()["url"]
    assert media_url.startswith("/api/v1/media/public/")

    patched = client.patch(f"{API}/equipment/{equipment_id}", headers=owner_headers, json={"image_url": media_url})
    assert patched.status_code == 200
    assert patched.json()["image_url"] == media_url

    # While equipment is pending approval: owner and admin can see the photo, public/customers get 404.
    assert client.get(media_url).status_code == 404
    assert client.get(media_url, headers=customer_headers).status_code == 404
    assert client.get(media_url, headers=owner_headers).content == _PIXEL_PNG
    assert client.get(media_url, headers=admin_headers).content == _PIXEL_PNG
    assert len(client.get(f"{API}/media/equipment/{equipment_id}", headers=owner_headers).json()) == 1
    assert len(client.get(f"{API}/media/equipment/{equipment_id}", headers=admin_headers).json()) == 1

    # Once approved: customers see image_url in catalog, reservation response, and public media endpoint.
    assert client.post(f"{API}/admin/equipment/{equipment_id}/approve", headers=admin_headers).status_code == 200
    public_img = client.get(media_url)
    assert public_img.status_code == 200
    assert public_img.content == _PIXEL_PNG
    assert client.get(f"{API}/equipment/").json()[0]["image_url"] == media_url

    start = (datetime.now() + timedelta(days=2)).replace(microsecond=0)
    booking = client.post(
        f"{API}/reservations/",
        headers=customer_headers,
        json={"equipment_id": equipment_id, "start_date": start.isoformat(), "end_date": (start + timedelta(days=1)).isoformat()},
    )
    assert booking.status_code == 201, booking.text
    assert booking.json()["equipment_image_url"] == media_url
