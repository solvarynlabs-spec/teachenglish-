"""Connexion avec Google : Google est simulé (aucun appel réseau)."""

import base64
import json
import time
import urllib.parse

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app
from app.services import google_auth

CLIENT_ID = "test-client.apps.googleusercontent.com"


def id_token(**overrides) -> str:
    claims = {
        "iss": "https://accounts.google.com",
        "aud": CLIENT_ID,
        "exp": time.time() + 600,
        "sub": "1234567890",
        "email": "Prof.Benali@gmail.com",
        "email_verified": True,
        "name": "Amina Benali",
    }
    claims.update(overrides)
    encode = lambda data: base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip("=")
    return f"{encode({'alg': 'RS256'})}.{encode(claims)}.signature"


@pytest.fixture
def google(monkeypatch):
    monkeypatch.setenv("TIE_GOOGLE_CLIENT_ID", CLIENT_ID)
    monkeypatch.setenv("TIE_GOOGLE_CLIENT_SECRET", "secret")
    monkeypatch.setenv("TIE_PUBLIC_URL", "https://app.example.dz")
    get_settings.cache_clear()
    tokens = {"id_token": id_token()}
    monkeypatch.setattr(google_auth, "exchange_code", lambda code: tokens)
    return tokens


@pytest.fixture
def client():
    with TestClient(create_app()) as c:
        yield c


def start(client, next_path="/cours"):
    response = client.get("/api/auth/google/start", params={"next": next_path}, follow_redirects=False)
    assert response.status_code == 302
    query = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(response.headers["location"]).query))
    return query


def test_disabled_without_configuration(client):
    assert client.get("/api/auth/providers").json() == {"google": False}
    assert client.get("/api/auth/google/start", follow_redirects=False).status_code == 404


def test_start_redirects_to_google(google, client):
    assert client.get("/api/auth/providers").json() == {"google": True}
    query = start(client)
    assert query["client_id"] == CLIENT_ID
    assert query["redirect_uri"] == "https://app.example.dz/api/auth/google/callback"
    assert query["scope"] == "openid email profile"
    assert query["state"]


def test_callback_creates_verified_account_and_session(google, client):
    state = start(client)["state"]
    response = client.get("/api/auth/google/callback", params={"code": "abc", "state": state}, follow_redirects=False)
    assert response.status_code == 302
    assert response.headers["location"] == "/cours"
    me = client.get("/api/auth/me").json()
    assert me["email"] == "prof.benali@gmail.com"
    assert me["display_name"] == "Amina Benali"
    assert me["email_verified"] is True


def test_callback_signs_into_existing_account(google, client):
    client.post(
        "/api/auth/register",
        json={"email": "prof.benali@gmail.com", "password": "motdepasse123", "display_name": "A. B.", "accept_terms": True},
    )
    client.post("/api/auth/logout")
    state = start(client)["state"]
    client.get("/api/auth/google/callback", params={"code": "abc", "state": state}, follow_redirects=False)
    me = client.get("/api/auth/me").json()
    assert me["display_name"] == "A. B."  # le compte existant est conservé
    assert me["email_verified"] is True


def test_callback_rejects_wrong_state(google, client):
    start(client)
    response = client.get("/api/auth/google/callback", params={"code": "abc", "state": "forged"}, follow_redirects=False)
    assert response.headers["location"] == "/?google=erreur"
    assert client.get("/api/auth/me").status_code == 401


@pytest.mark.parametrize(
    "claims",
    [{"aud": "other-client"}, {"iss": "https://evil.example"}, {"exp": time.time() - 10}, {"email_verified": False}],
)
def test_callback_rejects_invalid_identity(google, client, claims):
    google["id_token"] = id_token(**claims)
    state = start(client)["state"]
    response = client.get("/api/auth/google/callback", params={"code": "abc", "state": state}, follow_redirects=False)
    assert response.headers["location"] == "/?google=erreur"
    assert client.get("/api/auth/me").status_code == 401


def test_user_cancel_and_open_redirect(google, client):
    state = start(client, next_path="//evil.example")["state"]
    response = client.get("/api/auth/google/callback", params={"error": "access_denied", "state": state}, follow_redirects=False)
    assert response.headers["location"] == "/?google=annule"
    state = start(client, next_path="//evil.example")["state"]
    response = client.get("/api/auth/google/callback", params={"code": "abc", "state": state}, follow_redirects=False)
    assert response.headers["location"] == "/tableau-de-bord"
