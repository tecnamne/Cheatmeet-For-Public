"""add_generation_status_fields_to_interview_projects

Revision ID: add_generation_status_fields
Revises: [PREVIOUS_REVISION]
Create Date: 2025-09-11 11:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'add_generation_status_fields'
down_revision = None  # Замените на актуальный revision ID
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Добавляем новые поля в таблицу interview_projects
    op.add_column('interview_projects', sa.Column('generation_status', sa.String(20), nullable=False, server_default='pending'))
    op.add_column('interview_projects', sa.Column('generation_started_at', sa.TIMESTAMP(), nullable=True))
    op.add_column('interview_projects', sa.Column('generation_completed_at', sa.TIMESTAMP(), nullable=True))
    op.add_column('interview_projects', sa.Column('generation_error', sa.Text(), nullable=True))
    op.add_column('interview_projects', sa.Column('generation_retry_count', sa.Integer(), nullable=False, server_default='0'))
    
    # Создаем индексы для новых полей
    op.create_index('idx_interview_projects_generation_status', 'interview_projects', ['generation_status'])


def downgrade() -> None:
    # Удаляем индексы
    op.drop_index('idx_interview_projects_generation_status', table_name='interview_projects')
    
    # Удаляем поля
    op.drop_column('interview_projects', 'generation_retry_count')
    op.drop_column('interview_projects', 'generation_error')
    op.drop_column('interview_projects', 'generation_completed_at')
    op.drop_column('interview_projects', 'generation_started_at')
    op.drop_column('interview_projects', 'generation_status')
