"""allow one mutual review per completed rental"""
from alembic import op
import sqlalchemy as sa

revision = "h289de01fg23"
down_revision = "g178cd90ef12"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("reviews") as batch_op:
        batch_op.alter_column(
            "request_id",
            existing_type=sa.BigInteger(),
            nullable=True,
        )
        batch_op.add_column(sa.Column("reservation_id", sa.BigInteger(), nullable=True))
        batch_op.create_foreign_key(
            "fk_reviews_reservation_id",
            "equipment_reservations",
            ["reservation_id"],
            ["reservation_id"],
            ondelete="CASCADE",
            onupdate="CASCADE",
        )
        batch_op.create_index("ix_reviews_reservation_id", ["reservation_id"])
        batch_op.create_unique_constraint(
            "uq_review_reservation_reviewer",
            ["reservation_id", "reviewer_id"],
        )
        batch_op.create_check_constraint(
            "chk_review_one_interaction",
            "(request_id IS NOT NULL AND reservation_id IS NULL) OR "
            "(request_id IS NULL AND reservation_id IS NOT NULL)",
        )


def downgrade() -> None:
    with op.batch_alter_table("reviews") as batch_op:
        batch_op.drop_constraint("chk_review_one_interaction", type_="check")
        batch_op.drop_constraint("uq_review_reservation_reviewer", type_="unique")
        batch_op.drop_index("ix_reviews_reservation_id")
        batch_op.drop_constraint("fk_reviews_reservation_id", type_="foreignkey")
        batch_op.drop_column("reservation_id")
        batch_op.alter_column(
            "request_id",
            existing_type=sa.BigInteger(),
            nullable=False,
        )
