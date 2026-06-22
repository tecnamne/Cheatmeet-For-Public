"""Temporary fix migration

Revision ID: f1e971dc5466
Revises: 9f3db7f801e5
Create Date: 2025-06-27 19:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f1e971dc5466'
down_revision: Union[str, None] = '9f3db7f801e5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Empty upgrade - temporary fix."""
    pass


def downgrade() -> None:
    """Empty downgrade - temporary fix."""
    pass
