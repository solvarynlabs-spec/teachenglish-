"""Accounts and server-side sessions."""
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import DUMMY_HASH, hash_password, hash_token, new_session_token, verify_password
from app.models import EmailToken, User, UserSession

SESSION_COOKIE = "tie_session"

EMAIL_TOKEN_TTL = {"verify": timedelta(hours=48), "reset": timedelta(hours=1)}


class EmailAlreadyUsed(Exception):
    pass


def create_user(db: Session, email: str, password: str, display_name: str = "") -> User:
    if db.scalar(select(User.id).where(User.email == email)) is not None:
        raise EmailAlreadyUsed(email)
    user = User(email=email, password_hash=hash_password(password), display_name=display_name)
    db.add(user)
    db.flush()
    return user


def authenticate(db: Session, email: str, password: str) -> User | None:
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        verify_password(password, DUMMY_HASH)
        return None
    return user if verify_password(password, user.password_hash) else None


def as_aware(value: datetime) -> datetime:
    """SQLite returns naive datetimes even for timezone-aware columns: treat them as UTC."""
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def create_session(db: Session, user: User) -> str:
    token = new_session_token()
    now = datetime.now(timezone.utc)
    db.execute(delete(UserSession).where(UserSession.user_id == user.id, UserSession.expires_at < now))
    db.add(
        UserSession(
            token_hash=hash_token(token),
            user_id=user.id,
            created_at=now,
            expires_at=now + timedelta(days=get_settings().session_days),
        )
    )
    db.flush()
    return token


def user_for_token(db: Session, token: str | None) -> User | None:
    if not token:
        return None
    session = db.get(UserSession, hash_token(token))
    if session is None:
        return None
    if as_aware(session.expires_at) < datetime.now(timezone.utc):
        db.delete(session)
        return None
    return session.user


def delete_session(db: Session, token: str | None) -> None:
    if token:
        db.execute(delete(UserSession).where(UserSession.token_hash == hash_token(token)))


def create_email_token(db: Session, user: User, purpose: str) -> str:
    """New single-use token for `purpose`; older unused tokens of the same purpose are invalidated."""
    now = datetime.now(timezone.utc)
    db.execute(delete(EmailToken).where(EmailToken.user_id == user.id, EmailToken.purpose == purpose))
    token = new_session_token()
    db.add(
        EmailToken(
            token_hash=hash_token(token),
            user_id=user.id,
            purpose=purpose,
            created_at=now,
            expires_at=now + EMAIL_TOKEN_TTL[purpose],
        )
    )
    db.flush()
    return token


def consume_email_token(db: Session, token: str, purpose: str) -> User | None:
    record = db.get(EmailToken, hash_token(token))
    now = datetime.now(timezone.utc)
    if record is None or record.purpose != purpose or record.used_at is not None or as_aware(record.expires_at) < now:
        return None
    record.used_at = now
    return db.get(User, record.user_id)


def set_password(db: Session, user: User, password: str) -> None:
    """Change the password and revoke every open session of the user."""
    user.password_hash = hash_password(password)
    db.execute(delete(UserSession).where(UserSession.user_id == user.id))


class LoginRateLimiter:
    """In-memory limit of events per key within a time window (single-process deployments)."""

    def __init__(self, max_failures: int = 10, window_seconds: float = 15 * 60):
        self.max_failures = max_failures
        self.window = window_seconds
        self._failures: dict[str, deque[float]] = defaultdict(deque)

    def _prune(self, key: str) -> deque[float]:
        attempts = self._failures[key]
        cutoff = time.monotonic() - self.window
        while attempts and attempts[0] < cutoff:
            attempts.popleft()
        return attempts

    def blocked(self, key: str) -> bool:
        return len(self._prune(key)) >= self.max_failures

    def record_failure(self, key: str) -> None:
        self._prune(key).append(time.monotonic())

    def reset(self, key: str) -> None:
        self._failures.pop(key, None)


login_limiter = LoginRateLimiter()
# E-mails sent on request (password reset, new verification link), per address
email_limiter = LoginRateLimiter(max_failures=3, window_seconds=60 * 60)
