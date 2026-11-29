"""Live classes: audience (platform / organization / invited) and invitations of chosen people.

Revision ID: 0015
Revises: 0014
Create Date: 2026-11-29
"""
from alembic import op
import sqlalchemy as sa

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("live_sessions") as batch:
        batch.add_column(sa.Column("audience", sa.String(16), nullable=False, server_default="platform"))
    op.execute("UPDATE live_sessions SET audience = 'organization' WHERE org_id IS NOT NULL")
    op.create_table(
        "live_session_invites",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("session_id", sa.Integer(), sa.ForeignKey("live_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("session_id", "user_id", name="uq_live_invite"),
    )
    op.create_index("ix_live_session_invites_session_id", "live_session_invites", ["session_id"])
    op.create_index("ix_live_session_invites_user_id", "live_session_invites", ["user_id"])


def downgrade() -> None:
    op.drop_table("live_session_invites")
    with op.batch_alter_table("live_sessions") as batch:
        batch.drop_column("audience")
