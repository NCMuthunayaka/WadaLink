"""record provider job status and current location updates"""
from alembic import op
import sqlalchemy as sa

revision = "g178cd90ef12"
down_revision = "f067bc89de01"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "job_dispatch_events",
        sa.Column("event_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("request_id", sa.BigInteger(), nullable=False),
        sa.Column("provider_id", sa.BigInteger(), nullable=False),
        sa.Column("event_type", sa.String(length=32), nullable=False),
        sa.Column("latitude", sa.Numeric(10, 7), nullable=True),
        sa.Column("longitude", sa.Numeric(10, 7), nullable=True),
        sa.Column("eta_minutes", sa.Integer(), nullable=True),
        sa.Column("message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint(
            "latitude IS NULL OR latitude BETWEEN -90 AND 90",
            name="chk_job_event_latitude",
        ),
        sa.CheckConstraint(
            "longitude IS NULL OR longitude BETWEEN -180 AND 180",
            name="chk_job_event_longitude",
        ),
        sa.CheckConstraint("eta_minutes IS NULL OR eta_minutes >= 0", name="chk_job_event_eta"),
        sa.ForeignKeyConstraint(
            ["request_id"],
            ["service_requests.request_id"],
            ondelete="CASCADE",
            onupdate="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["provider_id"],
            ["providers.provider_id"],
            ondelete="CASCADE",
            onupdate="CASCADE",
        ),
        sa.PrimaryKeyConstraint("event_id"),
    )
    op.create_index(
        "idx_job_events_request_time",
        "job_dispatch_events",
        ["request_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index("idx_job_events_request_time", table_name="job_dispatch_events")
    op.drop_table("job_dispatch_events")
