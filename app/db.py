"""Database access: SQLAlchemy engine/sessions, migrations and the conversation store."""
from collections.abc import Iterator
from contextlib import contextmanager
from functools import lru_cache

from sqlalchemy import Engine, create_engine, delete, event, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import BASE_DIR, get_settings
from app.models import Message


@lru_cache
def _engine_for(url: str) -> Engine:
    connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
    engine = create_engine(url, connect_args=connect_args)
    if url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def _enable_foreign_keys(dbapi_connection, _record):
            dbapi_connection.execute("PRAGMA foreign_keys=ON")
    return engine


def get_engine() -> Engine:
    return _engine_for(get_settings().database_url)


@lru_cache
def _session_factory(url: str) -> sessionmaker[Session]:
    return sessionmaker(bind=_engine_for(url), expire_on_commit=False)


@contextmanager
def session_scope() -> Iterator[Session]:
    session = _session_factory(get_settings().database_url)()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def get_db() -> Iterator[Session]:
    """FastAPI dependency: one session per request, committed on success."""
    with session_scope() as session:
        yield session


def run_migrations() -> None:
    """Bring the schema to the latest Alembic revision (also adopts pre-Alembic databases)."""
    from alembic import command
    from alembic.config import Config

    config = Config()
    config.set_main_option("script_location", str(BASE_DIR / "migrations"))
    config.set_main_option("sqlalchemy.url", get_settings().database_url)
    command.upgrade(config, "head")


def init_db() -> None:
    run_migrations()


# ---------- Conversation store ----------

def conversation_owner(conversation_id: str) -> tuple[bool, int | None]:
    """(exists, user_id) for a conversation; user_id is None for guest conversations."""
    with session_scope() as session:
        row = session.execute(
            select(Message.user_id).where(Message.conversation_id == conversation_id).limit(1)
        ).first()
    return (row is not None, row[0] if row else None)


def get_messages(conversation_id: str, limit: int = 12):
    with session_scope() as session:
        rows = session.scalars(
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.id.desc())
            .limit(limit)
        ).all()
        return [
            {"agent_id": row.agent_id, "role": row.role, "content": row.content}
            for row in reversed(rows)
        ]


def add_message(conversation_id: str, agent_id: str, role: str, content: str, user_id: int | None = None):
    with session_scope() as session:
        session.add(
            Message(
                conversation_id=conversation_id,
                agent_id=agent_id,
                role=role,
                content=content,
                user_id=user_id,
            )
        )


def clear_conversation(conversation_id: str, user_id: int | None = None):
    """Delete a conversation, but only the messages owned by `user_id` (None = guest messages)."""
    owner = Message.user_id.is_(None) if user_id is None else Message.user_id == user_id
    with session_scope() as session:
        session.execute(delete(Message).where(Message.conversation_id == conversation_id, owner))


def connect():
    """Raw DB-API connection (kept for backward compatibility)."""
    return get_engine().raw_connection()
