"""Small SQLite conversation store for local development."""
import sqlite3

from app.core.config import get_settings


def connect():
    conn = sqlite3.connect(get_settings().db_path)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with connect() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id TEXT NOT NULL,
                agent_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_messages_conversation
            ON messages(conversation_id, id)
        """)

def get_messages(conversation_id: str, limit: int = 12):
    with connect() as conn:
        rows = conn.execute(
            """SELECT agent_id, role, content FROM messages
               WHERE conversation_id = ? ORDER BY id DESC LIMIT ?""",
            (conversation_id, limit),
        ).fetchall()
    return [dict(row) for row in reversed(rows)]

def add_message(conversation_id: str, agent_id: str, role: str, content: str):
    with connect() as conn:
        conn.execute(
            """INSERT INTO messages (conversation_id, agent_id, role, content)
               VALUES (?, ?, ?, ?)""",
            (conversation_id, agent_id, role, content),
        )

def clear_conversation(conversation_id: str):
    with connect() as conn:
        conn.execute("DELETE FROM messages WHERE conversation_id = ?", (conversation_id,))
