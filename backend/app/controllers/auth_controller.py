
from sqlalchemy.orm import Session
from app.models.user import User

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
from app.services.auth_service import (
    register_user,
    authenticate_user,
    authenticate_admin,
    authenticate_google_user,
    request_password_reset,
    reset_password,
)


def register_controller(
    user_data: RegisterRequest,
    db: Session,
) -> AuthResponse:
    """
    Register a new customer or service provider.
    """
    return register_user(
        db=db,
        user_data=user_data,
    )


def login_controller(
    login_data: LoginRequest,
    db: Session,
) -> AuthResponse:
    """
    Authenticate an existing user and return an access token.
    """
    return authenticate_user(
        db=db,
        login_data=login_data,
    )

def admin_login_controller(
    login_data: LoginRequest,
    db: Session,
) -> AuthResponse:
    """Authenticate an administrator and return an access token."""
    return authenticate_admin(
        db=db,
        login_data=login_data,
    )


def get_me_controller(current_user: User) -> UserResponse:
    """Return the authenticated user's public details."""
    return UserResponse.model_validate(current_user)


def google_login_controller(
    google_data: GoogleLoginRequest,
    db: Session,
) -> AuthResponse:
    """Authenticate or register a customer/provider using a Google ID token."""
    return authenticate_google_user(db=db, google_data=google_data)


def forgot_password_controller(
    reset_request: ForgotPasswordRequest,
    db: Session,
) -> MessageResponse:
    """Initiate a Resend password reset code."""
    return request_password_reset(db=db, reset_request=reset_request)


def reset_password_controller(
    reset_data: ResetPasswordRequest,
    db: Session,
) -> MessageResponse:
    """Complete a password reset using a Resend-delivered code."""
    return reset_password(db=db, reset_data=reset_data)
