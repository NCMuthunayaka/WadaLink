from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class RegisterRequest(BaseModel):
    """Data required to register a customer or service provider."""

    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: str | None = Field(default=None, max_length=20)
    role: Literal["customer", "provider"] = "customer"
    service_category_ids: list[int] | None = Field(default=None, max_length=50)

    @field_validator("service_category_ids")
    @classmethod
    def validate_service_category_ids(cls, value: list[int] | None) -> list[int] | None:
        if value is None:
            return None
        if not value or any(category_id <= 0 for category_id in value):
            raise ValueError("Select at least one valid service category")
        if len(set(value)) != len(value):
            raise ValueError("Service categories must be unique")
        return value

    @model_validator(mode="after")
    def provider_must_select_services(self):
        if self.role == "provider" and not self.service_category_ids:
            raise ValueError("Providers must select at least one service category")
        if self.role == "customer" and self.service_category_ids is not None:
            raise ValueError("Customers cannot register provider service categories")
        return self

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Full name cannot be empty")

        return value

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value: str | None) -> str | None:
        if value is None:
            return None

        value = value.strip()
        return value or None


class LoginRequest(BaseModel):
    """Credentials required to log in."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    """Safe user information returned to the client."""

    model_config = ConfigDict(from_attributes=True)

    user_id: int
    full_name: str
    email: EmailStr
    phone: str | None = None
    role: str
    account_status: str


class AuthResponse(BaseModel):
    """Authentication response containing the JWT."""

    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class GoogleLoginRequest(BaseModel):
    """Google OAuth ID token payload for login or registration."""

    id_token: str = Field(min_length=20, max_length=8192)
    role: Literal["customer", "provider"] = "customer"
    service_category_ids: list[int] | None = Field(default=None, max_length=50)

    @field_validator("service_category_ids")
    @classmethod
    def validate_google_service_categories(cls, value: list[int] | None) -> list[int] | None:
        if value is None:
            return None
        if not value or any(category_id <= 0 for category_id in value):
            raise ValueError("Select at least one valid service category")
        if len(set(value)) != len(value):
            raise ValueError("Service categories must be unique")
        return value


class ForgotPasswordRequest(BaseModel):
    """Email payload to request a password reset code."""

    email: EmailStr


class ResetPasswordRequest(BaseModel):
    """Payload to reset a password using a Resend-delivered 6-digit code."""

    email: EmailStr
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    new_password: str = Field(min_length=8, max_length=128)


class MessageResponse(BaseModel):
    """Generic status message response."""

    message: str