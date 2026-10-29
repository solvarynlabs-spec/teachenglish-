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


def _resolve_path(value: str) -> Path:
    path = Path(value)
    return path if path.is_absolute() else BASE_DIR / path


def _flag(value: str | None) -> bool:
    return (value or "").strip().lower() in {"1", "true", "yes", "on"}


@lru_cache
def get_settings() -> Settings:
    db_path = _resolve_path(os.getenv("TIE_DB_PATH", "teachinenglish.db"))
    return Settings(
        app_name="TeachInEnglish",
        app_version="0.6.0",
        default_model=os.getenv("TIE_DEFAULT_MODEL", "qwen2.5:7b"),
        db_path=db_path,
        database_url=os.getenv("TIE_DATABASE_URL") or f"sqlite:///{db_path.as_posix()}",
        ollama_host=os.getenv("TIE_OLLAMA_HOST") or None,
        static_dir=BASE_DIR / "static",
        frontend_dist=_resolve_path(os.getenv("TIE_FRONTEND_DIST", "frontend/dist")),
        session_days=int(os.getenv("TIE_SESSION_DAYS", "30")),
        cookie_secure=_flag(os.getenv("TIE_COOKIE_SECURE")),
    )
