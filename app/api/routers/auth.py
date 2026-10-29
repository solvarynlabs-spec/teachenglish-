from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.db import get_db
from app.models import User
from app.schemas.auth import LoginRequest, RegisterRequest, UserOut
from app.services.auth import (
    SESSION_COOKIE,
    EmailAlreadyUsed,
    authenticate,
    create_session,
    create_user,
    delete_session,
    login_limiter,
)

router = APIRouter(prefix="/api/auth")


def user_out(user: User) -> UserOut:
    return UserOut(id=user.id, email=user.email, display_name=user.display_name, created_at=user.created_at)


def _set_session_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=settings.session_days * 24 * 3600,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )


@router.post("/register", response_model=UserOut, status_code=201)
def register(payload: RegisterRequest, response: Response, db: Session = Depends(get_db)):
    try:
        user = create_user(db, payload.email, payload.password, payload.display_name)
    except EmailAlreadyUsed:
        raise HTTPException(status_code=409, detail="Un compte existe déjà avec cette adresse e-mail.")
    _set_session_cookie(response, create_session(db, user))
    return user_out(user)


@router.post("/login", response_model=UserOut)
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    if login_limiter.blocked(payload.email):
        raise HTTPException(status_code=429, detail="Trop de tentatives. Réessayez dans quelques minutes.")
    user = authenticate(db, payload.email, payload.password)
    if user is None:
        login_limiter.record_failure(payload.email)
        raise HTTPException(status_code=401, detail="E-mail ou mot de passe incorrect.")
    login_limiter.reset(payload.email)
    _set_session_cookie(response, create_session(db, user))
    return user_out(user)


@router.post("/logout", status_code=204)
def logout(
    response: Response,
    db: Session = Depends(get_db),
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
):
    delete_session(db, token)
    response.delete_cookie(SESSION_COOKIE, path="/")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user_out(user)
