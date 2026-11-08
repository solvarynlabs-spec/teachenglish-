import sqlite3

from app.core.config import get_settings
from app.core.security import hash_password, verify_password
from app.services.auth import SESSION_COOKIE

from .conftest import register


def test_password_hashing_roundtrip():
    stored = hash_password("motdepasse123")
    assert stored.startswith("scrypt$")
    assert verify_password("motdepasse123", stored)
    assert not verify_password("autre-chose", stored)
    assert not verify_password("motdepasse123", "garbage")


def test_register_sets_httponly_session_cookie(client):
    response = client.post(
        "/api/auth/register",
        json={"email": " Prof@Univ.DZ ", "password": "motdepasse123", "display_name": " Dr. Benali ", "accept_terms": True},
    )
    assert response.status_code == 201
    assert response.json()["email"] == "prof@univ.dz"
    assert response.json()["display_name"] == "Dr. Benali"
    cookie = response.headers["set-cookie"]
    assert cookie.startswith(f"{SESSION_COOKIE}=")
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie
    assert client.get("/api/auth/me").json()["email"] == "prof@univ.dz"


def test_password_and_token_are_not_stored_in_clear(client):
    register(client)
    token = client.cookies.get(SESSION_COOKIE)
    conn = sqlite3.connect(get_settings().db_path)
    password_hash = conn.execute("SELECT password_hash FROM users").fetchone()[0]
    token_hashes = [row[0] for row in conn.execute("SELECT token_hash FROM sessions")]
    conn.close()
    assert "motdepasse123" not in password_hash
    assert token not in token_hashes and len(token_hashes) == 1


def test_register_validation(client):
    bad = [
        {"email": "pas-un-email", "password": "motdepasse123", "accept_terms": True},
        {"email": "a@b.dz", "password": "motdepasse123"},
        {"email": "a@b.dz", "password": "court", "accept_terms": True},
    ]
    for payload in bad:
        assert client.post("/api/auth/register", json=payload).status_code == 422


def test_register_duplicate_email(client, other_client):
    register(client)
    response = other_client.post(
        "/api/auth/register", json={"email": "PROF@univ.dz", "password": "motdepasse456", "accept_terms": True}
    )
    assert response.status_code == 409


def test_login_logout_flow(client, other_client):
    register(client)
    assert other_client.get("/api/auth/me").status_code == 401

    wrong = other_client.post("/api/auth/login", json={"email": "prof@univ.dz", "password": "faux-mdp"})
    assert wrong.status_code == 401
    unknown = other_client.post("/api/auth/login", json={"email": "x@univ.dz", "password": "motdepasse123"})
    assert unknown.status_code == 401 and unknown.json()["detail"] == wrong.json()["detail"]

    ok = other_client.post("/api/auth/login", json={"email": "prof@univ.dz", "password": "motdepasse123"})
    assert ok.status_code == 200
    assert other_client.get("/api/auth/me").status_code == 200

    assert other_client.post("/api/auth/logout").status_code == 204
    assert other_client.get("/api/auth/me").status_code == 401
    # Logging out one browser does not log out the other.
    assert client.get("/api/auth/me").status_code == 200


def test_logout_revokes_the_token_server_side(client, other_client):
    register(client)
    token = client.cookies.get(SESSION_COOKIE)
    client.post("/api/auth/logout")
    other_client.cookies.set(SESSION_COOKIE, token)
    assert other_client.get("/api/auth/me").status_code == 401


def test_login_rate_limit(client, other_client):
    register(client)
    for _ in range(10):
        other_client.post("/api/auth/login", json={"email": "prof@univ.dz", "password": "faux-mdp"})
    blocked = other_client.post("/api/auth/login", json={"email": "prof@univ.dz", "password": "motdepasse123"})
    assert blocked.status_code == 429


def test_expired_session_is_rejected(client):
    register(client)
    conn = sqlite3.connect(get_settings().db_path)
    conn.execute("UPDATE sessions SET expires_at = '2000-01-01 00:00:00'")
    conn.commit()
    conn.close()
    assert client.get("/api/auth/me").status_code == 401
