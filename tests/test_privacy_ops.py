import json
import sqlite3
from datetime import datetime, timedelta, timezone

from app.core.config import get_settings
from app.db import session_scope
from app.services.privacy import purge_expired

from .conftest import register

DIAGNOSTIC = {
    "score": 63,
    "cefr": "B1",
    "skill_scores": {"amphi": 100},
    "strengths": ["amphi"],
    "weaknesses": ["vocab"],
    "roadmap": [],
}


def db():
    return sqlite3.connect(get_settings().db_path)


# ---------- Export ----------

def test_export_contains_all_personal_data(client):
    register(client)
    client.put("/api/me/profile", json={"domain": "physique"})
    client.post("/api/me/diagnostics", json=DIAGNOSTIC)
    client.post("/api/chat", json={"agent_id": "quiz", "message": "Bonjour"})
    client.post("/api/org", json={"name": "Université"})

    response = client.get("/api/me/export")
    assert response.status_code == 200
    assert "attachment" in response.headers["content-disposition"]
    assert response.headers["cache-control"] == "no-store"
    data = json.loads(response.content)
    assert data["account"]["email"] == "prof@univ.dz"
    assert "password_hash" not in json.dumps(data)
    assert data["profile"]["domain"] == "physique"
    assert data["organization"] == {**data["organization"], "name": "Université", "role": "admin"}
    assert [d["cefr"] for d in data["diagnostics"]] == ["B1"]
    assert [m["content"] for m in data["messages"]] == ["Bonjour", "Fake reply."]


def test_export_requires_login(client):
    assert client.get("/api/me/export").status_code == 401


# ---------- Suppression du compte ----------

def test_delete_account_removes_everything(client, other_client):
    register(client)
    client.post("/api/me/diagnostics", json=DIAGNOSTIC)
    conv = client.post("/api/chat", json={"agent_id": "quiz", "message": "Secret"}).json()["conversation_id"]
    client.post("/api/diagnostic/attempts")
    register(other_client, email="doc@univ.dz")

    assert client.request("DELETE", "/api/me", json={"password": "faux"}).status_code == 400
    response = client.request("DELETE", "/api/me", json={"password": "motdepasse123"})
    assert response.status_code == 204
    assert client.get("/api/auth/me").status_code == 401

    conn = db()
    counts = {
        table: conn.execute(f"SELECT count(*) FROM {table}").fetchone()[0]
        for table in ("users", "sessions", "profiles", "diagnostic_results", "diagnostic_attempts", "email_tokens")
    }
    leftover = conn.execute("SELECT count(*) FROM messages WHERE conversation_id = ?", (conv,)).fetchone()[0]
    conn.close()
    # Only the other account (and its session / verification token) remains.
    assert counts == {"users": 1, "sessions": 1, "profiles": 0, "diagnostic_results": 0, "diagnostic_attempts": 0, "email_tokens": 1}
    assert leftover == 0
    # The e-mail address can be used again.
    assert client.post("/api/auth/register", json={"email": "prof@univ.dz", "password": "motdepasse123", "accept_terms": True}).status_code == 201


def test_last_admin_must_hand_over_before_deleting(client, other_client):
    register(client)
    client.post("/api/org", json={"name": "Université"})
    token = client.post("/api/org/invitations", json={}).json()["link"].rsplit("/", 1)[1]
    register(other_client, email="doc@univ.dz")
    other_client.post(f"/api/invitations/{token}/accept")

    response = client.request("DELETE", "/api/me", json={"password": "motdepasse123"})
    assert response.status_code == 409
    assert client.get("/api/auth/me").status_code == 200


def test_sole_member_deleting_account_removes_the_org(client):
    register(client)
    client.post("/api/org", json={"name": "Université"})
    assert client.request("DELETE", "/api/me", json={"password": "motdepasse123"}).status_code == 204
    conn = db()
    assert conn.execute("SELECT count(*) FROM organizations").fetchone()[0] == 0
    conn.close()


# ---------- Conservation ----------

def test_purge_removes_only_expired_data(client):
    register(client)  # user messages and a fresh session must survive
    client.post("/api/chat", json={"agent_id": "quiz", "message": "Compte"})
    client.post("/api/diagnostic/attempts")
    conn = db()
    old = (datetime.now(timezone.utc) - timedelta(days=45)).strftime("%Y-%m-%d %H:%M:%S")
    conn.executemany(
        "INSERT INTO messages (conversation_id, agent_id, role, content, created_at) VALUES (?, 'quiz', 'user', ?, ?)",
        [("old-guest", "ancien", old), ("new-guest", "récent", datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"))],
    )
    conn.execute("UPDATE diagnostic_attempts SET created_at = ?", (old,))
    conn.execute(
        "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES ('x' , 1, ?, ?)", (old, old)
    )
    conn.commit()
    conn.close()

    with session_scope() as session:
        counts = purge_expired(session)
    assert counts["guest_messages"] == 1
    assert counts["diagnostic_attempts"] == 1
    assert counts["sessions"] == 1

    conn = db()
    remaining = {row[0] for row in conn.execute("SELECT conversation_id FROM messages")}
    conn.close()
    assert "old-guest" not in remaining and "new-guest" in remaining
    assert client.get("/api/auth/me").status_code == 200
    assert len(remaining) == 2  # new guest + the account's conversation


def test_cli_purge(client, capsys):
    from app.cli import main

    main(["purge"])
    assert "guest_messages" in capsys.readouterr().out


# ---------- Exploitation ----------

def test_probes(client):
    assert client.get("/healthz").json() == {"status": "ok"}
    ready = client.get("/readyz")
    assert ready.status_code == 200
    assert ready.json()["checks"] == {"database": "ok", "ollama": "ok"}


def test_readiness_reports_ollama_without_failing(client, fake_llm):
    fake_llm.fail_list = True
    ready = client.get("/readyz")
    assert ready.status_code == 200 and ready.json()["checks"]["ollama"].startswith("unreachable")


def test_request_id_and_security_headers(client):
    response = client.get("/api/agents", headers={"X-Request-ID": "abc-123"})
    assert response.headers["x-request-id"] == "abc-123"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert "frame-ancestors 'none'" in response.headers["content-security-policy"]
    generated = client.get("/api/agents").headers["x-request-id"]
    assert generated and generated != "abc-123"
    # Swagger UI loads its assets from a CDN: no CSP there.
    assert "content-security-policy" not in client.get("/docs").headers


def test_streaming_still_works_through_middleware(client):
    response = client.post("/api/chat/stream", json={"agent_id": "quiz", "message": "Hi"})
    assert response.status_code == 200 and '"type": "done"' in response.text


def test_json_logging(client, monkeypatch, capsys):
    import logging

    from app.core.observability import configure_logging

    monkeypatch.setenv("TIE_LOG_FORMAT", "json")
    get_settings.cache_clear()
    configure_logging(get_settings())
    client.get("/api/agents", headers={"X-Request-ID": "log-test"})
    lines = [json.loads(line) for line in capsys.readouterr().out.splitlines() if line.startswith("{")]
    access = [line for line in lines if line.get("path") == "/api/agents"]
    assert access and access[-1]["status"] == 200 and access[-1]["request_id"] == "log-test"
    logging.getLogger("teachinenglish").handlers.clear()
