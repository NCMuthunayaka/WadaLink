"""add admin panel moderation and verification fields"""
from alembic import op
import sqlalchemy as sa

revision = "i390ef12gh34"
down_revision = "h289de01fg23"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("providers") as batch_op:
        batch_op.add_column(sa.Column("nic", sa.String(length=20), nullable=True))
        batch_op.add_column(
            sa.Column("nic_verified", sa.Boolean(), nullable=False, server_default=sa.false())
        )
        batch_op.add_column(sa.Column("nic_status", sa.String(length=80), nullable=True))
        batch_op.add_column(sa.Column("police_clearance", sa.String(length=80), nullable=True))
        batch_op.add_column(sa.Column("trade", sa.String(length=80), nullable=True))
        batch_op.add_column(sa.Column("city", sa.String(length=80), nullable=True))
        batch_op.add_column(sa.Column("province", sa.String(length=80), nullable=True))
        batch_op.add_column(sa.Column("location", sa.String(length=120), nullable=True))

    with op.batch_alter_table("service_requests") as batch_op:
        batch_op.add_column(sa.Column("city", sa.String(length=80), nullable=True))
        batch_op.add_column(sa.Column("district", sa.String(length=80), nullable=True))
        batch_op.add_column(
            sa.Column("is_flagged", sa.Boolean(), nullable=False, server_default=sa.false())
        )
        batch_op.add_column(sa.Column("flag_reason", sa.Text(), nullable=True))

    with op.batch_alter_table("equipment") as batch_op:
        batch_op.add_column(sa.Column("model", sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column("brand", sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column("location", sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column("district", sa.String(length=80), nullable=True))
        batch_op.add_column(
            sa.Column("is_flagged", sa.Boolean(), nullable=False, server_default=sa.false())
        )
        batch_op.add_column(sa.Column("flag_reason", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("lockbox_pin", sa.String(length=20), nullable=True))

    with op.batch_alter_table("reviews") as batch_op:
        batch_op.add_column(
            sa.Column("is_flagged", sa.Boolean(), nullable=False, server_default=sa.false())
        )
        batch_op.add_column(sa.Column("flag_title", sa.String(length=150), nullable=True))
        batch_op.add_column(sa.Column("flag_reason", sa.Text(), nullable=True))
        batch_op.add_column(
            sa.Column("moderation_status", sa.String(length=30), nullable=False, server_default="approved")
        )
        batch_op.add_column(sa.Column("alert_info", sa.Text(), nullable=True))

    with op.batch_alter_table("admin_logs") as batch_op:
        batch_op.add_column(
            sa.Column("category", sa.String(length=40), nullable=False, server_default="moderation")
        )
        batch_op.add_column(sa.Column("action_label", sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column("target_title", sa.String(length=150), nullable=True))
        batch_op.add_column(sa.Column("target_sub", sa.String(length=150), nullable=True))
        batch_op.add_column(
            sa.Column("status", sa.String(length=40), nullable=False, server_default="completed")
        )


def downgrade() -> None:
    with op.batch_alter_table("admin_logs") as batch_op:
        batch_op.drop_column("status")
        batch_op.drop_column("target_sub")
        batch_op.drop_column("target_title")
        batch_op.drop_column("action_label")
        batch_op.drop_column("category")

    with op.batch_alter_table("reviews") as batch_op:
        batch_op.drop_column("alert_info")
        batch_op.drop_column("moderation_status")
        batch_op.drop_column("flag_reason")
        batch_op.drop_column("flag_title")
        batch_op.drop_column("is_flagged")

    with op.batch_alter_table("equipment") as batch_op:
        batch_op.drop_column("lockbox_pin")
        batch_op.drop_column("flag_reason")
        batch_op.drop_column("is_flagged")
        batch_op.drop_column("district")
        batch_op.drop_column("location")
        batch_op.drop_column("brand")
        batch_op.drop_column("model")

    with op.batch_alter_table("service_requests") as batch_op:
        batch_op.drop_column("flag_reason")
        batch_op.drop_column("is_flagged")
        batch_op.drop_column("district")
        batch_op.drop_column("city")

    with op.batch_alter_table("providers") as batch_op:
        batch_op.drop_column("location")
        batch_op.drop_column("province")
        batch_op.drop_column("city")
        batch_op.drop_column("trade")
        batch_op.drop_column("police_clearance")
        batch_op.drop_column("nic_status")
        batch_op.drop_column("nic_verified")
        batch_op.drop_column("nic")
