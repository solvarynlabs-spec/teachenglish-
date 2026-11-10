"""Connexion avec un compte Google (OpenID Connect, flux « authorization code » côté serveur).

Le navigateur est redirigé vers Google ; Google renvoie un code à `/api/auth/google/callback` ; le serveur
l'échange directement auprès de Google (HTTPS) contre un jeton d'identité, dont il vérifie l'émetteur,
le destinataire (notre client), l'expiration et l'adresse e-mail confirmée. Aucune bibliothèque externe.
"""

import base64
import json
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models import User

AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
ISSUERS = {"accounts.google.com", "https://accounts.google.com"}
STATE_COOKIE = "tie_google_state"


class GoogleAuthError(Exception):
    """Échec de la connexion Google (message destiné aux journaux, pas à l'utilisateur)."""


@dataclass(frozen=True)
class GoogleIdentity:
    sub: str
    email: str
    name: str


def is_configured() -> bool:
    settings = get_settings()
    return bool(settings.google_client_id and settings.google_client_secret)


def redirect_uri() -> str:
    return f"{get_settings().public_url}/api/auth/google/callback"


def new_state() -> str:
    return secrets.token_urlsafe(24)


def authorization_url(state: str) -> str:
    params = {
        "client_id": get_settings().google_client_id,
        "redirect_uri": redirect_uri(),
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "prompt": "select_account",
    }
    return f"{AUTHORIZE_URL}?{urllib.parse.urlencode(params)}"


def exchange_code(code: str) -> dict:
    """Échange le code contre les jetons Google (requête directe serveur → Google)."""
    settings = get_settings()
    body = urllib.parse.urlencode(
        {
            "code": code,
            "client_id": settings.google_client_id,
            "client_secret": settings.google_client_secret,
            "redirect_uri": redirect_uri(),
            "grant_type": "authorization_code",
        }
    ).encode()
    request = urllib.request.Request(TOKEN_URL, data=body, headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return json.loads(response.read())
    except (urllib.error.URLError, ValueError) as exc:
        raise GoogleAuthError(f"échange du code refusé : {exc}") from exc


def _claims(id_token: str) -> dict:
    try:
        payload = id_token.split(".")[1]
        return json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
    except (IndexError, ValueError) as exc:
        raise GoogleAuthError("jeton d'identité illisible") from exc


def identity_from_tokens(tokens: dict) -> GoogleIdentity:
    """Vérifie le jeton d'identité reçu directement de Google (OpenID Connect §3.1.3.7)."""
    claims = _claims(tokens.get("id_token") or "")
    if claims.get("iss") not in ISSUERS:
        raise GoogleAuthError("émetteur inattendu")
    audience = claims.get("aud")
    if get_settings().google_client_id not in (audience if isinstance(audience, list) else [audience]):
        raise GoogleAuthError("jeton destiné à un autre client")
    if float(claims.get("exp", 0)) < time.time():
        raise GoogleAuthError("jeton expiré")
    email = str(claims.get("email") or "").strip().lower()
    if not email or claims.get("email_verified") not in (True, "true"):
        raise GoogleAuthError("adresse e-mail non confirmée par Google")
    return GoogleIdentity(sub=str(claims.get("sub", "")), email=email, name=str(claims.get("name") or "")[:80])


def user_for_identity(db: Session, identity: GoogleIdentity) -> tuple[User, bool]:
    """Compte existant (même adresse e-mail) ou nouveau compte. Renvoie (utilisateur, créé ?)."""
    now = datetime.now(timezone.utc)
    user = db.scalar(select(User).where(User.email == identity.email))
    if user is not None:
        if user.email_verified_at is None:
            user.email_verified_at = now  # Google a confirmé l'adresse
        return user, False
    user = User(
        email=identity.email,
        # Mot de passe aléatoire inutilisable : l'utilisateur pourra en définir un via « mot de passe oublié ».
        password_hash=hash_password(secrets.token_urlsafe(32)),
        display_name=identity.name,
        email_verified_at=now,
        terms_accepted_at=now,  # le bouton Google affiche l'acceptation des conditions
    )
    db.add(user)
    db.flush()
    return user, True


def safe_next(value: str | None) -> str:
    """Chemin interne uniquement (pas de redirection ouverte vers un autre site)."""
    if value and value.startswith("/") and not value.startswith("//") and "\\" not in value:
        return value
    return "/tableau-de-bord"
