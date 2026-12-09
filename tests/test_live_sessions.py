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


def test_students_join_but_do_not_create_calls(client):
    register(client)
    for scope in ("platform", "invited"):
        refused = client.post("/api/live-sessions", json=session_payload(scope=scope, invite_emails=["x@y.dz"]))
        assert refused.status_code == 403
    assert client.get("/api/live-sessions/people").status_code == 403
    assert client.get("/api/live-sessions").json() == {"sessions": [], "can_host": False, "can_broadcast": False}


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
    assert listed["can_broadcast"] is False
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
    # A learner cannot search people (only teachers and organisers create calls)
    assert other_client.get("/api/live-sessions/people", params={"q": "prof"}).status_code == 403

    assert client.post("/api/live-sessions", json=session_payload(scope="invited", invitees=[])).status_code == 422
    meeting = client.post(
        "/api/live-sessions",
        json={"title": "Point rapide", "scope": "invited", "invitees": [guest["id"]], "instant": True, "meeting_url": "",
              "starts_at": at(0)},
    )
    assert meeting.status_code == 201
    created = meeting.json()
    assert created["state"] == "live" and created["scope"] == "invited"
    assert created["meeting_url"] is None and created["in_app"] is True  # visio dans le site
    assert created["invitees"] == ["Mme Haddad"]

    # The invited person is notified, registered automatically and can join now
    titles = [n["title"] for n in other_client.get("/api/notifications").json()["items"]]
    assert "Dr. Benali vous invite : Point rapide" in titles
    seen = other_client.get("/api/live-sessions").json()["sessions"][0]
    assert seen["registered"] is True and seen["in_app"] is True and seen["invitees"] == []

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


def test_in_app_video_room_signalling(client, other_client):
    from fastapi.testclient import TestClient

    from app.main import create_app
    from app.services.rtc import ROOMS

    ROOMS.reset()
    register(client)
    cli_main(["make-admin", "prof@univ.dz"])
    guest = register(other_client, email="doc@univ.dz", display_name="Mme Haddad")
    created = client.post(
        "/api/live-sessions",
        json={"title": "Visio", "scope": "invited", "invitees": [guest["id"]], "instant": True, "starts_at": at(0)},
    ).json()
    sid = created["id"]

    # The host enters first: nobody else yet; STUN servers are provided
    host = client.post(f"/api/live-sessions/{sid}/room/join").json()
    assert host["peers"] == [] and host["ice_servers"][0]["urls"][0].startswith("stun:")

    # The guest enters and sees the host; the host sees the guest at the next poll
    joined = other_client.post(f"/api/live-sessions/{sid}/room/join").json()
    assert [p["name"] for p in joined["peers"]] == ["Dr. Benali"]
    assert [p["name"] for p in client.get(f"/api/live-sessions/{sid}/room/poll").json()["peers"]] == ["Mme Haddad"]

    # Offer → answer relayed between the two browsers (the server never sees audio or video)
    assert other_client.post(f"/api/live-sessions/{sid}/room/signal",
                             json={"to": host["me"], "type": "offer", "data": {"sdp": "v=0 offer"}}).status_code == 204
    inbox = client.get(f"/api/live-sessions/{sid}/room/poll").json()["messages"]
    assert inbox == [{"type": "offer", "data": {"sdp": "v=0 offer"}, "from": joined["me"]}]
    client.post(f"/api/live-sessions/{sid}/room/signal", json={"to": joined["me"], "type": "answer", "data": {"sdp": "v=0 answer"}})
    assert other_client.get(f"/api/live-sessions/{sid}/room/poll").json()["messages"][0]["type"] == "answer"
    assert client.get("/api/live-sessions").json()["sessions"][0]["in_room"] == 2

    # Leaving: the other side no longer sees them; signals to them are refused
    other_client.post(f"/api/live-sessions/{sid}/room/leave")
    assert client.get(f"/api/live-sessions/{sid}/room/poll").json()["peers"] == []
    assert client.post(f"/api/live-sessions/{sid}/room/signal",
                       json={"to": joined["me"], "type": "ice", "data": {}}).status_code == 410

    # Someone who is not invited cannot enter
    with TestClient(create_app()) as outsider:
        register(outsider, email="autre@univ.dz")
        assert outsider.post(f"/api/live-sessions/{sid}/room/join").status_code == 404
    ROOMS.reset()


def test_room_opens_15_minutes_before_for_participants(client, other_client):
    from app.services.rtc import ROOMS

    ROOMS.reset()
    register(client)
    cli_main(["make-admin", "prof@univ.dz"])
    register(other_client, email="doc@univ.dz")
    later = client.post("/api/live-sessions", json={"title": "Demain", "starts_at": at(20), "scope": "platform"}).json()
    assert later["in_app"] is True
    assert other_client.post(f"/api/live-sessions/{later['id']}/room/join").status_code == 403
    assert client.post(f"/api/live-sessions/{later['id']}/room/join").status_code == 200  # the host may open it early
    external = client.post("/api/live-sessions", json=session_payload()).json()  # has a Meet link
    assert client.post(f"/api/live-sessions/{external['id']}/room/join").status_code == 409
    ROOMS.reset()


def test_teacher_starts_a_course_by_email(client, other_client):
    register(client, email="prof@univ.dz", display_name="Dr. Benali", signup_role="professeur")
    register(other_client, email="doc@univ.dz", display_name="Mme Haddad")
    # Without an institution, a teacher finds someone by their exact e-mail address only
    assert client.get("/api/live-sessions/people", params={"q": "doc"}).json() == {"people": [], "scope": "email"}
    assert client.get("/api/live-sessions/people", params={"q": "DOC@univ.dz"}).json()["people"][0]["name"] == "Mme Haddad"
    created = client.post(
        "/api/live-sessions",
        json={"title": "Révision", "scope": "invited", "invite_emails": ["Doc@univ.dz"], "instant": True, "starts_at": at(0)},
    )
    assert created.status_code == 201 and created.json()["invitees"] == ["Mme Haddad"] and created.json()["kind"] == "cours"
    assert [s["title"] for s in other_client.get("/api/live-sessions").json()["sessions"]] == ["Révision"]
    unknown = client.post(
        "/api/live-sessions",
        json={"title": "X", "scope": "invited", "invite_emails": ["personne@nulle.part"], "instant": True, "starts_at": at(0)},
    )
    assert unknown.status_code == 422
    # Guessing account numbers does not work outside one's institution
    guessed = client.post(
        "/api/live-sessions", json={"title": "X", "scope": "invited", "invitees": [2], "instant": True, "starts_at": at(0)}
    )
    assert guessed.status_code == 422


def test_conferences_bring_teachers_together(client, other_client):
    from fastapi.testclient import TestClient

    from app.main import create_app

    register(client, email="org@univ.dz", display_name="Organisateur")
    cli_main(["make-admin", "org@univ.dz"])
    register(other_client, email="prof@univ.dz", display_name="Dr. Benali", signup_role="professeur")
    with TestClient(create_app()) as student:
        register(student, email="etu@univ.dz", display_name="Étudiant")
        # Only teachers are proposed for a conference
        found = client.get("/api/live-sessions/people", params={"kind": "conference"}).json()["people"]
        assert [p["email"] for p in found] == ["prof@univ.dz"]
        refused = client.post(
            "/api/live-sessions",
            json={"title": "Colloque", "kind": "conference", "scope": "invited", "invite_emails": ["etu@univ.dz"],
                  "starts_at": at(2)},
        )
        assert refused.status_code == 422
        conf = client.post(
            "/api/live-sessions",
            json={"title": "Colloque", "kind": "conference", "scope": "platform", "starts_at": at(2)},
        ).json()
        assert conf["kind"] == "conference"
        # Teachers see the conference; students do not
        assert [s["title"] for s in other_client.get("/api/live-sessions").json()["sessions"]] == ["Colloque"]
        assert student.get("/api/live-sessions").json()["sessions"] == []
