"""Application settings, read from environment variables (and an optional .env file)."""
import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]

load_dotenv(BASE_DIR / ".env")


@dataclass(frozen=True)
class Settings:
    app_name: str
    app_version: str
    default_model: str
    db_path: Path
    database_url: str
    ollama_host: str | None
    static_dir: Path
    frontend_dist: Path
    session_days: int
    cookie_secure: bool
    # Remote Ollama (GPU server behind a reverse proxy)
    ollama_api_key: str | None
    ollama_timeout: float
    # Links in e-mails
    public_url: str
    # SMTP (no host = e-mails are written to the log instead of being sent)
    smtp_host: str | None
    smtp_port: int
    smtp_user: str | None
    smtp_password: str | None
    smtp_from: str
    smtp_starttls: bool
    smtp_ssl: bool
    # Recipient of the public contact / quote form (defaults to the sender address)
    contact_email: str | None
    # Daily message quota for visitors without an account (per IP)
    guest_daily_messages: int
    # Retention (days) and automatic purge period (hours, 0 = never in-process)
    guest_retention_days: int
    attempt_retention_days: int
    purge_interval_hours: float
    # Logging: "text" or "json"
    log_format: str
    log_level: str
    # Connexion avec Google (OAuth) : désactivée tant que l'identifiant et le secret ne sont pas définis
    google_client_id: str | None = None
    google_client_secret: str | None = None
    # Fournisseur de l'IA : « ollama » (serveur local ou GPU) ou « openai » (API compatible OpenAI : Groq, OpenRouter…)
    llm_provider: str = "ollama"
    llm_base_url: str = "https://api.groq.com/openai/v1"
    llm_api_key: str | None = None
    # Paiement en ligne SofizPay (carte CIB / Edahabia) : désactivé tant que le compte marchand n'est pas défini
    sofizpay_account: str | None = None
    sofizpay_sandbox: bool = False


def _resolve_path(value: str) -> Path:
    path = Path(value)
    return path if path.is_absolute() else BASE_DIR / path


def _flag(value: str | None) -> bool:
    return (value or "").strip().lower() in {"1", "true", "yes", "on"}



def normalize_database_url(url: str | None) -> str | None:
    """Accepte l’adresse telle que la donnent Neon, Render ou Supabase (postgres:// ou postgresql://) :
    SQLAlchemy a besoin du pilote psycopg 3 explicite."""
    if not url:
        return None
    url = url.strip()
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url

@lru_cache
def get_settings() -> Settings:
    db_path = _resolve_path(os.getenv("TIE_DB_PATH", "teachinenglish.db"))
    return Settings(
        app_name="TeachInEnglish",
        app_version="1.0.0",
        default_model=os.getenv("TIE_DEFAULT_MODEL", "qwen2.5:7b"),
        db_path=db_path,
        database_url=normalize_database_url(os.getenv("TIE_DATABASE_URL")) or f"sqlite:///{db_path.as_posix()}",
        ollama_host=os.getenv("TIE_OLLAMA_HOST") or None,
        static_dir=BASE_DIR / "static",
        frontend_dist=_resolve_path(os.getenv("TIE_FRONTEND_DIST", "frontend/dist")),
        session_days=int(os.getenv("TIE_SESSION_DAYS", "30")),
        cookie_secure=_flag(os.getenv("TIE_COOKIE_SECURE")),
        ollama_api_key=os.getenv("TIE_OLLAMA_API_KEY") or None,
        ollama_timeout=float(os.getenv("TIE_OLLAMA_TIMEOUT", "180")),
        public_url=os.getenv("TIE_PUBLIC_URL", "http://127.0.0.1:8000").rstrip("/"),
        smtp_host=os.getenv("TIE_SMTP_HOST") or None,
        smtp_port=int(os.getenv("TIE_SMTP_PORT", "587")),
        smtp_user=os.getenv("TIE_SMTP_USER") or None,
        smtp_password=os.getenv("TIE_SMTP_PASSWORD") or None,
        smtp_from=os.getenv("TIE_SMTP_FROM", "TeachInEnglish <no-reply@teachinenglish.local>"),
        smtp_starttls=_flag(os.getenv("TIE_SMTP_STARTTLS", "true")),
        smtp_ssl=_flag(os.getenv("TIE_SMTP_SSL")),
        contact_email=os.getenv("TIE_CONTACT_EMAIL") or None,
        guest_daily_messages=int(os.getenv("TIE_GUEST_DAILY_MESSAGES", "10")),
        guest_retention_days=int(os.getenv("TIE_GUEST_RETENTION_DAYS", "30")),
        attempt_retention_days=int(os.getenv("TIE_ATTEMPT_RETENTION_DAYS", "30")),
        purge_interval_hours=float(os.getenv("TIE_PURGE_INTERVAL_HOURS", "24")),
        log_format=os.getenv("TIE_LOG_FORMAT", "text").lower(),
        log_level=os.getenv("TIE_LOG_LEVEL", "INFO").upper(),
        google_client_id=os.getenv("TIE_GOOGLE_CLIENT_ID") or None,
        google_client_secret=os.getenv("TIE_GOOGLE_CLIENT_SECRET") or None,
        llm_provider=(os.getenv("TIE_LLM_PROVIDER") or "ollama").strip().lower(),
        llm_base_url=(os.getenv("TIE_LLM_BASE_URL") or "https://api.groq.com/openai/v1").rstrip("/"),
        llm_api_key=os.getenv("TIE_LLM_API_KEY") or None,
        sofizpay_account=(os.getenv("TIE_SOFIZPAY_ACCOUNT") or "").strip() or None,
        sofizpay_sandbox=_flag(os.getenv("TIE_SOFIZPAY_SANDBOX")),
    )
