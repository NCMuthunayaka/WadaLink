"""Durable email and push delivery queue with opt-in preferences."""
from alembic import op
import sqlalchemy as sa

revision = 'j401fg23hi45'
down_revision = 'i390ef12gh34'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('notification_preferences',
        sa.Column('user_id', sa.BigInteger(), sa.ForeignKey('users.user_id', ondelete='CASCADE'), primary_key=True),
        sa.Column('email_enabled', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.create_table('push_devices',
        sa.Column('token', sa.String(255), primary_key=True),
        sa.Column('user_id', sa.BigInteger(), sa.ForeignKey('users.user_id', ondelete='CASCADE'), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False, server_default=sa.func.now()))
    op.create_index('ix_push_devices_user_id', 'push_devices', ['user_id'])
    op.create_table('notification_deliveries',
        sa.Column('delivery_id', sa.BigInteger(), primary_key=True),
        sa.Column('delivery_key', sa.String(36), nullable=False, unique=True),
        sa.Column('notification_id', sa.BigInteger(), sa.ForeignKey('notifications.notification_id', ondelete='CASCADE'), nullable=False),
        sa.Column('channel', sa.String(10), nullable=False),
        sa.Column('destination', sa.String(255), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='pending'),
        sa.Column('attempts', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('next_attempt_at', sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column('ticket_id', sa.String(255)), sa.Column('last_error', sa.String(100)),
        sa.UniqueConstraint('notification_id', 'channel', 'destination'))
    op.create_index('ix_notification_deliveries_status', 'notification_deliveries', ['status'])
    op.create_index('ix_notification_deliveries_next_attempt_at', 'notification_deliveries', ['next_attempt_at'])


def downgrade():
    op.drop_table('notification_deliveries')
    op.drop_table('push_devices')
    op.drop_table('notification_preferences')
