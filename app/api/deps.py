from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import User
from app.services.auth import SESSION_COOKIE, user_for_token
from app.services.roles import is_active


def get_optional_user(
    db: Session = Depends(get_db, scope="function"),
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> User | None:
    user = user_for_token(db, token)
    return user if user is not None and is_active(user) else None


def get_current_user(user: User | None = Depends(get_optional_user)) -> User:
    if user is None:
        raise HTTPException(status_code=401, detail="Connexion requise.")
    return user


def require_roles(*roles: str):
    """Dependency factory: the signed-in user must have one of `roles` (SRS §3, role-based access control)."""

    def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Accès non autorisé pour votre rôle.")
        return user

    return dependency


def fresh_state(db: Session = Depends(get_db, scope="function")) -> None:
    """Rebuild the course catalogue and the disciplines when an administrator changed them (any process)."""
    from app.services import content, disciplines

    if content.ensure_fresh(db):
        disciplines.refresh(db)
