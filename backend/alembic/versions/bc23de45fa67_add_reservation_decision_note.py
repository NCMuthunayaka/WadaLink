"""add reservation decision notes"""
from alembic import op

revision = "bc23de45fa67"
down_revision = "ab12cd34ef56"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE equipment_reservations ADD COLUMN IF NOT EXISTS decision_note TEXT")


def downgrade() -> None:
    op.execute("ALTER TABLE equipment_reservations DROP COLUMN IF EXISTS decision_note")
