"""Rôle choisi à l'inscription : Étudiant, Professeur (direct), Administrateur (validé par un administrateur)."""
from app.cli import main as cli_main


def signup(client, email, role, name="Nouveau"):
    return client.post(
        "/api/auth/register",
        json={"email": email, "password": "motdepasse123", "display_name": name, "accept_terms": True, "signup_role": role},
    )


def test_student_and_professor_roles(client, other_client):
    assert signup(client, "etu@univ.dz", "etudiant").json()["role"] == "learner"
    assert signup(other_client, "prof2@univ.dz", "professeur").json()["role"] == "instructor"
    # A professor can open a session to the whole platform
    assert other_client.get("/api/live-sessions").json()["can_broadcast"] is True


def test_admin_role_needs_approval(client, other_client):
    signup(client, "chef@univ.dz", "etudiant", name="Admin existant")
    cli_main(["make-admin", "chef@univ.dz"])
    created = signup(other_client, "candidat@univ.dz", "administrateur", name="Candidat").json()
    assert created["role"] == "learner" and created["is_admin"] is False

    # The existing administrator is notified and sees the request
    titles = [n["title"] for n in client.get("/api/notifications").json()["items"]]
    assert "Demande de rôle administrateur" in titles
    users = client.get("/api/admin/users").json()
    request = next(u for u in users if u["email"] == "candidat@univ.dz")
    assert request["requested_role"] == "admin"

    # Refuse, then nothing pending; a learner cannot decide
    assert other_client.post(f"/api/admin/users/{request['id']}/role-request", json={"accept": True}).status_code == 403
    refused = client.post(f"/api/admin/users/{request['id']}/role-request", json={"accept": False}).json()
    assert refused == {"id": request["id"], "role": "learner", "requested_role": None}
    assert client.post(f"/api/admin/users/{request['id']}/role-request", json={"accept": True}).status_code == 404


def test_admin_request_accepted(client, other_client):
    signup(client, "chef@univ.dz", "etudiant")
    cli_main(["make-admin", "chef@univ.dz"])
    created = signup(other_client, "candidat@univ.dz", "administrateur").json()
    accepted = client.post(f"/api/admin/users/{created['id']}/role-request", json={"accept": True}).json()
    assert accepted["role"] == "admin"
    assert other_client.get("/api/auth/me").json()["is_admin"] is True


def test_google_sign_up_applies_the_chosen_role(client, monkeypatch):
    import time
    import urllib.parse

    from app.core.config import get_settings
    from app.services import google_auth
    from tests.test_google_auth import CLIENT_ID, id_token

    monkeypatch.setenv("TIE_GOOGLE_CLIENT_ID", CLIENT_ID)
    monkeypatch.setenv("TIE_GOOGLE_CLIENT_SECRET", "secret")
    get_settings.cache_clear()
    monkeypatch.setattr(google_auth, "exchange_code", lambda code: {"id_token": id_token(email="prof.g@gmail.com")})
    start = client.get("/api/auth/google/start", params={"role": "professeur"}, follow_redirects=False)
    state = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(start.headers["location"]).query))["state"]
    client.get("/api/auth/google/callback", params={"code": "c", "state": state}, follow_redirects=False)
    assert client.get("/api/auth/me").json()["role"] == "instructor"
