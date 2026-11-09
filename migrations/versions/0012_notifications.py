"""Notifications and reminders (SRS §4.12): notifications, profiles.notification_prefs.

Revision ID: 0012
Revises: 0011
Create Date: 2026-11-09
"""
from alembic import op
import sqlalchemy as sa

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(24), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("body", sa.String(500), nullable=False, server_default=""),
        sa.Column("link", sa.String(200), nullable=False, server_default=""),
        sa.Column("dedup_key", sa.String(120)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("read_at", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("user_id", "dedup_key", name="uq_notifications_dedup"),
    )
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"])
    op.create_index("ix_notifications_created_at", "notifications", ["created_at"])
    with op.batch_alter_table("profiles") as batch:
        batch.add_column(sa.Column("notification_prefs", sa.JSON()))


def downgrade() -> None:
    with op.batch_alter_table("profiles") as batch:
        batch.drop_column("notification_prefs")
    op.drop_index("ix_notifications_created_at", table_name="notifications")
    op.drop_index("ix_notifications_user_id", table_name="notifications")
    op.drop_table("notifications")
