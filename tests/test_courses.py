import json

from app.data.courses import COURSES, COURSES_BY_ID, DOMAIN_GROUP, GROUPS
from app.services.agents import AGENTS, DOMAINS

from .conftest import register

COURSE = "lecturing-in-english"
FIRST, SECOND = "opening-a-lecture", "signposting"


def answers(lesson_id: str, correct: bool = True, course_id: str = COURSE) -> dict:
    lesson = next(l for l in COURSES_BY_ID[course_id]["lessons"] if l["id"] == lesson_id)
    return {
        ex["id"]: ex["answer"] if correct else next(c["id"] for c in ex["choices"] if c["id"] != ex["answer"])
        for ex in lesson["exercises"]
    }


# ---------- Contenu ----------

def test_catalogue_is_well_formed():
    assert len(COURSES) >= 7
    course_ids, exercise_ids = set(), set()
    for course in COURSES:
        assert course["id"] not in course_ids
        course_ids.add(course["id"])
        assert course["group"] in GROUPS
        assert set(course["domains"]) <= set(DOMAINS)
        lesson_ids = [l["id"] for l in course["lessons"]]
        assert len(lesson_ids) == len(set(lesson_ids)) >= 3
        for lesson in course["lessons"]:
            assert lesson["objectives"] and lesson["intro"] and lesson["vocabulary"] and lesson["phrases"]
            assert lesson["example"]["text"] and lesson["pitfalls"]
            assert lesson["practice"]["agent"] in AGENTS
            assert len(lesson["exercises"]) >= 3
            for ex in lesson["exercises"]:
                assert ex["id"] not in exercise_ids
                exercise_ids.add(ex["id"])
                ids = [c["id"] for c in ex["choices"]]
                assert ex["answer"] in ids and len(ids) == len(set(ids)) >= 3
                assert ex["explanation"]
    assert set(DOMAIN_GROUP) == set(DOMAINS)


# ---------- Catalogue ----------

def test_guest_sees_catalogue_without_progress(client):
    data = client.get("/api/courses").json()
    assert {g["id"] for g in data["groups"]} == set(GROUPS)
    course = next(c for c in data["courses"] if c["id"] == COURSE)
    assert course["status"] == "not_started" and course["completed"] == 0
    assert course["lessons_count"] == len(COURSES_BY_ID[COURSE]["lessons"])


def test_recommended_courses_follow_the_profile_discipline(client):
    register(client)
    client.put("/api/me/profile", json={"domain": "medecine"})
    courses = client.get("/api/courses").json()["courses"]
    recommended = {c["id"] for c in courses if c["recommended"]}
    assert "medical-english" in recommended and COURSE in recommended
    assert "engineering-computing-english" not in recommended


def test_unknown_course_and_lesson(client):
    assert client.get("/api/courses/nope").status_code == 404
    assert client.get(f"/api/courses/{COURSE}/lessons/nope").status_code == 404


# ---------- Leçons ----------

def test_lesson_hides_answers(client):
    data = client.get(f"/api/courses/{COURSE}/lessons/{FIRST}").json()
    assert data["index"] == 1 and data["next_lesson_id"] == SECOND
    raw = json.dumps(data["exercises"])
    assert "answer" not in raw and "explanation" not in raw
    assert data["vocabulary"] and data["phrases"] and data["practice"]["agent"]


def test_sequential_unlocking_for_members(client):
    register(client)
    detail = client.get(f"/api/courses/{COURSE}").json()
    assert [l["status"] for l in detail["lessons"]][:2] == ["available", "locked"]
    assert client.get(f"/api/courses/{COURSE}/lessons/{SECOND}").status_code == 403

    assert client.post(f"/api/courses/{COURSE}/lessons/{FIRST}/start").json()["status"] == "in_progress"
    assert client.get(f"/api/courses/{COURSE}").json()["status"] == "in_progress"

    result = client.post(f"/api/courses/{COURSE}/lessons/{FIRST}/submit", json={"answers": answers(FIRST)}).json()
    assert result["score"] == 100 and result["passed"] and result["saved"]

    detail = client.get(f"/api/courses/{COURSE}").json()
    assert [l["status"] for l in detail["lessons"]][:2] == ["completed", "available"]
    assert detail["completed"] == 1 and detail["next_lesson_id"] == SECOND
    assert client.get(f"/api/courses/{COURSE}/lessons/{SECOND}").status_code == 200


def test_guests_can_read_everything_but_nothing_is_saved(client):
    assert client.get(f"/api/courses/{COURSE}/lessons/{SECOND}").status_code == 200
    result = client.post(f"/api/courses/{COURSE}/lessons/{SECOND}/submit", json={"answers": answers(SECOND)}).json()
    assert result["passed"] and result["saved"] is False
    assert client.post(f"/api/courses/{COURSE}/lessons/{FIRST}/start").status_code == 401


def test_failing_keeps_lesson_open_and_best_score_is_kept(client):
    register(client)
    url = f"/api/courses/{COURSE}/lessons/{FIRST}/submit"
    failed = client.post(url, json={"answers": answers(FIRST, correct=False)}).json()
    assert failed["score"] == 0 and not failed["passed"]
    assert all(not c["correct"] and c["explanation"] for c in failed["corrections"])
    lesson = client.get(f"/api/courses/{COURSE}").json()["lessons"][0]
    assert lesson["status"] == "in_progress"

    client.post(url, json={"answers": answers(FIRST)})
    client.post(url, json={"answers": answers(FIRST, correct=False)})
    lesson = client.get(f"/api/courses/{COURSE}").json()["lessons"][0]
    assert lesson["status"] == "completed" and lesson["best_score"] == 100


def test_submit_requires_all_answers(client):
    partial = dict(list(answers(FIRST).items())[:1])
    assert client.post(f"/api/courses/{COURSE}/lessons/{FIRST}/submit", json={"answers": partial}).status_code == 422


def test_course_completion(client):
    register(client)
    for lesson in COURSES_BY_ID[COURSE]["lessons"]:
        response = client.post(f"/api/courses/{COURSE}/lessons/{lesson['id']}/submit", json={"answers": answers(lesson["id"])})
        assert response.status_code == 200, lesson["id"]
    course = client.get(f"/api/courses/{COURSE}").json()
    assert course["status"] == "completed" and course["next_lesson_id"] is None


def test_progress_is_exported_and_deleted_with_the_account(client):
    register(client)
    client.post(f"/api/courses/{COURSE}/lessons/{FIRST}/submit", json={"answers": answers(FIRST)})
    export = json.loads(client.get("/api/me/export").content)
    assert export["course_progress"][0]["lesson_id"] == FIRST
    assert client.request("DELETE", "/api/me", json={"password": "motdepasse123"}).status_code == 204
    register(client)
    assert client.get(f"/api/courses/{COURSE}").json()["completed"] == 0
