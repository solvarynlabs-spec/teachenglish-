"""Administration (SRS v1.0 phase 6): content management, settings, disciplines, AI reports, user quotas.

Revision ID: 0011
Revises: 0010
Create Date: 2026-11-08
"""
from alembic import op
import sqlalchemy as sa

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "course_contents",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("draft", sa.JSON()),
        sa.Column("published", sa.JSON()),
        sa.Column("archived", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("validated_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("validated_at", sa.DateTime(timezone=True)),
    )
    op.create_table(
        "platform_settings",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("value", sa.JSON()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
    )
    op.create_table(
        "disciplines",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("label", sa.String(80), nullable=False),
        sa.Column("description", sa.String(300), nullable=False, server_default=""),
        sa.Column("active", sa.Boolean(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "ai_feedback_reports",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("source", sa.String(24), nullable=False),
        sa.Column("agent_id", sa.String(32)),
        sa.Column("excerpt", sa.Text(), nullable=False),
        sa.Column("reason", sa.String(24), nullable=False),
        sa.Column("comment", sa.String(1000), nullable=False, server_default=""),
        sa.Column("status", sa.String(16), nullable=False, server_default="open"),
        sa.Column("resolution_note", sa.String(500), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True)),
        sa.Column("resolved_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
    )
    op.create_index("ix_ai_feedback_reports_user_id", "ai_feedback_reports", ["user_id"])
    op.create_index("ix_ai_feedback_reports_created_at", "ai_feedback_reports", ["created_at"])
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("daily_limit_override", sa.Integer()))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_column("daily_limit_override")
    op.drop_index("ix_ai_feedback_reports_created_at", table_name="ai_feedback_reports")
    op.drop_index("ix_ai_feedback_reports_user_id", table_name="ai_feedback_reports")
    op.drop_table("ai_feedback_reports")
    op.drop_table("disciplines")
    op.drop_table("platform_settings")
    op.drop_table("course_contents")
