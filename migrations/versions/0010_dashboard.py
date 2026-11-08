"""Learner dashboard (SRS v1.0 phase 5): lesson_attempts, profiles.show_achievements.

Revision ID: 0010
Revises: 0009
Create Date: 2026-11-08
"""
from alembic import op
import sqlalchemy as sa

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "lesson_attempts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("course_id", sa.String(64), nullable=False),
        sa.Column("lesson_id", sa.String(64), nullable=False),
        sa.Column("score", sa.Integer(), nullable=False),
        sa.Column("passed", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_lesson_attempts_user_id", "lesson_attempts", ["user_id"])
    op.create_index("ix_lesson_attempts_created_at", "lesson_attempts", ["created_at"])
    with op.batch_alter_table("profiles") as batch:
        batch.add_column(sa.Column("show_achievements", sa.Boolean()))


def downgrade() -> None:
    with op.batch_alter_table("profiles") as batch:
        batch.drop_column("show_achievements")
    op.drop_index("ix_lesson_attempts_created_at", table_name="lesson_attempts")
    op.drop_index("ix_lesson_attempts_user_id", table_name="lesson_attempts")
    op.drop_table("lesson_attempts")
