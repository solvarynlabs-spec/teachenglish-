"""Role requested at sign-up, pending approval by an administrator.

Revision ID: 0016
Revises: 0015
Create Date: 2026-12-09
"""
from alembic import op
import sqlalchemy as sa

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("requested_role", sa.String(16)))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_column("requested_role")
