import re
import sqlite3

import pytest

from app.cli import main as cli_main
from app.core.config import get_settings
from app.services.email import OUTBOX
from app.services.llm import LLMClient

from .conftest import register

TERM = {"domain": "genie", "fr": "béton armé", "en": "reinforced concrete", "definition_fr": "Béton renforcé d'acier."}


def link_from_last_email(path: str) -> str:
    body = OUTBOX[-1].get_content()
    match = re.search(rf"{re.escape(path)}\?token=([\w-]+)", body)
    assert match, body
    return match.group(1)


def make_admin(email: str):
    cli_main(["make-admin", email])


def send(client, message="Bonjour", **extra):
    return client.post("/api/chat", json={"agent_id": "quiz", "message": message, **extra})


# ---------- E-mail : vérification ----------

def test_register_sends_verification_email_and_link_verifies(client):
    user = register(client)
    assert user["email_verified"] is False
    assert OUTBOX[-1]["To"] == "prof@univ.dz" and "Confirmez" in OUTBOX[-1]["Subject"]
    token = link_from_last_email("/verifier-email")

    assert client.post("/api/auth/verify-email", json={"token": token}).json()["email_verified"] is True
    assert client.get("/api/auth/me").json()["email_verified"] is True
    # Single use
    assert client.post("/api/auth/verify-email", json={"token": token}).status_code == 400


def test_resend_verification_is_rate_limited(client):
    register(client)
    for _ in range(3):
        assert client.post("/api/auth/verify-email/resend").status_code == 202
    assert client.post("/api/auth/verify-email/resend").status_code == 429


def test_verification_token_is_not_stored_in_clear(client):
    register(client)
    token = link_from_last_email("/verifier-email")
    conn = sqlite3.connect(get_settings().db_path)
    stored = [row[0] for row in conn.execute("SELECT token_hash FROM email_tokens")]
    conn.close()
    assert token not in stored and len(stored) == 1


# ---------- Mot de passe ----------

def test_forgot_password_does_not_reveal_accounts(client, other_client):
    register(client)
    OUTBOX.clear()
    known = other_client.post("/api/auth/password/forgot", json={"email": "prof@univ.dz"})
    unknown = other_client.post("/api/auth/password/forgot", json={"email": "nobody@univ.dz"})
    assert known.status_code == unknown.status_code == 202
    assert known.json() == unknown.json()
    assert len(OUTBOX) == 1 and OUTBOX[0]["To"] == "prof@univ.dz"


def test_reset_password_changes_it_and_revokes_sessions(client, other_client):
    register(client)
    other_client.post("/api/auth/password/forgot", json={"email": "prof@univ.dz"})
    token = link_from_last_email("/reinitialiser-mot-de-passe")

    assert other_client.post("/api/auth/password/reset", json={"token": token, "password": "court"}).status_code == 422
    assert other_client.post("/api/auth/password/reset", json={"token": token, "password": "nouveau-mdp-123"}).status_code == 204
    assert client.get("/api/auth/me").status_code == 401  # old session revoked
    assert other_client.post("/api/auth/password/reset", json={"token": token, "password": "encore-un-123"}).status_code == 400

    login = other_client.post("/api/auth/login", json={"email": "prof@univ.dz", "password": "nouveau-mdp-123"})
    assert login.status_code == 200 and login.json()["email_verified"] is True


def test_change_password_keeps_current_browser_signed_in(client, other_client):
    register(client)
    other_client.post("/api/auth/login", json={"email": "prof@univ.dz", "password": "motdepasse123"})
    wrong = client.put("/api/auth/password", json={"current_password": "faux", "new_password": "nouveau-mdp-123"})
    assert wrong.status_code == 400
    ok = client.put("/api/auth/password", json={"current_password": "motdepasse123", "new_password": "nouveau-mdp-123"})
    assert ok.status_code == 204
    assert client.get("/api/auth/me").status_code == 200
    assert other_client.get("/api/auth/me").status_code == 401


# ---------- Plans & quotas ----------

def test_usage_and_daily_quota_for_free_plan(client, monkeypatch):
    import app.services.plans as plans

    monkeypatch.setitem(plans.PLANS["free"], "daily_messages", 2)
    register(client)
    assert client.get("/api/me/usage").json() == {
        **client.get("/api/me/usage").json(),
        "plan": "free",
        "limit": 2,
        "used": 0,
        "remaining": 2,
    }
    assert send(client).status_code == 200
    assert send(client).status_code == 200
    blocked = send(client)
    assert blocked.status_code == 429 and "Gratuit" in blocked.json()["detail"]
    assert client.post("/api/chat/stream", json={"agent_id": "quiz", "message": "x"}).status_code == 429
    assert client.get("/api/me/usage").json()["remaining"] == 0


def test_guest_quota_is_per_ip(client, monkeypatch):
    monkeypatch.setenv("TIE_GUEST_DAILY_MESSAGES", "1")
    get_settings.cache_clear()
    assert send(client).status_code == 200
    response = send(client)
    assert response.status_code == 429 and "Créez un compte" in response.json()["detail"]


def test_failed_llm_call_does_not_consume_guest_quota(client, fake_llm, monkeypatch):
    monkeypatch.setenv("TIE_GUEST_DAILY_MESSAGES", "1")
    get_settings.cache_clear()
    fake_llm.fail_chat = True
    assert send(client).status_code == 503
    fake_llm.fail_chat = False
    assert send(client).status_code == 200


def test_organization_plan_raises_member_quota(client, other_client, monkeypatch):
    import app.services.plans as plans

    monkeypatch.setitem(plans.PLANS["free"], "daily_messages", 1)
    register(client, email="admin@plateforme.dz")
    make_admin("admin@plateforme.dz")
    register(other_client, email="doc@univ.dz")
    org = other_client.post("/api/org", json={"name": "Université d'Alger"}).json()
    client.patch(f"/api/admin/organizations/{org['id']}", json={"plan": "etablissement"})
    usage = other_client.get("/api/me/usage").json()
    assert (usage["plan"], usage["source"], usage["limit"]) == ("etablissement", "organization", 500)


# ---------- Établissements ----------

def test_create_org_and_invite_flow(client, other_client):
    register(client)
    org = client.post("/api/org", json={"name": "  Université de Constantine  "})
    assert org.status_code == 201
    assert org.json()["name"] == "Université de Constantine" and org.json()["role"] == "admin"
    assert client.post("/api/org", json={"name": "Autre"}).status_code == 409

    invite = client.post("/api/org/invitations", json={"max_uses": 1}).json()
    token = invite["link"].rsplit("/", 1)[1]

    preview = other_client.get(f"/api/invitations/{token}").json()
    assert preview == {"status": "valid", "organization": "Université de Constantine", "role": "member", "already_member": False}

    assert other_client.post(f"/api/invitations/{token}/accept").status_code == 401
    register(other_client, email="doc@univ.dz")
    joined = other_client.post(f"/api/invitations/{token}/accept")
    assert joined.status_code == 200 and joined.json()["role"] == "member"
    assert other_client.get("/api/invitations/" + token).json()["status"] == "used_up"

    members = client.get("/api/org/members").json()
    assert {m["email"] for m in members} == {"prof@univ.dz", "doc@univ.dz"}
    # Members cannot administer
    assert other_client.get("/api/org/members").status_code == 403
    assert other_client.post("/api/org/invitations", json={}).status_code == 403


def test_invitation_link_does_not_store_token(client):
    register(client)
    client.post("/api/org", json={"name": "Université"})
    token = client.post("/api/org/invitations", json={}).json()["link"].rsplit("/", 1)[1]
    listed = client.get("/api/org/invitations").json()
    assert "link" not in listed[0]
    conn = sqlite3.connect(get_settings().db_path)
    stored = [row[0] for row in conn.execute("SELECT token_hash FROM invitations")]
    conn.close()
    assert token not in stored


def test_revoked_and_unknown_invitations(client, other_client):
    register(client)
    client.post("/api/org", json={"name": "Université"})
    invite = client.post("/api/org/invitations", json={}).json()
    token = invite["link"].rsplit("/", 1)[1]
    assert client.delete(f"/api/org/invitations/{invite['id']}").status_code == 204
    register(other_client, email="doc@univ.dz")
    assert other_client.post(f"/api/invitations/{token}/accept").status_code == 410
    assert other_client.post("/api/invitations/inconnu-xxxxxxxx/accept").status_code == 404


def test_seats_limit(client, other_client):
    register(client)
    org = client.post("/api/org", json={"name": "Université"}).json()
    conn = sqlite3.connect(get_settings().db_path)
    conn.execute("UPDATE organizations SET seats = 1 WHERE id = ?", (org["id"],))
    conn.commit()
    conn.close()
    token = client.post("/api/org/invitations", json={}).json()["link"].rsplit("/", 1)[1]
    register(other_client, email="doc@univ.dz")
    assert other_client.post(f"/api/invitations/{token}/accept").status_code == 403


def test_roles_and_last_admin_protection(client, other_client):
    register(client)
    client.post("/api/org", json={"name": "Université"})
    me = client.get("/api/auth/me").json()
    token = client.post("/api/org/invitations", json={}).json()["link"].rsplit("/", 1)[1]
    register(other_client, email="doc@univ.dz")
    other_client.post(f"/api/invitations/{token}/accept")
    doc_id = other_client.get("/api/auth/me").json()["id"]

    assert client.patch(f"/api/org/members/{me['id']}", json={"role": "member"}).status_code == 409
    assert client.post("/api/org/leave").status_code == 409
    assert client.patch(f"/api/org/members/{doc_id}", json={"role": "admin"}).status_code == 200
    assert client.post("/api/org/leave").status_code == 204
    assert client.get("/api/org").json() is None
    assert other_client.get("/api/org").json()["members"] == 1


def test_last_member_leaving_deletes_the_org(client):
    register(client)
    client.post("/api/org", json={"name": "Université"})
    client.post("/api/org/terms", json=TERM)
    assert client.post("/api/org/leave").status_code == 204
    conn = sqlite3.connect(get_settings().db_path)
    counts = conn.execute("SELECT (SELECT count(*) FROM organizations), (SELECT count(*) FROM org_terms)").fetchone()
    conn.close()
    assert counts == (0, 0)


def test_admin_can_remove_member(client, other_client):
    register(client)
    client.post("/api/org", json={"name": "Université"})
    token = client.post("/api/org/invitations", json={}).json()["link"].rsplit("/", 1)[1]
    register(other_client, email="doc@univ.dz")
    other_client.post(f"/api/invitations/{token}/accept")
    doc_id = other_client.get("/api/auth/me").json()["id"]
    assert client.delete(f"/api/org/members/{doc_id}").status_code == 204
    assert other_client.get("/api/org").json() is None


# ---------- Glossaire d'établissement ----------

def test_org_glossary_crud_and_visibility(client, other_client, fake_llm):
    register(client)
    client.post("/api/org", json={"name": "Université"})
    created = client.post("/api/org/terms", json=TERM)
    assert created.status_code == 201
    assert client.post("/api/org/terms", json=TERM).status_code == 409
    assert client.post("/api/org/terms", json={**TERM, "domain": "astrologie"}).status_code == 400

    # Members see the institution term first in the discipline glossary…
    terms = client.get("/api/terms", params={"domain": "genie"}).json()["terms"]
    assert terms[0]["fr"] == "béton armé" and terms[0]["source"] == "org"
    assert client.get("/api/terms", params={"domain": "genie", "q": "concrete"}).json()["count"] == 1

    # …and it reaches the model's prompt.
    send(client, message="Comment dit-on béton armé ?", domain="genie")
    system = fake_llm.calls[-1]["messages"][0]["content"]
    assert "béton armé ↔ reinforced concrete" in system

    # Other users do not see it.
    assert other_client.get("/api/terms", params={"domain": "genie", "q": "concrete"}).json()["count"] == 0

    term_id = created.json()["id"]
    updated = client.put(f"/api/org/terms/{term_id}", json={**TERM, "en": "reinforced concrete (RC)"})
    assert updated.json()["en"] == "reinforced concrete (RC)"
    assert client.delete(f"/api/org/terms/{term_id}").status_code == 204
    assert client.get("/api/org/terms").json() == []


# ---------- Administration de la plateforme ----------

def test_platform_admin_endpoints(client, other_client):
    register(other_client, email="doc@univ.dz")
    register(client, email="admin@plateforme.dz")
    assert client.get("/api/admin/users").status_code == 403
    make_admin("admin@plateforme.dz")

    users = client.get("/api/admin/users", params={"q": "doc"}).json()
    assert [u["email"] for u in users] == ["doc@univ.dz"]
    doc_id = users[0]["id"]
    assert client.patch(f"/api/admin/users/{doc_id}", json={"plan": "inconnu"}).status_code == 400
    assert client.patch(f"/api/admin/users/{doc_id}", json={"plan": "pro"}).json()["plan"] == "pro"
    assert other_client.get("/api/me/usage").json()["limit"] == 300

    me_id = client.get("/api/auth/me").json()["id"]
    assert client.patch(f"/api/admin/users/{me_id}", json={"is_admin": False}).status_code == 409
    stats = client.get("/api/admin/stats").json()
    assert stats["users"] == 2 and stats["organizations"] == 0
    assert other_client.get("/api/admin/stats").status_code == 403


def test_cli_set_plan_and_unknown_user(client, capsys):
    register(client)
    cli_main(["set-plan", "prof@univ.dz", "pro"])
    assert client.get("/api/auth/me").json()["plan"] == "pro"
    with pytest.raises(SystemExit):
        cli_main(["make-admin", "personne@univ.dz"])


# ---------- Ollama distant ----------

def test_llm_client_sends_bearer_token_and_timeout():
    client = LLMClient("http://gpu.example:11434", api_key="secret-key", timeout=42)
    http = client._client._client
    assert http.headers["authorization"] == "Bearer secret-key"
    assert http.timeout.read == 42
