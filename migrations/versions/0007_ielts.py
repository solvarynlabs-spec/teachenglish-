"""IELTS level check and skill agents: ielts_attempts, ielts_results, profile IELTS fields.

Revision ID: 0007
Revises: 0006
Create Date: 2026-11-04
"""
from alembic import op
import sqlalchemy as sa

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "ielts_results",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("module", sa.String(16), nullable=False),
        sa.Column("overall", sa.Float(), nullable=False),
        sa.Column("bands", sa.JSON(), nullable=False),
        sa.Column("estimated", sa.JSON(), nullable=False),
        sa.Column("feedback", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_ielts_results_user_id", "ielts_results", ["user_id"])

    op.create_table(
        "ielts_attempts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE")),
        sa.Column("module", sa.String(16), nullable=False),
        sa.Column("state", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True)),
        sa.Column("result_id", sa.Integer(), sa.ForeignKey("ielts_results.id", ondelete="SET NULL")),
    )
    op.create_index("ix_ielts_attempts_user_id", "ielts_attempts", ["user_id"])

    with op.batch_alter_table("profiles") as batch:
        batch.add_column(sa.Column("ielts_module", sa.String(16)))
        batch.add_column(sa.Column("target_band", sa.Float()))


def downgrade() -> None:
    with op.batch_alter_table("profiles") as batch:
        batch.drop_column("target_band")
        batch.drop_column("ielts_module")
    op.drop_index("ix_ielts_attempts_user_id", table_name="ielts_attempts")
    op.drop_table("ielts_attempts")
    op.drop_index("ix_ielts_results_user_id", table_name="ielts_results")
    op.drop_table("ielts_results")
