"""add_session_messages_table

Revision ID: fb6d00b779a3
Revises: 243ff9e3782b
Create Date: 2025-06-28 23:51:48.351189

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'fb6d00b779a3'
down_revision: Union[str, None] = '243ff9e3782b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Создаем таблицу session_messages
    op.create_table('session_messages',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('session_id', sa.Integer(), nullable=False),
        sa.Column('message_type', sa.String(20), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.ForeignKeyConstraint(['session_id'], ['sessions.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.CheckConstraint("message_type IN ('user', 'assistant')", name='check_message_type')
    )
    
    # Создаем индексы для производительности
    op.create_index('idx_session_messages_session_created', 'session_messages', ['session_id', 'created_at'])
    op.create_index('idx_session_messages_type', 'session_messages', ['message_type'])


def downgrade() -> None:
    """Downgrade schema."""
    # Удаляем индексы
    op.drop_index('idx_session_messages_type', table_name='session_messages')
    op.drop_index('idx_session_messages_session_created', table_name='session_messages')
    
    # Удаляем таблицу
    op.drop_table('session_messages')
