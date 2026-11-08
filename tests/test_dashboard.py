"""SRS phase 5: learner dashboard (§4.11)."""
import json
from datetime import date, datetime, timedelta, timezone

from app.services.dashboard import _streak

from .conftest import register
from .test_courses import answers

COURSE = "academic-writing"


def submit(client, lesson_id, correct=True):
    return client.post(
        f"/api/courses/{COURSE}/lessons/{lesson_id}/submit", json={"answers": answers(lesson_id, correct, course_id=COURSE)}
    ).json()


def diagnostic(client, score, cefr, skills, weaknesses):
    client.post(
        "/api/me/diagnostics",
        json={"score": score, "cefr": cefr, "skill_scores": skills, "strengths": [], "weaknesses": weaknesses, "roadmap": []},
    )


def test_dashboard_requires_an_account(client):
    assert client.get("/api/me/dashboard").status_code == 401


def test_empty_dashboard(client):
    register(client)
    data = client.get("/api/me/dashboard").json()
    assert data["lessons"]["completed"] == 0 and data["lessons"]["total"] >= 25
    assert data["assessments"] == [] and data["skills"] == [] and data["recent_exercises"] == []
    assert len(data["activity"]["days"]) == 28 and data["activity"]["streak"] == 0
    assert not any(a["earned"] for a in data["achievements"])
    assert data["next"] is not None and data["current_module"] is not None


def test_dashboard_reflects_recorded_activity(client, fake_llm):
    register(client)
    client.put("/api/me/profile", json={"audience": "doctorant", "domain": "informatique", "objectives": ["writing"]})
    diagnostic(client, 40, "B1", {"grammar": 30, "vocab": 50}, ["grammar"])
    diagnostic(client, 55, "B2", {"grammar": 45, "vocab": 60}, ["grammar"])

    submit(client, "academic-paragraph", correct=False)
    submit(client, "academic-paragraph")  # 100 %, completed
    fake_llm.reply = json.dumps({"corrections": [], "summary": "OK"})
    client.post("/api/writing/correct", json={"text": "This is a short academic paragraph about data analysis."})

    data = client.get("/api/me/dashboard").json()
    assert data["lessons"]["completed"] == 1 and data["lessons"]["recently_completed"][0]["title"] == "Structuring an academic paragraph"
    assert [a["cefr"] for a in data["assessments"]] == ["B1", "B2"]
    skills = {s["skill"]: s for s in data["skills"]}
    assert skills["grammar"]["score"] == 45 and skills["grammar"]["change"] == 15  # measured change, not a prediction

    recent = data["recent_exercises"]
    assert [(r["score"], r["passed"]) for r in recent] == [(100, True), (0, False)]
    today = data["activity"]["days"][-1]
    assert today["date"] == datetime.now(timezone.utc).date().isoformat()
    assert today["lessons"] == 2 and today["corrections"] == 1 and today["tests"] == 2
    assert data["activity"]["streak"] == 1 and data["activity"]["active_days"] == 1
    kinds = {e["kind"] for e in data["activity"]["events"]}
    assert kinds == {"lesson", "test", "correction"}

    earned = {a["id"] for a in data["achievements"] if a["earned"]}
    assert earned == {"first_test", "first_lesson", "perfect", "first_correction"}
    assert data["current_module"]["course_id"] == COURSE and data["current_module"]["completed"] == 1
    assert data["next"]["lesson_id"] == "introductions-conclusions"

    export = client.get("/api/me/export").json()
    assert len(export["lesson_attempts"]) == 2


def test_achievements_can_be_turned_off(client):
    register(client)
    assert client.get("/api/me/profile").json()["show_achievements"] is True
    client.put("/api/me/profile", json={"show_achievements": False})
    assert client.get("/api/me/profile").json()["show_achievements"] is False
    assert client.get("/api/me/dashboard").json()["achievements"] is None


def test_streak_counts_consecutive_days():
    today = date(2026, 11, 8)
    days = {today - timedelta(days=n) for n in (0, 1, 2, 4)}
    assert _streak(days, today) == 3
    assert _streak({today - timedelta(days=1), today - timedelta(days=2)}, today) == 2  # still alive until tonight
    assert _streak({today - timedelta(days=3)}, today) == 0
