"""Add durable AI training queue; no existing records are changed."""
from alembic import op
import sqlalchemy as sa

revision = 'l623hi45jk67'
down_revision = 'k512gh34ij56'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('llm_labeled_requests', sa.Column('feedback_details', sa.JSON(), nullable=True))
    op.create_table('ai_training_jobs',
        sa.Column('job_id', sa.BigInteger().with_variant(sa.Integer(), 'sqlite'), primary_key=True, autoincrement=True),
        sa.Column('requested_by', sa.BigInteger(), sa.ForeignKey('users.user_id', ondelete='RESTRICT'), nullable=False),
        sa.Column('status', sa.String(30), nullable=False),
        sa.Column('report', sa.JSON()), sa.Column('error', sa.Text()),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('completed_at', sa.DateTime()))
    op.create_index('ix_ai_training_jobs_status', 'ai_training_jobs', ['status'])


def downgrade():
    op.drop_index('ix_ai_training_jobs_status', table_name='ai_training_jobs')
    op.drop_table('ai_training_jobs')
    op.drop_column('llm_labeled_requests', 'feedback_details')
