"""add_gemini_fields_to_sessions

Revision ID: 243ff9e3782b
Revises: f1e971dc5466
Create Date: 2025-06-27 19:38:54.368429

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '243ff9e3782b'
down_revision: Union[str, None] = 'f1e971dc5466'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add Gemini integration fields to sessions table."""
    # Добавляем URL вакансии
    op.add_column('sessions', sa.Column('vacancy_url', sa.String, nullable=True))
    
    # Gemini cache ID
    op.add_column('sessions', sa.Column('gemini_cache_id', sa.String, nullable=True))
    
    # Статус готовности AI-ментора
    op.add_column('sessions', sa.Column('gemini_session_ready', sa.Boolean, default=False))
    
    # Время создания Gemini сессии
    op.add_column('sessions', sa.Column('gemini_created_at', sa.TIMESTAMP, nullable=True))


def downgrade() -> None:
    """Remove Gemini integration fields from sessions table."""
    op.drop_column('sessions', 'gemini_created_at')
    op.drop_column('sessions', 'gemini_session_ready')
    op.drop_column('sessions', 'gemini_cache_id')
    op.drop_column('sessions', 'vacancy_url')
