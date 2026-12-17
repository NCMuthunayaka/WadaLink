"""Add admin approval workflow fields to equipment listings."""
from alembic import op
import sqlalchemy as sa

revision = "n845jk67lm89"
down_revision = "m734ij56kl78"
branch_labels = None
depends_on = None


def upgrade() -> None:
    approval_enum = sa.Enum("pending", "approved", "rejected", name="approval_status", create_type=False)
    with op.batch_alter_table("equipment") as batch_op:
        batch_op.add_column(
            sa.Column(
                "approval_status",
                approval_enum,
                nullable=False,
                server_default="approved",
            )
        )
        batch_op.add_column(
            sa.Column(
                "approved_by",
                sa.BigInteger(),
                sa.ForeignKey("users.user_id", ondelete="SET NULL", onupdate="CASCADE"),
                nullable=True,
            )
        )
        batch_op.add_column(sa.Column("approved_at", sa.DateTime(), nullable=True))
        batch_op.add_column(sa.Column("rejection_reason", sa.Text(), nullable=True))
        batch_op.create_index("idx_eq_approval_status", ["approval_status"])
        # New equipment created after migration starts as pending admin review.
        batch_op.alter_column("approval_status", existing_type=approval_enum, server_default="pending")


def downgrade() -> None:
    with op.batch_alter_table("equipment") as batch_op:
        batch_op.drop_index("idx_eq_approval_status")
        batch_op.drop_column("rejection_reason")
        batch_op.drop_column("approved_at")
        batch_op.drop_column("approved_by")
        batch_op.drop_column("approval_status")
