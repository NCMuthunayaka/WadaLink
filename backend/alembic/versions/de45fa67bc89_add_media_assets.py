"""add media metadata for local protected uploads"""
from alembic import op
import sqlalchemy as sa

revision = "de45fa67bc89"
down_revision = "cd34ef56ab78"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "media_assets",
        sa.Column("media_id", sa.String(length=36), nullable=False),
        sa.Column("uploader_id", sa.BigInteger(), nullable=False),
        sa.Column("request_id", sa.BigInteger(), nullable=True),
        sa.Column("equipment_id", sa.BigInteger(), nullable=True),
        sa.Column("provider_id", sa.BigInteger(), nullable=True),
        sa.Column("storage_key", sa.String(length=64), nullable=False),
        sa.Column("content_type", sa.String(length=32), nullable=False),
        sa.Column("size_bytes", sa.BigInteger(), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["uploader_id"], ["users.user_id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["request_id"], ["service_requests.request_id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["equipment_id"], ["equipment.equipment_id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["provider_id"], ["providers.provider_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("media_id"),
        sa.UniqueConstraint("storage_key", name="uq_media_assets_storage_key"),
    )
    for column in ("uploader_id", "request_id", "equipment_id", "provider_id"):
        op.create_index(f"ix_media_assets_{column}", "media_assets", [column])


def downgrade() -> None:
    for column in ("uploader_id", "request_id", "equipment_id", "provider_id"):
        op.drop_index(f"ix_media_assets_{column}", table_name="media_assets")
    op.drop_table("media_assets")
