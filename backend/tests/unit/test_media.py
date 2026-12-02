import base64

from app.core.config import settings
from app.models.provider import ApprovalStatus, Provider
from tests.m1.helpers import API, bearer, post_job, register, register_provider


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
