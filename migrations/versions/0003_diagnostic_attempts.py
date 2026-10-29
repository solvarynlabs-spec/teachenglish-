"""Adaptive placement test: diagnostic_attempts.

Revision ID: 0003
Revises: 0002
Create Date: 2026-10-29
"""
from alembic import op
import sqlalchemy as sa

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "diagnostic_attempts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE")),
        sa.Column("state", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True)),
        sa.Column(
            "result_id", sa.Integer(), sa.ForeignKey("diagnostic_results.id", ondelete="SET NULL")
        ),
    )
    op.create_index("ix_diagnostic_attempts_user_id", "diagnostic_attempts", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_diagnostic_attempts_user_id", table_name="diagnostic_attempts")
    op.drop_table("diagnostic_attempts")
