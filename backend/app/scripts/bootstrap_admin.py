"""Create the first administrator from deployment-provided environment values."""

import os

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.user import AccountStatus, User, UserRole


def create_admin(db: Session, full_name: str, email: str, password: str) -> bool:
    full_name = full_name.strip()
    email = email.strip().lower()
    if not 2 <= len(full_name) <= 100:
        raise ValueError("ADMIN_BOOTSTRAP_NAME must contain 2 to 100 characters")
    if not email:
        raise ValueError("ADMIN_BOOTSTRAP_EMAIL is required")
    try:
        email = str(TypeAdapter(EmailStr).validate_python(email))
    except ValidationError as exc:
        raise ValueError("ADMIN_BOOTSTRAP_EMAIL must be a valid email address") from exc
    if not 12 <= len(password) <= 128:
        raise ValueError("ADMIN_BOOTSTRAP_PASSWORD must contain 12 to 128 characters")

    existing = db.query(User).filter(User.email == email).first()
    if existing:
        if existing.role != UserRole.ADMIN:
            raise ValueError("The configured admin email already belongs to a non-admin account")
        return False

    db.add(
        User(
            full_name=full_name,
            email=email,
            password_hash=hash_password(password),
            role=UserRole.ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
    )
    db.commit()
    return True


def main() -> None:
    full_name = os.getenv("ADMIN_BOOTSTRAP_NAME", "")
    email = os.getenv("ADMIN_BOOTSTRAP_EMAIL", "")
    password = os.getenv("ADMIN_BOOTSTRAP_PASSWORD", "")
    if not full_name or not email or not password:
        raise SystemExit(
            "Set ADMIN_BOOTSTRAP_NAME, ADMIN_BOOTSTRAP_EMAIL, and "
            "ADMIN_BOOTSTRAP_PASSWORD before running this command."
        )

    with SessionLocal() as db:
        created = create_admin(db, full_name, email, password)
    print("Administrator account created." if created else "Administrator account already exists.")


if __name__ == "__main__":
    main()
