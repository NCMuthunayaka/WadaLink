from datetime import datetime, timedelta, timezone
import hashlib
import json

from cryptography.hazmat.primitives.asymmetric import rsa
import httpx
import jwt
import pytest

from app.core.security import verify_password
from app.integrations import google_auth
from app.models.password_reset import PasswordResetToken
from app.models.service_category import ServiceCategory
from app.models.user import AccountStatus, User, UserRole
from tests.m1.helpers import API, register


def test_verify_google_id_token_validates_rsa_signature_audience_and_email(monkeypatch):
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()
    monkeypatch.setenv("GOOGLE_WEB_CLIENT_ID", "test-client-id.apps.googleusercontent.com")
    monkeypatch.setattr(
        google_auth._jwk_client,
        "get_signing_key_from_jwt",
        lambda _token: type("Key", (), {"key": public_key})(),
    )

    now = datetime.now(timezone.utc)
    valid_token = jwt.encode(
        {
            "iss": "https://accounts.google.com",
            "aud": "test-client-id.apps.googleusercontent.com",
            "sub": "google-sub-123",
            "email": "Google.User@example.com",
            "email_verified": True,
            "name": "Google User",
            "iat": now,
            "exp": now + timedelta(minutes=10),
        },
        private_key,
        algorithm="RS256",
    )
    claims = google_auth.verify_google_id_token(valid_token)
    assert claims == {
        "sub": "google-sub-123",
        "email": "google.user@example.com",
        "name": "Google User",
    }

    unverified_token = jwt.encode(
        {
            "iss": "https://accounts.google.com",
            "aud": "test-client-id.apps.googleusercontent.com",
            "sub": "google-sub-123",
            "email": "user@example.com",
            "email_verified": False,
            "iat": now,
            "exp": now + timedelta(minutes=10),
        },
        private_key,
        algorithm="RS256",
    )
    with pytest.raises(google_auth.InvalidGoogleToken, match="not verified"):
        google_auth.verify_google_id_token(unverified_token)


def test_google_login_signup_linking_and_role_guards(client, session_factory, monkeypatch):
    monkeypatch.delenv("GOOGLE_CLIENT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_WEB_CLIENT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_ANDROID_CLIENT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_IOS_CLIENT_ID", raising=False)
    res_unconfigured = client.post(
        f"{API}/auth/google",
        json={"id_token": "x" * 30, "role": "customer"},
    )
    assert res_unconfigured.status_code == 503

    monkeypatch.setattr(
        "app.services.auth_service.verify_google_id_token",
        lambda _token: {"sub": "sub-cust-1", "email": "gcustomer@example.com", "name": "Google Customer"},
    )
    created = client.post(
        f"{API}/auth/google",
        json={"id_token": "x" * 30, "role": "customer"},
    )
    assert created.status_code == 200, created.text
    assert created.json()["user"]["role"] == "customer"
    assert created.json()["access_token"]

    # Existing email links google_sub on first Google sign-in, and rejects a different google_sub.
    existing = register(client, "linked@example.com").json()
    monkeypatch.setattr(
        "app.services.auth_service.verify_google_id_token",
        lambda _token: {"sub": "sub-linked-1", "email": "linked@example.com", "name": "Linked User"},
    )
    linked = client.post(f"{API}/auth/google", json={"id_token": "x" * 30, "role": "customer"})
    assert linked.status_code == 200
    assert linked.json()["user"]["user_id"] == existing["user"]["user_id"]

    monkeypatch.setattr(
        "app.services.auth_service.verify_google_id_token",
        lambda _token: {"sub": "sub-other-999", "email": "linked@example.com", "name": "Impostor"},
    )
    mismatch = client.post(f"{API}/auth/google", json={"id_token": "x" * 30, "role": "customer"})
    assert mismatch.status_code == 409

    # New provider requires service categories; succeeds when provided.
    with session_factory() as db:
        cat = ServiceCategory(category_name="Plumbing", is_active=True)
        db.add(cat)
        db.add(
            User(
                full_name="Admin",
                email="admin-google-guard@example.com",
                password_hash="not-used",
                role=UserRole.ADMIN,
                account_status=AccountStatus.ACTIVE,
            )
        )
        db.commit()
        category_id = cat.category_id

    monkeypatch.setattr(
        "app.services.auth_service.verify_google_id_token",
        lambda _token: {"sub": "sub-prov-1", "email": "gprovider@example.com", "name": "Google Provider"},
    )
    missing_cat = client.post(f"{API}/auth/google", json={"id_token": "x" * 30, "role": "provider"})
    assert missing_cat.status_code == 422

    provider = client.post(
        f"{API}/auth/google",
        json={"id_token": "x" * 30, "role": "provider", "service_category_ids": [category_id]},
    )
    assert provider.status_code == 200, provider.text
    assert provider.json()["user"]["role"] == "provider"

    # Admin accounts cannot log in via Google OAuth.
    monkeypatch.setattr(
        "app.services.auth_service.verify_google_id_token",
        lambda _token: {"sub": "sub-admin", "email": "admin-google-guard@example.com", "name": "Admin"},
    )
    admin_attempt = client.post(f"{API}/auth/google", json={"id_token": "x" * 30, "role": "customer"})
    assert admin_attempt.status_code == 403


def test_forgot_and_reset_password_via_resend(client, session_factory, monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.delenv("EMAIL_FROM", raising=False)
    assert client.post(f"{API}/auth/forgot-password", json={"email": "nobody@example.com"}).status_code == 503

    monkeypatch.setenv("RESEND_API_KEY", "re_test_key")
    monkeypatch.setenv("EMAIL_FROM", "WedaLink <noreply@example.com>")

    sent_emails = []

    def fake_post(url, **kwargs):
        sent_emails.append({"url": url, "json": kwargs["json"]})
        return httpx.Response(200, request=httpx.Request("POST", url), json={"id": "email_123"})

    monkeypatch.setattr("app.integrations.email.httpx.post", fake_post)

    # Unknown email returns generic 200 without sending email.
    unknown = client.post(f"{API}/auth/forgot-password", json={"email": "unknown@example.com"})
    assert unknown.status_code == 200
    assert sent_emails == []

    # Registered active user gets a 6-digit code via Resend.
    user_payload = register(client, "resetme@example.com").json()
    forgot = client.post(f"{API}/auth/forgot-password", json={"email": "resetme@example.com"})
    assert forgot.status_code == 200
    assert len(sent_emails) == 1
    assert sent_emails[0]["url"] == "https://api.resend.com/emails"
    assert sent_emails[0]["json"]["to"] == ["resetme@example.com"]

    # Extract 6-digit code from the sent email text and verify DB only stores its SHA-256 hash.
    import re
    match = re.search(r"\b(\d{6})\b", sent_emails[0]["json"]["text"])
    assert match is not None
    code = match.group(1)

    with session_factory() as db:
        row = db.query(PasswordResetToken).filter_by(user_id=user_payload["user"]["user_id"]).one()
        assert row.code_hash != code
        assert row.code_hash == hashlib.sha256(code.encode()).hexdigest()

    # Wrong code is rejected and cannot succeed; 5 wrong attempts lock out the token.
    bad_code = "000000" if code != "000000" else "999999"
    for _ in range(5):
        assert client.post(
            f"{API}/auth/reset-password",
            json={"email": "resetme@example.com", "code": bad_code, "new_password": "NewPassword1!"},
        ).status_code == 400
    assert client.post(
        f"{API}/auth/reset-password",
        json={"email": "resetme@example.com", "code": code, "new_password": "NewPassword1!"},
    ).status_code == 400

    # Request a fresh code, reset password, verify single-use, and log in with new password.
    assert client.post(f"{API}/auth/forgot-password", json={"email": "resetme@example.com"}).status_code == 200
    fresh_code = re.search(r"\b(\d{6})\b", sent_emails[-1]["json"]["text"]).group(1)
    reset = client.post(
        f"{API}/auth/reset-password",
        json={"email": "resetme@example.com", "code": fresh_code, "new_password": "UpdatedPass9!"},
    )
    assert reset.status_code == 200

    # Token cannot be reused.
    assert client.post(
        f"{API}/auth/reset-password",
        json={"email": "resetme@example.com", "code": fresh_code, "new_password": "AnotherPass9!"},
    ).status_code == 400

    # Old password fails; new password succeeds.
    assert client.post(f"{API}/auth/login", json={"email": "resetme@example.com", "password": "Password1!"}).status_code == 401
    assert client.post(f"{API}/auth/login", json={"email": "resetme@example.com", "password": "UpdatedPass9!"}).status_code == 200

    with session_factory() as db:
        user = db.get(User, user_payload["user"]["user_id"])
        assert verify_password("UpdatedPass9!", user.password_hash)
