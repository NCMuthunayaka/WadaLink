"""add persisted service appointments"""
from alembic import op
import sqlalchemy as sa

revision = "cd34ef56ab78"
down_revision = "bc23de45fa67"
branch_labels = None
depends_on = None


appointment_status = sa.Enum(
    "booked",
    "in_progress",
    "completed",
    "cancelled",
    name="appointment_status",
)


def upgrade() -> None:
    op.create_table(
        "service_appointments",
        sa.Column("appointment_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("request_id", sa.BigInteger(), nullable=False),
        sa.Column("quotation_id", sa.BigInteger(), nullable=False),
        sa.Column("customer_id", sa.BigInteger(), nullable=False),
        sa.Column("provider_id", sa.BigInteger(), nullable=False),
        sa.Column("scheduled_at", sa.DateTime(), nullable=True),
        sa.Column(
            "status",
            appointment_status,
            nullable=False,
            server_default="booked",
        ),
        sa.Column("cancellation_reason", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(
            ["request_id"], ["service_requests.request_id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["quotation_id"], ["quotations.quotation_id"], ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["customer_id"], ["customers.customer_id"], ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["provider_id"], ["providers.provider_id"], ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("appointment_id"),
        sa.UniqueConstraint("request_id", name="uq_service_appointments_request"),
        sa.UniqueConstraint("quotation_id", name="uq_service_appointments_quotation"),
    )
    op.create_index(
        "idx_service_appointments_provider_status",
        "service_appointments",
        ["provider_id", "status"],
    )
    bind = op.get_bind()
    status_cast = "::appointment_status" if bind.dialect.name == "postgresql" else ""
    op.execute(
        f"""
        INSERT INTO service_appointments
            (request_id, quotation_id, customer_id, provider_id, scheduled_at, status)
        SELECT request.request_id, quote.quotation_id, request.customer_id,
               quote.provider_id, quote.available_from,
               (CASE request.status
                   WHEN 'in_progress' THEN 'in_progress'
                   WHEN 'completed' THEN 'completed'
                   WHEN 'cancelled' THEN 'cancelled'
                   ELSE 'booked'
               END){status_cast}
        FROM service_requests AS request
        JOIN quotations AS quote
          ON quote.request_id = request.request_id
         AND quote.provider_id = request.selected_provider_id
         AND quote.status = 'accepted'
        WHERE request.status IN ('assigned', 'in_progress', 'completed', 'cancelled')
        """
    )


def downgrade() -> None:
    op.drop_index(
        "idx_service_appointments_provider_status",
        table_name="service_appointments",
    )
    op.drop_table("service_appointments")
    appointment_status.drop(op.get_bind(), checkfirst=True)
