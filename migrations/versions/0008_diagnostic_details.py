"""Detailed diagnostic report (SRS v1.0 phase 2): diagnostic_results.details.

Revision ID: 0008
Revises: 0007
Create Date: 2026-11-08
"""
from alembic import op
import sqlalchemy as sa

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("diagnostic_results") as batch:
        batch.add_column(sa.Column("details", sa.JSON()))


def downgrade() -> None:
    with op.batch_alter_table("diagnostic_results") as batch:
        batch.drop_column("details")
