import pytest

from app.core.security import verify_password
from app.models.user import AccountStatus, User, UserRole
from app.scripts.bootstrap_admin import create_admin


def test_bootstrap_creates_active_admin_with_hashed_password(session_factory):
    with session_factory() as db:
        created = create_admin(db, "  Admin User  ", " ADMIN@example.com ", "a-long-test-password")
        user = db.query(User).filter(User.email == "admin@example.com").one()
        full_name = user.full_name
        role = user.role
        account_status = user.account_status
        password_hash = user.password_hash

    assert created is True
    assert full_name == "Admin User"
    assert role == UserRole.ADMIN
    assert account_status == AccountStatus.ACTIVE
    assert password_hash != "a-long-test-password"
    assert verify_password("a-long-test-password", password_hash)


def test_bootstrap_rejects_reusing_a_non_admin_account_email(session_factory):
    with session_factory() as db:
        db.add(
            User(
                full_name="Customer",
                email="customer@example.com",
                password_hash="already-hashed",
                role=UserRole.CUSTOMER,
                account_status=AccountStatus.ACTIVE,
            )
        )
        db.commit()

        with pytest.raises(ValueError, match="non-admin"):
            create_admin(db, "Admin User", "customer@example.com", "a-long-test-password")


def test_bootstrap_is_idempotent_for_an_existing_admin(session_factory):
    with session_factory() as db:
        assert create_admin(db, "Admin User", "admin@example.com", "a-long-test-password") is True
        assert create_admin(db, "Another Name", "admin@example.com", "another-long-password") is False
        user = db.query(User).filter(User.email == "admin@example.com").one()
        full_name = user.full_name
        password_hash = user.password_hash

    assert full_name == "Admin User"
    assert verify_password("a-long-test-password", password_hash)
