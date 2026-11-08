"""SRS phase 1: academic profile, terms acceptance, roles, suspension and audit log."""
from app.cli import main as cli_main

from .conftest import register


def make_admin(email: str):
    cli_main(["make-admin", email])


def admin_and_learner(client, other_client):
    admin = register(client, email="admin@plateforme.dz")
    make_admin("admin@plateforme.dz")
    learner = register(other_client, email="etudiant@univ.dz", display_name="Amine")
    return admin, learner


# ---------- Inscription ----------

def test_register_requires_accepting_the_terms(client):
    base = {"email": "prof@univ.dz", "password": "motdepasse123"}
    assert client.post("/api/auth/register", json=base).status_code == 422
    refused = client.post("/api/auth/register", json={**base, "accept_terms": False})
    assert refused.status_code == 422 and "conditions" in refused.json()["detail"]
    user = client.post("/api/auth/register", json={**base, "accept_terms": True}).json()
    assert user["role"] == "learner"
    export = client.get("/api/me/export").json()
    assert export["account"]["terms_accepted_at"] and export["account"]["role"] == "learner"


# ---------- Profil académique ----------

def test_profile_options_and_new_categories(client):
    options = client.get("/api/profile-options").json()
    assert {"lecturing", "writing", "thesis"} <= {o["id"] for o in options["objectives"]}
    assert {o["id"] for o in options["levels"]} >= {"unknown", "A1", "C2"}
    audiences = {a["id"] for a in client.get("/api/audiences").json()}
    assert {"professeur", "chercheur", "doctorant", "master", "licence"} == audiences


def test_academic_profile_fields(client):
    register(client)
    profile = client.put(
        "/api/me/profile",
        json={
            "audience": "master",
            "domain": "informatique",
            "institution": "  USTHB  ",
            "faculty": "Faculté d'informatique",
            "objectives": ["writing", "research", "writing"],
            "learning_format": "short",
            "self_level": "B1",
        },
    ).json()
    assert profile["institution"] == "USTHB"
    assert profile["objectives"] == ["writing", "research"]
    assert (profile["learning_format"], profile["self_level"], profile["audience"]) == ("short", "B1", "master")

    # Partial update keeps the other fields; empty text clears a field.
    profile = client.put("/api/me/profile", json={"faculty": " "}).json()
    assert profile["faculty"] is None and profile["institution"] == "USTHB"

    assert client.put("/api/me/profile", json={"objectives": ["inconnu"]}).status_code == 400
    assert client.put("/api/me/profile", json={"self_level": "Z9"}).status_code == 400
    assert client.put("/api/me/profile", json={"learning_format": "video"}).status_code == 400
    too_many = ["lecturing", "interaction", "vocabulary", "research", "writing"]
    assert client.put("/api/me/profile", json={"objectives": too_many}).status_code == 400

    export = client.get("/api/me/export").json()
    assert export["profile"]["institution"] == "USTHB" and export["profile"]["objectives"] == ["writing", "research"]


# ---------- Rôles ----------

def test_admin_assigns_roles_with_audit_trail(client, other_client):
    _, learner = admin_and_learner(client, other_client)
    changed = client.patch(f"/api/admin/users/{learner['id']}", json={"role": "instructor"}).json()
    assert changed["role"] == "instructor" and changed["is_admin"] is False
    assert other_client.get("/api/auth/me").json()["role"] == "instructor"

    assert client.patch(f"/api/admin/users/{learner['id']}", json={"role": "chef"}).status_code == 400
    # Learners and instructors cannot use the admin API.
    assert other_client.get("/api/admin/users").status_code == 403

    # Legacy flag still works and keeps role and is_admin in sync.
    promoted = client.patch(f"/api/admin/users/{learner['id']}", json={"is_admin": True}).json()
    assert (promoted["role"], promoted["is_admin"]) == ("admin", True)
    assert other_client.get("/api/admin/users").status_code == 200

    log = client.get("/api/admin/audit").json()
    assert [e["action"] for e in log] == ["user.role", "user.role"]
    assert log[0]["details"] == {"before": "instructor", "after": "admin"}
    assert log[0]["actor"] == "admin@plateforme.dz" and log[0]["target"] == "etudiant@univ.dz"


def test_admin_cannot_demote_or_suspend_themselves(client, other_client):
    admin, _ = admin_and_learner(client, other_client)
    assert client.patch(f"/api/admin/users/{admin['id']}", json={"role": "learner"}).status_code == 409
    assert client.patch(f"/api/admin/users/{admin['id']}", json={"status": "suspended"}).status_code == 409
    assert client.patch(f"/api/admin/users/{admin['id']}", json={"is_admin": False}).status_code == 409


# ---------- Suspension ----------

def test_suspension_signs_out_and_blocks_login(client, other_client):
    _, learner = admin_and_learner(client, other_client)
    assert other_client.get("/api/auth/me").status_code == 200

    assert client.patch(f"/api/admin/users/{learner['id']}", json={"status": "suspended"}).json()["status"] == "suspended"
    assert other_client.get("/api/auth/me").status_code == 401  # sessions revoked
    login = other_client.post("/api/auth/login", json={"email": "etudiant@univ.dz", "password": "motdepasse123"})
    assert login.status_code == 403 and "suspendu" in login.json()["detail"]

    users = {u["email"]: u for u in client.get("/api/admin/users").json()}
    assert users["etudiant@univ.dz"]["status"] == "suspended"
    assert client.get("/api/admin/stats").json()["suspended_users"] == 1

    client.patch(f"/api/admin/users/{learner['id']}", json={"status": "active"})
    login = other_client.post("/api/auth/login", json={"email": "etudiant@univ.dz", "password": "motdepasse123"})
    assert login.status_code == 200
    assert [e["details"]["after"] for e in client.get("/api/admin/audit").json()] == ["active", "suspended"]
    assert client.patch(f"/api/admin/users/{learner['id']}", json={"status": "gelé"}).status_code == 400


def test_cli_make_admin_sets_the_role(client):
    register(client)
    make_admin("prof@univ.dz")
    assert client.get("/api/auth/me").json()["role"] == "admin"
    cli_main(["revoke-admin", "prof@univ.dz"])
    me = client.get("/api/auth/me").json()
    assert (me["role"], me["is_admin"]) == ("learner", False)
