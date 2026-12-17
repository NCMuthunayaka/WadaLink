"""Add AI attribution, decision state, and duplicate-log suppression columns to classification_logs."""
from alembic import op
import sqlalchemy as sa

revision = "m734ij56kl78"
down_revision = "l623hi45jk67"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("classification_logs", sa.Column("decision_state", sa.String(40), nullable=True))
    op.add_column("classification_logs", sa.Column("mechanism", sa.String(50), nullable=True))
    op.add_column("classification_logs", sa.Column("layers_attempted", sa.JSON(), nullable=True))
    op.add_column("classification_logs", sa.Column("taxonomy_version", sa.String(40), nullable=True))
    op.add_column("classification_logs", sa.Column("policy_version", sa.String(40), nullable=True))
    op.add_column("classification_logs", sa.Column("input_hash", sa.String(64), nullable=True))
    op.create_index("idx_cl_request_hash", "classification_logs", ["request_id", "input_hash"])


def downgrade():
    op.drop_index("idx_cl_request_hash", table_name="classification_logs")
    op.drop_column("classification_logs", "input_hash")
    op.drop_column("classification_logs", "policy_version")
    op.drop_column("classification_logs", "taxonomy_version")
    op.drop_column("classification_logs", "layers_attempted")
    op.drop_column("classification_logs", "mechanism")
    op.drop_column("classification_logs", "decision_state")
