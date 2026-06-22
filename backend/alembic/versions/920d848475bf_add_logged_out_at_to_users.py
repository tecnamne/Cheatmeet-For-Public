"""add_logged_out_at_to_users

Revision ID: 920d848475bf
Revises: ee9346ddd80b
Create Date: 2025-07-07 12:20:25.515383

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '920d848475bf'
down_revision: Union[str, None] = 'ee9346ddd80b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Add logged_out_at column to users table
    op.add_column('users', sa.Column('logged_out_at', sa.DateTime(), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    # Remove logged_out_at column from users table
    op.drop_column('users', 'logged_out_at')
