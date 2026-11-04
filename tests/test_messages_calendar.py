from datetime import datetime, timedelta, timezone

from .conftest import register


def same_org(client, other_client):
    """`client` crée l'établissement (admin), `other_client` le rejoint (membre). Renvoie les deux identifiants."""
    admin = register(client)
    client.post("/api/org", json={"name": "Université de Constantine"})
    token = client.post("/api/org/invitations", json={}).json()["link"].rsplit("/", 1)[1]
    member = register(other_client, email="doc@univ.dz", display_name="Mme Haddad")
    assert other_client.post(f"/api/invitations/{token}/accept").status_code == 200
    return admin["id"], member["id"]


# ---------- Messagerie ----------

def test_messaging_requires_an_account_and_an_organization(client):
    assert client.get("/api/messages/contacts").status_code == 401
    register(client)
    assert client.get("/api/messages/contacts").json() == {"organization": None, "contacts": []}
    assert client.post("/api/messages/with/1", json={"body": "Bonjour"}).status_code == 403


def test_members_exchange_messages_and_unread_counts(client, other_client):
    admin_id, member_id = same_org(client, other_client)

    contacts = client.get("/api/messages/contacts").json()
    assert contacts["organization"] == "Université de Constantine"
    assert [c["display_name"] for c in contacts["contacts"]] == ["Mme Haddad"]

    sent = client.post(f"/api/messages/with/{member_id}", json={"body": "  Bonjour, la séance de demain est maintenue.  "})
    assert sent.status_code == 201 and sent.json()["body"] == "Bonjour, la séance de demain est maintenue."
    assert sent.json()["from_me"] is True

    assert other_client.get("/api/messages/unread").json() == {"count": 1}
    listed = other_client.get("/api/messages/contacts").json()["contacts"][0]
    assert listed["unread"] == 1 and listed["last_message"]["from_me"] is False

    thread = other_client.get(f"/api/messages/with/{admin_id}").json()
    assert [m["body"] for m in thread["messages"]] == ["Bonjour, la séance de demain est maintenue."]
    assert other_client.get("/api/messages/unread").json() == {"count": 0}  # ouvrir la conversation = lu

    other_client.post(f"/api/messages/with/{admin_id}", json={"body": "Merci, c’est noté."})
    bodies = [(m["body"], m["from_me"]) for m in client.get(f"/api/messages/with/{member_id}").json()["messages"]]
    assert bodies == [("Bonjour, la séance de demain est maintenue.", True), ("Merci, c’est noté.", False)]


def test_cannot_message_outside_the_organization_or_send_empty(client, other_client):
    admin_id, member_id = same_org(client, other_client)
    assert client.post(f"/api/messages/with/{member_id}", json={"body": "   "}).status_code == 422
    assert client.post(f"/api/messages/with/{admin_id}", json={"body": "moi"}).status_code == 422
    assert client.post("/api/messages/with/9999", json={"body": "Bonjour"}).status_code == 404

    other_client.post("/api/org/leave")
    assert client.post(f"/api/messages/with/{member_id}", json={"body": "Bonjour"}).status_code == 404
    assert other_client.get(f"/api/messages/with/{admin_id}").status_code == 403


# ---------- Calendrier ----------

def at(days: int, hour: int = 10) -> str:
    base = datetime.now(timezone.utc).replace(hour=hour, minute=0, second=0, microsecond=0)
    return (base + timedelta(days=days)).isoformat()


def window(start_days: int = -1, end_days: int = 30) -> dict:
    return {"start": at(start_days, 0), "end": at(end_days, 23)}


def test_personal_events_are_private(client, other_client):
    register(client)
    created = client.post("/api/calendar/events", json={"title": "Préparer l’abstract", "kind": "echeance", "starts_at": at(3)})
    assert created.status_code == 201
    event = created.json()
    assert event["scope"] == "personal" and event["can_edit"] is True

    assert [e["title"] for e in client.get("/api/calendar/events", params=window()).json()] == ["Préparer l’abstract"]
    assert client.get("/api/calendar/upcoming").json()[0]["id"] == event["id"]

    register(other_client, email="autre@univ.dz")
    assert other_client.get("/api/calendar/events", params=window()).json() == []
    assert other_client.delete(f"/api/calendar/events/{event['id']}").status_code == 404

    assert client.delete(f"/api/calendar/events/{event['id']}").status_code == 204
    assert client.get("/api/calendar/upcoming").json() == []


def test_organization_events_are_published_by_admins(client, other_client):
    same_org(client, other_client)
    payload = {"title": "Examen B2 — salle 3", "kind": "examen", "starts_at": at(5, 9), "ends_at": at(5, 11), "scope": "organization"}
    assert other_client.post("/api/calendar/events", json=payload).status_code == 403

    event = client.post("/api/calendar/events", json=payload).json()
    seen = other_client.get("/api/calendar/events", params=window()).json()
    assert [(e["title"], e["scope"], e["can_edit"]) for e in seen] == [("Examen B2 — salle 3", "organization", False)]
    assert other_client.delete(f"/api/calendar/events/{event['id']}").status_code == 404
    assert client.delete(f"/api/calendar/events/{event['id']}").status_code == 204


def test_calendar_validation(client):
    register(client)
    bad_order = {"title": "Cours", "starts_at": at(2, 14), "ends_at": at(2, 12)}
    assert client.post("/api/calendar/events", json=bad_order).status_code == 422
    assert client.post("/api/calendar/events", json={"title": "   ", "starts_at": at(1)}).status_code == 422
    assert client.post("/api/calendar/events", json={"title": "Cours", "kind": "fête", "starts_at": at(1)}).status_code == 422
    assert client.get("/api/calendar/events", params={"start": at(0), "end": at(400)}).status_code == 422


def test_export_and_account_deletion_cover_messages_and_events(client, other_client):
    admin_id, member_id = same_org(client, other_client)
    client.post(f"/api/messages/with/{member_id}", json={"body": "Bonjour"})
    other_client.post("/api/calendar/events", json={"title": "Séance individuelle", "kind": "seance", "starts_at": at(2)})

    exported = other_client.get("/api/me/export").json()
    assert [m["direction"] for m in exported["direct_messages"]] == ["received"]
    assert [e["title"] for e in exported["calendar_events"]] == ["Séance individuelle"]

    assert other_client.request("DELETE", "/api/me", json={"password": "motdepasse123"}).status_code in (200, 204)
    assert client.get("/api/messages/contacts").json()["contacts"] == []


def test_event_times_with_an_offset_are_kept_exact(client):
    register(client)
    created = client.post("/api/calendar/events", json={"title": "Cours", "starts_at": "2030-03-04T09:00:00+01:00"}).json()
    assert created["starts_at"].startswith("2030-03-04T08:00:00")  # 9 h à Alger = 8 h UTC
    listed = client.get("/api/calendar/events", params={"start": "2030-03-04T00:00:00+01:00", "end": "2030-03-05T00:00:00+01:00"}).json()
    assert [e["starts_at"][:19] for e in listed] == ["2030-03-04T08:00:00"]
