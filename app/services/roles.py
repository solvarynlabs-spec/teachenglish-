"""Roles, account suspension and audit log (SRS §3 and §8)."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.data.profile_options import ROLES
from app.models import AuditLog, User, UserSession


def set_role(user: User, role: str) -> None:
    if role not in ROLES:
        raise ValueError(role)
    user.role = role
    user.is_admin = role == "admin"


def is_active(user: User) -> bool:
    return (user.status or "active") == "active"


def suspend(db: Session, user: User) -> None:
    """Suspend the account and sign it out everywhere."""
    user.status = "suspended"
    user.suspended_at = datetime.now(timezone.utc)
    db.execute(delete(UserSession).where(UserSession.user_id == user.id))


def reactivate(user: User) -> None:
    user.status = "active"
    user.suspended_at = None


def audit(db: Session, actor: User | None, action: str, target_type: str, target_id: int | None, **details) -> None:
    db.add(
        AuditLog(
            actor_id=actor.id if actor else None,
            action=action,
            target_type=target_type,
            target_id=target_id,
            details=details,
        )
    )
