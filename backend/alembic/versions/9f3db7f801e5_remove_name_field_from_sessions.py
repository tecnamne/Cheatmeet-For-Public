"""remove_name_field_from_sessions

Revision ID: 9f3db7f801e5
Revises: 198a8b45aa9f
Create Date: 2025-06-17 20:08:44.692009

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9f3db7f801e5'
down_revision: Union[str, None] = '198a8b45aa9f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Remove name field from sessions table if it exists."""
    # Проверяем, существует ли поле name, и удаляем его
    try:
        op.drop_column('sessions', 'name')
    except Exception:
        # Поле уже не существует, ничего не делаем
        pass


def downgrade() -> None:
    """Re-add name field to sessions table."""
    # Добавляем поле name обратно
    op.add_column('sessions', 
                  sa.Column('name', sa.String(length=255), nullable=True))
