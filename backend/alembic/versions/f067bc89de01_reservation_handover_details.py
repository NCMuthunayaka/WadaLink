"""add rental handover choices and contact details"""
from alembic import op
import sqlalchemy as sa

revision = "f067bc89de01"
down_revision = "ef56ab78cd90"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "equipment_reservations",
        sa.Column("handover_method", sa.String(length=20), server_default="pickup", nullable=False),
    )
    op.add_column("equipment_reservations", sa.Column("handover_location", sa.Text(), nullable=True))
    op.add_column("equipment_reservations", sa.Column("customer_note", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("equipment_reservations", "customer_note")
    op.drop_column("equipment_reservations", "handover_location")
    op.drop_column("equipment_reservations", "handover_method")
