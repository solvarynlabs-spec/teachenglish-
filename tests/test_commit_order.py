"""Regression: the database transaction must be committed BEFORE the response is sent.

Otherwise a browser that fires several requests right after sign-up (as the React app does)
receives the session cookie before the session row exists, and gets 401 « Connexion requise ».
"""
import asyncio
import json
import sqlite3

from app.core.config import get_settings


def test_session_is_committed_when_response_starts(client, app):
    body = json.dumps({"email": "race@univ.dz", "password": "motdepasse123", "accept_terms": True}).encode()
    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": "/api/auth/register",
        "raw_path": b"/api/auth/register",
        "query_string": b"",
        "root_path": "",
        "headers": [(b"content-type", b"application/json"), (b"host", b"testserver")],
        "client": ("127.0.0.1", 1234),
        "server": ("testserver", 80),
    }
    seen = {}

    async def receive():
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        if message["type"] == "http.response.start":
            conn = sqlite3.connect(get_settings().db_path)
            seen["sessions"] = conn.execute("SELECT count(*) FROM sessions").fetchone()[0]
            conn.close()
            seen["status"] = message["status"]

    asyncio.run(app(scope, receive, send))
    assert seen["status"] == 201
    assert seen["sessions"] == 1
