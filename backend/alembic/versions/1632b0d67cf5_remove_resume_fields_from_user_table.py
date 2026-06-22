"""Remove resume fields from user table

Revision ID: 1632b0d67cf5
Revises: 2c85ed0c6235
Create Date: 2025-06-15 00:54:04.978354

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '1632b0d67cf5'
down_revision: Union[str, None] = '2c85ed0c6235'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Remove resume-related fields from users table."""
    # Remove resume fields from users table
    op.drop_column('users', 'resume')
    op.drop_column('users', 'resume_filename')
    op.drop_column('users', 'resume_uploaded_at')


def downgrade() -> None:
    """Re-add resume-related fields to users table."""
    # Re-add resume fields to users table
    op.add_column('users', sa.Column('resume', sa.LargeBinary(), nullable=True))
    op.add_column('users', sa.Column('resume_filename', sa.String(), nullable=True))
    op.add_column('users', sa.Column('resume_uploaded_at', sa.TIMESTAMP(), nullable=True))
