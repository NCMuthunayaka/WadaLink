"""track provider service scope requests for admin approval"""
from alembic import op
import sqlalchemy as sa

revision = "ef56ab78cd90"
down_revision = "de45fa67bc89"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "provider_scope_changes",
        sa.Column("scope_change_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("provider_id", sa.BigInteger(), nullable=False),
        sa.Column("requested_category_ids", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
        sa.Column("reviewed_by", sa.BigInteger(), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(), nullable=True),
        sa.Column("review_note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(
            ["provider_id"],
            ["providers.provider_id"],
            ondelete="CASCADE",
            onupdate="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["reviewed_by"],
            ["users.user_id"],
            ondelete="SET NULL",
            onupdate="CASCADE",
        ),
        sa.PrimaryKeyConstraint("scope_change_id"),
    )
    op.create_index(
        "idx_provider_scope_status",
        "provider_scope_changes",
        ["status", "created_at"],
    )
    op.create_index(
        "idx_provider_scope_provider",
        "provider_scope_changes",
        ["provider_id", "created_at"],
    )
    op.create_index(
        "uq_provider_scope_pending",
        "provider_scope_changes",
        ["provider_id"],
        unique=True,
        postgresql_where=sa.text("status = 'pending'"),
        sqlite_where=sa.text("status = 'pending'"),
    )


def downgrade() -> None:
    op.drop_index("uq_provider_scope_pending", table_name="provider_scope_changes")
    op.drop_index("idx_provider_scope_provider", table_name="provider_scope_changes")
    op.drop_index("idx_provider_scope_status", table_name="provider_scope_changes")
    op.drop_table("provider_scope_changes")
