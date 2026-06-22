"""Change experience field type from varchar(100) to text in sessions table

Revision ID: d90df11b4f24
Revises: bef8bcc16ce9
Create Date: 2025-06-16 17:15:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'd90df11b4f24'
down_revision: Union[str, None] = 'bef8bcc16ce9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Change experience field type from varchar(100) to text."""
    # Изменяем тип поля experience с varchar(100) на text
    op.alter_column('sessions', 'experience',
                    existing_type=sa.VARCHAR(length=100),
                    type_=sa.Text(),
                    existing_nullable=True)


def downgrade() -> None:
    """Revert experience field type from text to varchar(100)."""
    # В случае отката возвращаем обратно varchar(100)
    # ВНИМАНИЕ: Данные могут быть обрезаны при откате!
    op.alter_column('sessions', 'experience',
                    existing_type=sa.Text(),
                    type_=sa.VARCHAR(length=100),
                    existing_nullable=True)
