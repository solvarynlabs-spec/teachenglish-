from datetime import datetime, timezone

import logging
import urllib.parse

from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, HTTPException, Response
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.security import verify_password
from app.db import get_db
from app.models import User
from app.schemas.auth import (
    ChangePasswordRequest,
    EmailRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenRequest,
    UserOut,
)
from app.services.auth import (
    SESSION_COOKIE,
    EmailAlreadyUsed,
    authenticate,
    consume_email_token,
    create_email_token,
    create_session,
    create_user,
    delete_session,
    email_limiter,
    login_limiter,
    set_password,
)
from app.services import google_auth
from app.services.roles import SIGNUP_ROLES, apply_signup_role, audit, is_active
from app.services.email import reset_email, send_email, verification_email

router = APIRouter(prefix="/api/auth")
logger = logging.getLogger("teachinenglish.auth")


def user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        display_name=user.display_name,
        created_at=user.created_at,
        email_verified=user.email_verified_at is not None,
        is_admin=bool(user.is_admin),
        role=user.role or "learner",
        plan=user.plan or "free",
    )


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


def _queue_verification(db: Session, user: User, background: BackgroundTasks) -> None:
    token = create_email_token(db, user, "verify")
    link = f"{get_settings().public_url}/verifier-email?token={token}"
    background.add_task(send_email, user.email, *verification_email(user.display_name or user.email, link))


@router.post("/register", response_model=UserOut, status_code=201)
def register(
    payload: RegisterRequest, response: Response, background: BackgroundTasks, db: Session = Depends(get_db, scope="function")
):
    if not payload.accept_terms:
        raise HTTPException(
            status_code=422,
            detail="Vous devez accepter les conditions d’utilisation et la politique de confidentialité.",
        )
    try:
        user = create_user(db, payload.email, payload.password, payload.display_name)
    except EmailAlreadyUsed:
        raise HTTPException(status_code=409, detail="Un compte existe déjà avec cette adresse e-mail.")
    user.terms_accepted_at = datetime.now(timezone.utc)
    apply_signup_role(db, user, payload.signup_role)
    _set_session_cookie(response, create_session(db, user))
    _queue_verification(db, user, background)
    return user_out(user)


@router.post("/login", response_model=UserOut)
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db, scope="function")):
    if login_limiter.blocked(payload.email):
        raise HTTPException(status_code=429, detail="Trop de tentatives. Réessayez dans quelques minutes.")
    user = authenticate(db, payload.email, payload.password)
    if user is None:
        login_limiter.record_failure(payload.email)
        raise HTTPException(status_code=401, detail="E-mail ou mot de passe incorrect.")
    login_limiter.reset(payload.email)
    if not is_active(user):
        raise HTTPException(status_code=403, detail="Ce compte est suspendu. Contactez l’administration de la plateforme.")
    _set_session_cookie(response, create_session(db, user))
    return user_out(user)


@router.post("/logout", status_code=204)
def logout(
    response: Response,
    db: Session = Depends(get_db, scope="function"),
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
):
    delete_session(db, token)
    response.delete_cookie(SESSION_COOKIE, path="/")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user_out(user)


# ---------- Connexion avec Google ----------


@router.get("/providers")
def providers():
    """Méthodes de connexion disponibles (le bouton Google n'apparaît que si Google est configuré)."""
    return {"google": google_auth.is_configured()}


@router.get("/google/start")
def google_start(next: str | None = None, role: str | None = None):
    if not google_auth.is_configured():
        raise HTTPException(status_code=404, detail="La connexion avec Google n’est pas activée.")
    state = google_auth.new_state()
    response = RedirectResponse(google_auth.authorization_url(state), status_code=302)
    response.set_cookie(
        google_auth.STATE_COOKIE,
        urllib.parse.urlencode(
            {"state": state, "next": google_auth.safe_next(next), "role": role if role in SIGNUP_ROLES else "etudiant"}
        ),
        max_age=600,
        httponly=True,
        secure=get_settings().cookie_secure,
        samesite="lax",
        path="/api/auth/google",
    )
    return response


def _google_failure(reason: str) -> RedirectResponse:
    response = RedirectResponse(f"/?google={reason}", status_code=302)
    response.delete_cookie(google_auth.STATE_COOKIE, path="/api/auth/google")
    return response


@router.get("/google/callback")
def google_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db, scope="function"),
    saved: str | None = Cookie(default=None, alias=google_auth.STATE_COOKIE),
):
    if not google_auth.is_configured():
        raise HTTPException(status_code=404, detail="La connexion avec Google n’est pas activée.")
    if error:
        return _google_failure("annule")
    expected = dict(urllib.parse.parse_qsl(saved or ""))
    if not code or not state or not expected.get("state") or state != expected["state"]:
        return _google_failure("erreur")
    try:
        identity = google_auth.identity_from_tokens(google_auth.exchange_code(code))
    except google_auth.GoogleAuthError as exc:
        logger.warning("Connexion Google refusée : %s", exc)
        return _google_failure("erreur")
    user, created = google_auth.user_for_identity(db, identity)
    if not is_active(user):
        return _google_failure("suspendu")
    if created:
        audit(db, user, "user.register_google", "user", user.id)
        apply_signup_role(db, user, expected.get("role"))
    response = RedirectResponse(google_auth.safe_next(expected.get("next")), status_code=302)
    _set_session_cookie(response, create_session(db, user))
    response.delete_cookie(google_auth.STATE_COOKIE, path="/api/auth/google")
    return response


# ---------- Vérification de l'adresse e-mail ----------

@router.post("/verify-email", response_model=UserOut)
def verify_email(payload: TokenRequest, db: Session = Depends(get_db, scope="function")):
    user = consume_email_token(db, payload.token, "verify")
    if user is None:
        raise HTTPException(status_code=400, detail="Lien de vérification invalide ou expiré.")
    if user.email_verified_at is None:
        user.email_verified_at = datetime.now(timezone.utc)
    return user_out(user)


@router.post("/verify-email/resend", status_code=202)
def resend_verification(
    background: BackgroundTasks, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")
):
    if user.email_verified_at is not None:
        return {"status": "already_verified"}
    if email_limiter.blocked(f"verify:{user.email}"):
        raise HTTPException(status_code=429, detail="Trop d'envois. Réessayez dans une heure.")
    email_limiter.record_failure(f"verify:{user.email}")
    _queue_verification(db, user, background)
    return {"status": "sent"}


# ---------- Mot de passe ----------

@router.post("/password/forgot", status_code=202)
def forgot_password(payload: EmailRequest, background: BackgroundTasks, db: Session = Depends(get_db, scope="function")):
    """Always the same answer, whether or not the address has an account."""
    key = f"reset:{payload.email}"
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is not None and not email_limiter.blocked(key):
        email_limiter.record_failure(key)
        token = create_email_token(db, user, "reset")
        link = f"{get_settings().public_url}/reinitialiser-mot-de-passe?token={token}"
        background.add_task(send_email, user.email, *reset_email(user.display_name or user.email, link))
    return {"status": "sent", "detail": "Si un compte existe pour cette adresse, un e-mail vient d'être envoyé."}


@router.post("/password/reset", status_code=204)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db, scope="function")):
    user = consume_email_token(db, payload.token, "reset")
    if user is None:
        raise HTTPException(status_code=400, detail="Lien de réinitialisation invalide ou expiré.")
    set_password(db, user, payload.password)
    # The link proved access to the mailbox: the address is verified too.
    if user.email_verified_at is None:
        user.email_verified_at = datetime.now(timezone.utc)
    login_limiter.reset(user.email)


@router.put("/password", status_code=204)
def change_password(
    payload: ChangePasswordRequest,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db, scope="function"),
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Mot de passe actuel incorrect.")
    set_password(db, user, payload.new_password)
    # Every other session is revoked; keep this browser signed in with a fresh session.
    _set_session_cookie(response, create_session(db, user))
