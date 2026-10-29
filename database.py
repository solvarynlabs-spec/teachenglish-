"""Compatibilité : le stockage SQLite est défini dans app/db.py."""
from app.db import add_message, clear_conversation, connect, get_messages, init_db  # noqa: F401
