"""Add a durable complaint queue for customer and provider reports."""
from alembic import op
import sqlalchemy as sa


revision = "o956jk78lm90"
down_revision = "n845jk67lm89"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "app_feedback",
        sa.Column("feedback_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("rating", sa.SmallInteger(), nullable=False),
        sa.Column("comment", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("rating BETWEEN 1 AND 5", name="chk_app_feedback_rating"),
        sa.ForeignKeyConstraint(["user_id"], ["users.user_id"], ondelete="CASCADE", onupdate="CASCADE"),
        sa.PrimaryKeyConstraint("feedback_id"),
    )
    op.create_index("ix_app_feedback_user_id", "app_feedback", ["user_id"])
    op.create_table(
        "complaints",
        sa.Column("complaint_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("request_id", sa.BigInteger(), nullable=False),
        sa.Column("reporter_id", sa.BigInteger(), nullable=False),
        sa.Column("reported_user_id", sa.BigInteger(), nullable=False),
        sa.Column("reason", sa.String(length=80), nullable=False),
        sa.Column("details", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="open", nullable=False),
        sa.Column("admin_note", sa.Text(), nullable=True),
        sa.Column("resolved_by", sa.BigInteger(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["request_id"], ["service_requests.request_id"], ondelete="RESTRICT", onupdate="CASCADE"),
        sa.ForeignKeyConstraint(["reporter_id"], ["users.user_id"], ondelete="RESTRICT", onupdate="CASCADE"),
        sa.ForeignKeyConstraint(["reported_user_id"], ["users.user_id"], ondelete="RESTRICT", onupdate="CASCADE"),
        sa.ForeignKeyConstraint(["resolved_by"], ["users.user_id"], ondelete="SET NULL", onupdate="CASCADE"),
        sa.PrimaryKeyConstraint("complaint_id"),
        sa.UniqueConstraint("request_id", "reporter_id", name="uq_complaint_request_reporter"),
    )
    op.create_index("ix_complaints_request_id", "complaints", ["request_id"])
    op.create_index("ix_complaints_reporter_id", "complaints", ["reporter_id"])
    op.create_index("ix_complaints_reported_user_id", "complaints", ["reported_user_id"])
    op.create_index("ix_complaints_status", "complaints", ["status"])


def downgrade() -> None:
    op.drop_index("ix_complaints_status", table_name="complaints")
    op.drop_index("ix_complaints_reported_user_id", table_name="complaints")
    op.drop_index("ix_complaints_reporter_id", table_name="complaints")
    op.drop_index("ix_complaints_request_id", table_name="complaints")
    op.drop_table("complaints")
    op.drop_index("ix_app_feedback_user_id", table_name="app_feedback")
    op.drop_table("app_feedback")
