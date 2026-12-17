
from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_user
from app.models.user import User

from app.database import get_db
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
from app.controllers.auth_controller import (
    register_controller,
    login_controller,
    admin_login_controller,
    get_me_controller,
    google_login_controller,
    forgot_password_controller,
    reset_password_controller,
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    user_data: RegisterRequest,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """
    Register a new customer or provider.
    """
    return register_controller(
        user_data=user_data,
        db=db,
    )


@router.post(
    "/login",
    response_model=AuthResponse,
    status_code=status.HTTP_200_OK,
)
def login(
    login_data: LoginRequest,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """
    Log in and receive a JWT access token.
    """
    return login_controller(
        login_data=login_data,
        db=db,
    )


@router.post(
    "/admin/login",
    response_model=AuthResponse,
    status_code=status.HTTP_200_OK,
)
def admin_login(
    login_data: LoginRequest,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Log in as an administrator and receive a JWT access token."""
    return admin_login_controller(
        login_data=login_data,
        db=db,
    )


@router.get("/me", response_model=UserResponse)
def get_me(
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    return get_me_controller(current_user=current_user)

@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    current_user: User = Depends(get_current_user),
) -> Response:
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/google",
    response_model=AuthResponse,
    status_code=status.HTTP_200_OK,
)
def google_login(
    google_data: GoogleLoginRequest,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Log in or register a customer/provider with a Google OAuth ID token."""
    return google_login_controller(google_data=google_data, db=db)


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
)
def forgot_password(
    reset_request: ForgotPasswordRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Send a 6-digit password reset code via Resend."""
    return forgot_password_controller(reset_request=reset_request, db=db)


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
)
def reset_password_endpoint(
    reset_data: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Reset password using the 6-digit Resend verification code."""
    return reset_password_controller(reset_data=reset_data, db=db)
