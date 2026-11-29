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
    op.add_column("service_requests", sa.Column("preferred_date", sa.Date(), nullable=True))
    op.add_column("service_requests", sa.Column("preferred_time_slot", sa.String(length=50), nullable=True))


def downgrade() -> None:
    op.drop_column("service_requests", "preferred_time_slot")
    op.drop_column("service_requests", "preferred_date")
