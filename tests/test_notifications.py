"""SRS §4.12: notifications and reminders."""
from datetime import datetime, timedelta, timezone

from app.cli import main as cli_main
from app.db import session_scope
from app.models import LessonProgress, User
from app.services import notifications as service

from .conftest import register
from .test_administration import new_course
from .test_courses import answers


def titles(client):
    return [n["title"] for n in client.get("/api/notifications").json()["items"]]


def test_notifications_require_an_account(client):
    assert client.get("/api/notifications").status_code == 401


def test_milestones_after_a_lesson_and_a_test(client):
    register(client)
    client.post(
        "/api/courses/lecturing-in-english/lessons/opening-a-lecture/submit",
        json={"answers": answers("opening-a-lecture")},
    )
    client.post(
        "/api/me/diagnostics",
        json={"score": 50, "cefr": "B1", "skill_scores": {}, "strengths": [], "weaknesses": [], "roadmap": []},
    )
    data = client.get("/api/notifications").json()
    names = [n["title"] for n in data["items"]]
    assert "Première leçon réussie 🎉" in names and "Sans faute !" in names
    assert "Votre parcours personnalisé est prêt" in names
    assert data["unread"] == len(data["items"])

    # The same milestone is never sent twice.
    client.post(
        "/api/courses/lecturing-in-english/lessons/opening-a-lecture/submit",
        json={"answers": answers("opening-a-lecture")},
    )
    assert titles(client).count("Première leçon réussie 🎉") == 1

    first = data["items"][0]["id"]
    assert client.post(f"/api/notifications/{first}/read").json()["unread"] == data["unread"] - 1
    assert client.post("/api/notifications/read-all").json()["unread"] == 0


def test_reminders_for_idle_lessons_and_missing_test(client):
    user = register(client)
    client.post("/api/courses/lecturing-in-english/lessons/opening-a-lecture/start")
    assert not [t for t in titles(client) if t.startswith("Reprenez")]  # too recent

    old = datetime.now(timezone.utc) - timedelta(days=5)
    with session_scope() as db:
        row = db.query(LessonProgress).filter_by(user_id=user["id"]).one()
        row.started_at = row.updated_at = old
        db.get(User, user["id"]).created_at = old
    names = titles(client)
    assert any(t.startswith("Reprenez") for t in names)
    assert "Passez votre test de positionnement" in names
    # Generated once per week only.
    assert titles(client).count("Passez votre test de positionnement") == 1


def test_preferences_turn_off_optional_kinds(client):
    register(client)
    prefs = client.get("/api/me/notification-preferences").json()
    assert prefs["preferences"] == {k: True for k in service.OPTIONAL}
    assert any(k["id"] == "announcement" and not k["optional"] for k in prefs["kinds"])
    client.put("/api/me/notification-preferences", json={"milestone": False})
    assert client.put("/api/me/notification-preferences", json={"announcement": False}).status_code == 400
    client.post(
        "/api/courses/lecturing-in-english/lessons/opening-a-lecture/submit",
        json={"answers": answers("opening-a-lecture")},
    )
    assert "Première leçon réussie 🎉" not in titles(client)
    assert client.get("/api/me/export").json()["notification_preferences"]["milestone"] is False


def test_announcements_and_new_courses(client, other_client):
    register(client, email="admin@plateforme.dz")
    cli_main(["make-admin", "admin@plateforme.dz"])
    register(other_client, email="prof@univ.dz")

    assert other_client.post("/api/admin/announcements", json={"title": "Bonjour"}).status_code == 403
    assert client.post("/api/admin/announcements", json={"title": "Maintenance", "link": "https://x.dz"}).status_code == 400
    sent = client.post("/api/admin/announcements", json={"title": "Maintenance samedi", "body": "De 8 h à 10 h.", "link": "/tableau-de-bord"})
    assert sent.json()["sent"] == 2
    assert "Maintenance samedi" in titles(other_client)

    client.post("/api/admin/content/courses", json={"data": new_course()})
    client.post("/api/admin/content/courses/english-for-chemistry/publish")
    assert "Nouveau cours : English for Chemistry" in titles(other_client)
    actions = [e["action"] for e in client.get("/api/admin/audit").json()]
    assert "announcement.send" in actions
