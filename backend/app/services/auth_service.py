
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets

import httpx
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from fastapi import HTTPException, status

from app.models.user import AccountStatus, User, UserRole
from app.models.customer import Customer
from app.models.password_reset import PasswordResetToken
from app.models.provider import Provider
from app.models.service_category import ServiceCategory
from app.integrations.email import is_resend_configured, send_password_reset_email
from app.integrations.google_auth import (
    GoogleAuthNotConfigured,
    InvalidGoogleToken,
    verify_google_id_token,
)

from app.schemas.auth_schema import (
    RegisterRequest,
    LoginRequest,
    GoogleLoginRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    MessageResponse,
    AuthResponse,
    UserResponse,
)

from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
)
# Verified against when the email is unknown, so every login attempt costs
# one password check and response time does not reveal registered emails.
_DUMMY_PASSWORD_HASH = hash_password("not-a-real-password")
PASSWORD_RESET_EXPIRY_MINUTES = 15
PASSWORD_RESET_MAX_ATTEMPTS = 5


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _hash_reset_code(code: str) -> str:
    return hashlib.sha256(code.encode("utf-8")).hexdigest()


def _issue_auth_response(user: User) -> AuthResponse:
    access_token = create_access_token(
        subject=user.user_id,
        extra_claims={"role": user.role.value if isinstance(user.role, UserRole) else user.role},
    )
    return AuthResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


def _resolve_provider_categories(db: Session, category_ids: list[int] | None) -> list[ServiceCategory]:
    requested_ids = set(category_ids or [])
    if not requested_ids:
        raise HTTPException(
            status_code=422,
            detail="Select at least one service category to register as a provider",
        )
    provider_categories = (
        db.query(ServiceCategory)
        .filter(
            ServiceCategory.category_id.in_(requested_ids),
            ServiceCategory.is_active.is_(True),
        )
        .all()
    )
    if requested_ids != {category.category_id for category in provider_categories}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more selected service categories are invalid or inactive",
        )
    return provider_categories


def _create_account_and_profile(
    db: Session,
    *,
    full_name: str,
    email: str,
    password_hash: str,
    phone: str | None,
    role: str,
    google_sub: str | None = None,
    provider_categories: list[ServiceCategory] | None = None,
) -> User:
    new_user = User(
        full_name=full_name,
        email=email,
        google_sub=google_sub,
        password_hash=password_hash,
        phone=phone,
        role=role,
        account_status="active",
    )
    try:
        db.add(new_user)
        db.flush()
        if role == "customer":
            db.add(Customer(customer_id=new_user.user_id))
        elif role == "provider":
            from app.models.notification import DeliveryStatus, Notification, NotificationChannel

            db.add(
                Provider(
                    provider_id=new_user.user_id,
                    approval_status="pending",
                    service_categories=provider_categories or [],
                )
            )
            db.add(
                Notification(
                    user_id=new_user.user_id,
                    event_type="provider_pending_approval",
                    title="Provider application received",
                    message="Your account is pending admin approval. You will be notified once verified.",
                    channel=NotificationChannel.IN_APP,
                    delivery_status=DeliveryStatus.PENDING,
                )
            )
        db.commit()
        db.refresh(new_user)
        return new_user
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to register this account. The email may already be registered.",
        ) from None
    except Exception:
        db.rollback()
        raise


def register_user(
    db: Session,
    user_data: RegisterRequest,
) -> AuthResponse:
    """
    Register a customer or provider.

    Creates the user and corresponding profile in one transaction.
    """

    normalized_email = str(user_data.email).strip().lower()

    # Check whether the email is already registered.
    existing_user = (
        db.query(User)
        .filter(User.email == normalized_email)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    provider_categories = (
        _resolve_provider_categories(db, user_data.service_category_ids)
        if user_data.role == "provider"
        else []
    )
    new_user = _create_account_and_profile(
        db,
        full_name=user_data.full_name,
        email=normalized_email,
        password_hash=hash_password(user_data.password),
        phone=user_data.phone,
        role=user_data.role,
        provider_categories=provider_categories,
    )
    return _issue_auth_response(new_user)


def authenticate_user(
    db: Session,
    login_data: LoginRequest,
) -> AuthResponse:
    """
    Authenticate a user and return a JWT access token.
    """

    normalized_email = str(login_data.email).strip().lower()

    user = (
        db.query(User)
        .filter(User.email == normalized_email)
        .first()
    )

    # Use a generic message to avoid revealing whether
    # an email address is registered.
    password_matches = verify_password(
        login_data.password,
        user.password_hash if user is not None else _DUMMY_PASSWORD_HASH,
    )

    if user is None or not password_matches:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user.account_status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not active",
        )

    access_token = create_access_token(
        subject=user.user_id,
        extra_claims={"role": user.role},
    )

    return AuthResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


def authenticate_admin(
    db: Session,
    login_data: LoginRequest,
) -> AuthResponse:
    """Authenticate an administrator account and return a JWT access token."""
    auth_response = authenticate_user(db=db, login_data=login_data)
    if auth_response.user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required",
        )
    return auth_response


def authenticate_google_user(
    db: Session,
    google_data: GoogleLoginRequest,
) -> AuthResponse:
    """Verify a Google ID token and sign in or register the customer/provider."""
    try:
        identity = verify_google_id_token(google_data.id_token)
    except GoogleAuthNotConfigured as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from None
    except InvalidGoogleToken as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from None

    user = db.query(User).filter(User.google_sub == identity["sub"]).first()
    if user is None:
        user = db.query(User).filter(User.email == identity["email"]).first()

    if user is not None:
        if user.role == UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrators must sign in with email and password",
            )
        if user.account_status != AccountStatus.ACTIVE:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not active",
            )
        if user.google_sub and user.google_sub != identity["sub"]:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This email is linked to a different Google account",
            )
        if not user.google_sub:
            user.google_sub = identity["sub"]
            db.commit()
            db.refresh(user)
        return _issue_auth_response(user)

    provider_categories = (
        _resolve_provider_categories(db, google_data.service_category_ids)
        if google_data.role == "provider"
        else []
    )
    # Google-authenticated users start with an unusable random password hash until they set one via reset.
    new_user = _create_account_and_profile(
        db,
        full_name=identity["name"] or "WedaLink User",
        email=identity["email"],
        google_sub=identity["sub"],
        password_hash=hash_password(secrets.token_urlsafe(32)),
        phone=None,
        role=google_data.role,
        provider_categories=provider_categories,
    )
    return _issue_auth_response(new_user)


def request_password_reset(
    db: Session,
    reset_request: ForgotPasswordRequest,
) -> MessageResponse:
    """Create a short-lived reset code and send it via Resend without leaking account existence."""
    if not is_resend_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password reset email service is not configured",
        )

    normalized_email = str(reset_request.email).strip().lower()
    generic_message = "If an active account exists for this email, a password reset code has been sent."
    user = db.query(User).filter(User.email == normalized_email).first()
    if user is None or user.account_status != AccountStatus.ACTIVE:
        return MessageResponse(message=generic_message)

    now = _utcnow()
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.user_id,
        PasswordResetToken.used_at.is_(None),
    ).update({PasswordResetToken.used_at: now}, synchronize_session=False)

    code = f"{secrets.randbelow(1_000_000):06d}"
    token_row = PasswordResetToken(
        user_id=user.user_id,
        code_hash=_hash_reset_code(code),
        attempts=0,
        expires_at=now + timedelta(minutes=PASSWORD_RESET_EXPIRY_MINUTES),
        created_at=now,
    )
    db.add(token_row)
    db.commit()
    db.refresh(token_row)

    try:
        send_password_reset_email(user.email, code, PASSWORD_RESET_EXPIRY_MINUTES)
    except (httpx.HTTPError, RuntimeError):
        token_row.used_at = _utcnow()
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not send password reset email. Please try again later.",
        ) from None

    return MessageResponse(message=generic_message)


def reset_password(
    db: Session,
    reset_data: ResetPasswordRequest,
) -> MessageResponse:
    """Verify a Resend password reset code and update the user's password."""
    normalized_email = str(reset_data.email).strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    now = _utcnow()
    if user is None or user.account_status != AccountStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset code",
        )

    token_row = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.user_id,
            PasswordResetToken.used_at.is_(None),
        )
        .order_by(PasswordResetToken.reset_id.desc())
        .first()
    )
    if (
        token_row is None
        or token_row.expires_at < now
        or token_row.attempts >= PASSWORD_RESET_MAX_ATTEMPTS
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset code",
        )

    expected_hash = _hash_reset_code(reset_data.code)
    if not hmac.compare_digest(token_row.code_hash, expected_hash):
        token_row.attempts += 1
        if token_row.attempts >= PASSWORD_RESET_MAX_ATTEMPTS:
            token_row.used_at = now
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset code",
        )

    token_row.used_at = now
    user.password_hash = hash_password(reset_data.new_password)
    db.commit()
    return MessageResponse(message="Password updated successfully. You can now log in.")
