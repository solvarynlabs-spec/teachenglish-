import sqlite3

from app.core.config import get_settings
from app.db import get_messages, run_migrations


def create_legacy_database(path):
    """Schema and data as written by the pre-Alembic prototype (database.py, v0.3)."""
    conn = sqlite3.connect(path)
    conn.execute("""
        CREATE TABLE messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id TEXT NOT NULL,
            agent_id TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.execute("CREATE INDEX idx_messages_conversation ON messages(conversation_id, id)")
    conn.executemany(
        "INSERT INTO messages (conversation_id, agent_id, role, content) VALUES (?, ?, ?, ?)",
        [("old-conv", "quiz", "user", "Bonjour"), ("old-conv", "quiz", "assistant", "Hello")],
    )
    conn.commit()
    conn.close()


def test_migrations_adopt_a_legacy_database_without_losing_messages():
    path = get_settings().db_path
    create_legacy_database(path)

    run_migrations()
    run_migrations()  # idempotent

    conn = sqlite3.connect(path)
    columns = [row[1] for row in conn.execute("PRAGMA table_info(messages)")]
    tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    version = conn.execute("SELECT version_num FROM alembic_version").fetchone()[0]
    conn.close()

    assert "user_id" in columns
    assert {"users", "sessions", "profiles", "diagnostic_results", "diagnostic_attempts", "organizations", "memberships", "invitations", "org_terms", "email_tokens", "direct_messages", "calendar_events", "audit_logs", "ai_interactions", "lesson_attempts", "course_contents", "platform_settings", "disciplines", "ai_feedback_reports", "notifications", "org_programs", "live_sessions", "live_session_attendees", "live_session_invites", "payments"} <= tables
    assert version == "0018"
    assert [m["content"] for m in get_messages("old-conv")] == ["Bonjour", "Hello"]


def test_legacy_guest_conversation_keeps_working(client, fake_llm):
    # The `client` fixture already migrated a fresh DB; add a legacy-style guest row.
    conn = sqlite3.connect(get_settings().db_path)
    conn.execute(
        "INSERT INTO messages (conversation_id, agent_id, role, content) VALUES ('g1', 'quiz', 'user', 'Avant')"
    )
    conn.commit()
    conn.close()
    data = client.post("/api/chat", json={"agent_id": "quiz", "message": "Après", "conversation_id": "g1"}).json()
    assert data["conversation_id"] == "g1"
    assert [m["content"] for m in fake_llm.calls[-1]["messages"][1:]] == ["Avant", "Après"]
