from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import User
from app.services.auth import SESSION_COOKIE, user_for_token


def get_optional_user(
    db: Session = Depends(get_db, scope="function"),
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> User | None:
    return user_for_token(db, token)


def get_current_user(user: User | None = Depends(get_optional_user)) -> User:
    if user is None:
        raise HTTPException(status_code=401, detail="Connexion requise.")
    return user
