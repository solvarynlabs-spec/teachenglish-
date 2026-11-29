"""Cours en ligne : planification, visibilité, inscription, rappels, annulation, lien de visioconférence."""
from datetime import datetime, timedelta, timezone

from app.cli import main as cli_main

from .conftest import register
from .test_coordination import setup_org

MEET = "https://meet.google.com/abc-defg-hij"


def at(hours: float) -> str:
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


def make_instructor(client, admin_client, email):
    """`admin_client` (platform admin) gives the instructor role to the account `email`."""
    users = admin_client.get("/api/admin/users").json()
    items = users["users"] if isinstance(users, dict) else users
    user_id = next(u["id"] for u in items if u["email"] == email)
    assert admin_client.patch(f"/api/admin/users/{user_id}", json={"role": "instructor"}).status_code == 200


def session_payload(**overrides):
    payload = {"title": "Signposting en amphi", "description": "Atelier pratique", "starts_at": at(30),
               "duration_min": 60, "meeting_url": MEET, "level": "B1", "scope": "platform"}
    payload.update(overrides)
    return payload


def test_learners_cannot_schedule(client):
    register(client)
    assert client.post("/api/live-sessions", json=session_payload()).status_code == 403
    assert client.get("/api/live-sessions").json() == {"sessions": [], "can_host": False}


def test_guests_must_sign_in(client):
    assert client.get("/api/live-sessions").status_code == 401


def test_platform_session_lifecycle(client, other_client):
    register(client)
    cli_main(["make-admin", "prof@univ.dz"])
    register(other_client, email="doc@univ.dz", display_name="Mme Haddad")

    # Validations
    assert client.post("/api/live-sessions", json=session_payload(meeting_url="http://meet.example/x")).status_code == 422
    assert client.post("/api/live-sessions", json=session_payload(starts_at=at(-2))).status_code == 422
    assert client.post("/api/live-sessions", json=session_payload(level="Z9")).status_code == 422

    created = client.post("/api/live-sessions", json=session_payload())
    assert created.status_code == 201
    session = created.json()
    assert session["state"] == "upcoming" and session["can_edit"] is True and session["meeting_url"] == MEET

    # A learner sees it, but the link only near the start
    listed = other_client.get("/api/live-sessions").json()
    assert listed["can_host"] is False
    seen = listed["sessions"][0]
    assert seen["title"] == "Signposting en amphi" and seen["meeting_url"] is None and seen["can_edit"] is False

    # Registration (idempotent) and unregistration
    assert other_client.post(f"/api/live-sessions/{session['id']}/register").json()["registered"] is True
    again = other_client.post(f"/api/live-sessions/{session['id']}/register").json()
    assert again["attendees"] == 1
    assert other_client.delete(f"/api/live-sessions/{session['id']}/register").json()["registered"] is False

    # Only the organiser can cancel / delete
    assert other_client.patch(f"/api/live-sessions/{session['id']}", json={"status": "cancelled"}).status_code == 403
    assert other_client.delete(f"/api/live-sessions/{session['id']}").status_code == 403
    other_client.post(f"/api/live-sessions/{session['id']}/register")
    cancelled = client.patch(f"/api/live-sessions/{session['id']}", json={"status": "cancelled"}).json()
    assert cancelled["state"] == "cancelled"
    titles = [n["title"] for n in other_client.get("/api/notifications").json()["items"]]
    assert "Séance annulée : Signposting en amphi" in titles
    assert other_client.post(f"/api/live-sessions/{session['id']}/register").status_code == 409
    assert client.delete(f"/api/live-sessions/{session['id']}").status_code == 204
    assert other_client.get("/api/live-sessions").json()["sessions"] == []


def test_join_link_opens_15_minutes_before_and_reminder(client, other_client):
    register(client)
    cli_main(["make-admin", "prof@univ.dz"])
    register(other_client, email="doc@univ.dz")
    soon = client.post("/api/live-sessions", json=session_payload(title="Bientôt", starts_at=at(0.1))).json()
    later = client.post("/api/live-sessions", json=session_payload(title="Demain", starts_at=at(20))).json()

    other_client.post(f"/api/live-sessions/{later['id']}/register")
    sessions = {s["title"]: s for s in other_client.get("/api/live-sessions").json()["sessions"]}
    assert sessions["Bientôt"]["state"] == "live" and sessions["Bientôt"]["meeting_url"] == MEET
    assert sessions["Demain"]["meeting_url"] is None

    # Registered to a session within 24 h: reminder in the notifications
    titles = [n["title"] for n in other_client.get("/api/notifications").json()["items"]]
    assert "Bientôt : Demain" in titles
    assert soon["id"] != later["id"]


def test_organization_sessions_stay_inside_the_institution(client, other_client):
    from fastapi.testclient import TestClient

    from app.main import create_app

    setup_org(client, other_client)  # client = org admin, other_client = member
    cli_main(["make-admin", "prof@univ.dz"])
    created = client.post("/api/live-sessions", json=session_payload(title="Séminaire interne", scope="organization"))
    assert created.status_code == 201 and created.json()["scope"] == "organization"

    # The member is notified and sees it
    titles = [n["title"] for n in other_client.get("/api/notifications").json()["items"]]
    assert "Nouveau cours en ligne : Séminaire interne" in titles
    assert [s["title"] for s in other_client.get("/api/live-sessions").json()["sessions"]] == ["Séminaire interne"]

    # Someone outside the institution does not
    with TestClient(create_app()) as outsider:
        register(outsider, email="autre@univ.dz")
        assert outsider.get("/api/live-sessions").json()["sessions"] == []
        sid = created.json()["id"]
        assert outsider.post(f"/api/live-sessions/{sid}/register").status_code == 404


def test_instructor_role_can_schedule(client, other_client):
    register(client)
    cli_main(["make-admin", "prof@univ.dz"])
    register(other_client, email="formateur@univ.dz")
    make_instructor(other_client, client, "formateur@univ.dz")
    assert other_client.get("/api/live-sessions").json()["can_host"] is True
    assert other_client.post("/api/live-sessions", json=session_payload()).status_code == 201


def test_instant_meeting_with_chosen_people(client, other_client):
    from fastapi.testclient import TestClient

    from app.main import create_app

    register(client)
    cli_main(["make-admin", "prof@univ.dz"])
    guest = register(other_client, email="doc@univ.dz", display_name="Mme Haddad")

    # The admin finds people by name or e-mail
    found = client.get("/api/live-sessions/people", params={"q": "hadd"}).json()
    assert found["scope"] == "platform" and [p["email"] for p in found["people"]] == ["doc@univ.dz"]
    assert other_client.get("/api/live-sessions/people").status_code == 403  # learners cannot invite

    assert client.post("/api/live-sessions", json=session_payload(scope="invited", invitees=[])).status_code == 422
    meeting = client.post(
        "/api/live-sessions",
        json={"title": "Point rapide", "scope": "invited", "invitees": [guest["id"]], "instant": True, "meeting_url": "",
              "starts_at": at(0)},
    )
    assert meeting.status_code == 201
    created = meeting.json()
    assert created["state"] == "live" and created["scope"] == "invited"
    assert created["meeting_url"].startswith("https://meet.jit.si/TeachInEnglish-")
    assert created["invitees"] == ["Mme Haddad"]

    # The invited person is notified, registered automatically and can join now
    titles = [n["title"] for n in other_client.get("/api/notifications").json()["items"]]
    assert "Dr. Benali vous invite : Point rapide" in titles
    seen = other_client.get("/api/live-sessions").json()["sessions"][0]
    assert seen["registered"] is True and seen["meeting_url"] == created["meeting_url"] and seen["invitees"] == []

    # Anyone else does not see it
    with TestClient(create_app()) as outsider:
        register(outsider, email="autre@univ.dz")
        assert outsider.get("/api/live-sessions").json()["sessions"] == []


def test_coordinators_invite_only_their_institution(client, other_client):
    from fastapi.testclient import TestClient

    from app.main import create_app

    member = setup_org(client, other_client)  # client = org admin, other_client = member (doc@univ.dz)
    cli_main(["make-admin", "prof@univ.dz"])
    client.patch(f"/api/admin/users/{member['id']}", json={"role": "coordinator"})
    with TestClient(create_app()) as outsider:
        stranger = register(outsider, email="autre@ailleurs.dz", display_name="Externe")
    found = other_client.get("/api/live-sessions/people").json()
    assert found["scope"] == "organization"
    assert {p["email"] for p in found["people"]} == {"prof@univ.dz"}
    refused = other_client.post("/api/live-sessions", json=session_payload(scope="invited", invitees=[stranger["id"]]))
    assert refused.status_code == 422
