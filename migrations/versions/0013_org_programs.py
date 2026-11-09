"""Institutional programmes (SRS §3.5): org_programs.

Revision ID: 0013
Revises: 0012
Create Date: 2026-11-09
"""
from alembic import op
import sqlalchemy as sa

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "org_programs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("org_id", sa.Integer(), sa.ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("description", sa.String(600), nullable=False, server_default=""),
        sa.Column("course_ids", sa.JSON(), nullable=False),
        sa.Column("due_date", sa.Date()),
        sa.Column("archived", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_org_programs_org_id", "org_programs", ["org_id"])


def downgrade() -> None:
    op.drop_index("ix_org_programs_org_id", table_name="org_programs")
    op.drop_table("org_programs")
