from datetime import timedelta

import jwt
import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from app.core.dependencies import get_current_user, require_role
from app.core.rate_limit import WindowLimiter
from app.core.security import (
    JWT_ALGORITHM,
    JWT_SECRET_KEY,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.models.user import AccountStatus, User, UserRole


class FakeClock:
    def __init__(self, start: float = 100.0):
        self.now = start

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


# ---------- security.py ----------

def test_password_hash_is_salted_and_verifies():
    h1 = hash_password("Str0ngPass!")
    h2 = hash_password("Str0ngPass!")
    assert h1 != h2
    assert h1 != "Str0ngPass!"
    assert verify_password("Str0ngPass!", h1) is True
    assert verify_password("WrongPass!", h1) is False


def test_access_token_roundtrip_and_extra_claims():
    token = create_access_token(
        subject=42,
        expires_delta=timedelta(minutes=5),
        extra_claims={"role": "provider"},
    )
    payload = decode_access_token(token)
    assert payload["sub"] == "42"
    assert payload["role"] == "provider"
    assert "iat" in payload and "exp" in payload


@pytest.mark.parametrize("reserved", ["sub", "iat", "exp"])
def test_access_token_rejects_reserved_claim_override(reserved):
    with pytest.raises(ValueError, match="extra_claims cannot override"):
        create_access_token(subject=1, extra_claims={reserved: "override"})


def test_decode_access_token_rejects_expired_and_tampered_tokens():
    expired = create_access_token(subject=7, expires_delta=timedelta(seconds=-5))
    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(expired)

    wrong_secret = jwt.encode(
        {"sub": "7", "exp": 9999999999},
        "a-completely-different-secret-key-32-bytes",
        algorithm=JWT_ALGORITHM,
    )
    with pytest.raises(jwt.InvalidSignatureError):
        decode_access_token(wrong_secret)

    missing_sub = jwt.encode({"exp": 9999999999}, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    with pytest.raises(jwt.MissingRequiredClaimError):
        decode_access_token(missing_sub)


# ---------- rate_limit.py ----------

def test_window_limiter_enforces_limit_and_resets_after_window():
    clock = FakeClock()
    wl = WindowLimiter(clock=clock, capacity=5)

    assert wl.allow("k1", limit=2, seconds=30) == (True, 0)
    assert wl.allow("k1", limit=2, seconds=30) == (True, 0)
    allowed, retry = wl.allow("k1", limit=2, seconds=30)
    assert allowed is False
    assert 1 <= retry <= 31

    clock.advance(31)
    assert wl.allow("k1", limit=2, seconds=30) == (True, 0)


def test_window_limiter_enforces_capacity_and_clear():
    clock = FakeClock()
    wl = WindowLimiter(clock=clock, capacity=2)

    assert wl.allow("a", limit=5, seconds=60)[0] is True
    assert wl.allow("b", limit=5, seconds=60)[0] is True
    assert wl.allow("c", limit=5, seconds=60) == (False, 60)

    wl.clear()
    assert wl.allow("c", limit=5, seconds=60) == (True, 0)


def test_security_headers_and_health_endpoint(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "database": "connected"}
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("Referrer-Policy") == "no-referrer"
    assert "Cache-Control" not in res.headers

    authed = client.get("/health", headers={"Authorization": "Bearer dummy"})
    assert authed.headers.get("Cache-Control") == "no-store"


# ---------- dependencies.py ----------

def test_require_role_validates_allowed_roles():
    with pytest.raises(ValueError):
        require_role()
    with pytest.raises(ValueError):
        require_role("superadmin")

    checker = require_role("admin")
    admin_user = User(
        user_id=1,
        full_name="Admin",
        email="admin@test.local",
        password_hash="x",
        role=UserRole.ADMIN,
        account_status=AccountStatus.ACTIVE,
    )
    customer_user = User(
        user_id=2,
        full_name="Customer",
        email="cust@test.local",
        password_hash="x",
        role=UserRole.CUSTOMER,
        account_status=AccountStatus.ACTIVE,
    )
    assert checker(current_user=admin_user) is admin_user
    with pytest.raises(HTTPException) as exc:
        checker(current_user=customer_user)
    assert exc.value.status_code == 403


def test_get_current_user_rejects_bad_credentials_and_inactive_accounts(session_factory):
    with session_factory() as db:
        user = User(
            full_name="Suspended User",
            email="susp@test.local",
            password_hash="hash",
            role=UserRole.CUSTOMER,
            account_status=AccountStatus.SUSPENDED,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        with pytest.raises(HTTPException) as missing:
            get_current_user(credentials=None, db=db)
        assert missing.value.status_code == 401

        with pytest.raises(HTTPException) as wrong_scheme:
            get_current_user(
                credentials=HTTPAuthorizationCredentials(scheme="Basic", credentials="abc"),
                db=db,
            )
        assert wrong_scheme.value.status_code == 401

        token = create_access_token(subject=user.user_id)
        with pytest.raises(HTTPException) as suspended:
            get_current_user(
                credentials=HTTPAuthorizationCredentials(scheme="Bearer", credentials=token),
                db=db,
            )
        assert suspended.value.status_code == 403
