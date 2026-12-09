"""Roles, account suspension and audit log (SRS §3 and §8)."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select, delete
from sqlalchemy.orm import Session

from app.data.profile_options import ROLES
from app.models import AuditLog, User, UserSession


def set_role(user: User, role: str) -> None:
    if role not in ROLES:
        raise ValueError(role)
    user.role = role
    user.is_admin = role == "admin"


SIGNUP_ROLES = ("etudiant", "professeur", "administrateur")


def apply_signup_role(db: Session, user: User, choice: str | None) -> None:
    """Rôle choisi à l'inscription : Étudiant et Professeur tout de suite ; Administrateur sur validation.

    Un administrateur ne peut pas se déclarer lui-même : le compte est créé en apprenant et une demande
    est envoyée aux administrateurs, qui l'acceptent ou la refusent (Administration › Comptes).
    """
    from app.services.notifications import notify

    if choice == "professeur":
        set_role(user, "instructor")
        audit(db, user, "user.signup_role", "user", user.id, role="instructor")
    elif choice == "administrateur":
        user.requested_role = "admin"
        audit(db, user, "user.role_request", "user", user.id, requested="admin")
        for admin in db.scalars(select(User).where(User.role == "admin", User.status == "active")):
            notify(
                db,
                admin,
                "announcement",
                "Demande de rôle administrateur",
                f"{user.display_name or user.email} ({user.email}) demande le rôle administrateur. "
                "Acceptez ou refusez dans Administration › Comptes.",
                "/admin",
                dedup=f"role-request:{user.id}",
            )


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
