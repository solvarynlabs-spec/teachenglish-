"""Roles, account status, academic profile fields, terms acceptance and audit log (SRS v1.0 phase 1).

Revision ID: 0007
Revises: 0006
Create Date: 2026-11-08
"""
from alembic import op
import sqlalchemy as sa

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("role", sa.String(16), nullable=False, server_default="learner"))
        batch.add_column(sa.Column("status", sa.String(16), nullable=False, server_default="active"))
        batch.add_column(sa.Column("suspended_at", sa.DateTime(timezone=True)))
        batch.add_column(sa.Column("terms_accepted_at", sa.DateTime(timezone=True)))
    op.execute("UPDATE users SET role = 'admin' WHERE is_admin")

    with op.batch_alter_table("profiles") as batch:
        batch.add_column(sa.Column("institution", sa.String(160)))
        batch.add_column(sa.Column("faculty", sa.String(160)))
        batch.add_column(sa.Column("objectives", sa.JSON()))
        batch.add_column(sa.Column("learning_format", sa.String(16)))
        batch.add_column(sa.Column("self_level", sa.String(8)))

    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("actor_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("action", sa.String(48), nullable=False),
        sa.Column("target_type", sa.String(32), nullable=False),
        sa.Column("target_id", sa.Integer()),
        sa.Column("details", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_audit_logs_actor_id", "audit_logs", ["actor_id"])
    op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_audit_logs_created_at", table_name="audit_logs")
    op.drop_index("ix_audit_logs_actor_id", table_name="audit_logs")
    op.drop_table("audit_logs")
    with op.batch_alter_table("profiles") as batch:
        for column in ("self_level", "learning_format", "objectives", "faculty", "institution"):
            batch.drop_column(column)
    with op.batch_alter_table("users") as batch:
        for column in ("terms_accepted_at", "suspended_at", "status", "role"):
            batch.drop_column(column)
