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
    ollama_host: str | None
    static_dir: Path


def _resolve_path(value: str) -> Path:
    path = Path(value)
    return path if path.is_absolute() else BASE_DIR / path


@lru_cache
def get_settings() -> Settings:
    return Settings(
        app_name="TeachInEnglish",
        app_version="0.4.0",
        default_model=os.getenv("TIE_DEFAULT_MODEL", "qwen2.5:7b"),
        db_path=_resolve_path(os.getenv("TIE_DB_PATH", "teachinenglish.db")),
        ollama_host=os.getenv("TIE_OLLAMA_HOST") or None,
        static_dir=BASE_DIR / "static",
    )
