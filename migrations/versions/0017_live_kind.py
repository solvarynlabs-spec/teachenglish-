"""Live session kind: course (teacher with students) or conference (teachers together).

Revision ID: 0017
Revises: 0016
Create Date: 2026-12-09
"""
from alembic import op
import sqlalchemy as sa

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("live_sessions") as batch:
        batch.add_column(sa.Column("kind", sa.String(16), nullable=False, server_default="cours"))


def downgrade() -> None:
    with op.batch_alter_table("live_sessions") as batch:
        batch.drop_column("kind")
