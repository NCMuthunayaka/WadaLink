"""add preferred request schedule

Revision ID: ab12cd34ef56
Revises: 9i0j1k2l3m4n
"""
from alembic import op
import sqlalchemy as sa

revision = "ab12cd34ef56"
down_revision = "9i0j1k2l3m4n"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Keep this migration safe for databases that were partially provisioned
    # before the migration version was recorded.
    op.execute("ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS preferred_date DATE")
    op.execute("ALTER TABLE service_requests ADD COLUMN IF NOT EXISTS preferred_time_slot VARCHAR(50)")


def downgrade() -> None:
    op.execute("ALTER TABLE service_requests DROP COLUMN IF EXISTS preferred_time_slot")
    op.execute("ALTER TABLE service_requests DROP COLUMN IF EXISTS preferred_date")
