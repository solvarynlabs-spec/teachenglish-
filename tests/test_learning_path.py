"""SRS phase 3: personalised learning path (§4.5) and module E (Academic Writing, §4.6)."""
from app.data.courses import CATEGORY_OF, COURSES_BY_ID, DOMAIN_COURSE, MODULES
from app.services.learning_path import build_path

from .conftest import register
from .test_courses import answers


def categories(path):
    return [m["category"] for m in path["modules"]]


def test_every_module_a_to_e_has_a_course():
    assert set(CATEGORY_OF.values()) == set(MODULES) == {"A", "B", "C", "D", "E"}
    writing = COURSES_BY_ID["academic-writing"]
    assert CATEGORY_OF["academic-writing"] == "E" and len(writing["lessons"]) == 4
    assert set(DOMAIN_COURSE.values()) <= {c for c, cat in CATEGORY_OF.items() if cat == "C"}


def test_objectives_and_weaknesses_order_the_modules():
    writer = build_path(audience="doctorant", domain="informatique", objectives=["writing"], weaknesses=["grammar"])
    assert categories(writer)[0] == "E"
    assert writer["modules"][0]["reasons"][:2] == ["Correspond à vos objectifs", "Compétence à renforcer d’après votre test"]
    lecturer = build_path(audience="professeur", domain="medecine", objectives=["lecturing"], weaknesses=["amphi"])
    assert categories(lecturer)[0] == "A"
    # Module C uses the course of the learner's discipline only.
    c_courses = [m["course_id"] for m in lecturer["modules"] if m["category"] == "C"]
    assert c_courses == ["medical-english"]
    assert lecturer["next"]["course_id"] == lecturer["modules"][0]["course_id"]


def test_students_get_less_teaching_modules():
    student = build_path(audience="licence", domain="economie", objectives=[], weaknesses=[])
    teacher = build_path(audience="professeur", domain="economie", objectives=[], weaknesses=[])
    assert categories(student).index("A") > categories(teacher).index("A")
    assert categories(student)[-1] in ("A", "B")


def test_completed_modules_move_to_the_end_and_struggles_get_extra_practice():
    course = COURSES_BY_ID["academic-writing"]
    progress = {("academic-writing", l["id"]): {"completed": True, "best_score": 100, "attempts": 1} for l in course["lessons"]}
    progress[("lecturing-in-english", "opening-a-lecture")] = {"completed": False, "best_score": 33, "attempts": 3}
    path = build_path(audience="professeur", domain="physique", objectives=["writing"], weaknesses=["vocab"], progress=progress)
    writing = next(m for m in path["modules"] if m["course_id"] == "academic-writing")
    assert writing["done"] and path["modules"][-1]["course_id"] == "academic-writing"
    lecturing = next(m for m in path["modules"] if m["course_id"] == "lecturing-in-english")
    assert "Module déjà commencé" in lecturing["reasons"]
    extra = path["extra_practice"]
    assert extra[0]["kind"] == "lesson" and extra[0]["lesson_id"] == "opening-a-lecture" and "3 tentatives" in extra[0]["reason"]
    assert any(e["kind"] == "skill" and e["skill"] == "vocab" for e in extra)


def test_guest_path_from_query_parameters(client):
    path = client.get("/api/path", params={"audience": "master", "domain": "biologie", "objectives": "research,writing", "weaknesses": "reading"}).json()
    assert path["signed_in"] is False and path["personalised"] is True
    assert categories(path)[0] in ("D", "E")
    assert any(m["course_id"] == "teaching-science" for m in path["modules"])
    neutral = client.get("/api/path").json()
    assert neutral["personalised"] is False and len(neutral["modules"]) == 4  # no discipline: no module C


def test_signed_in_path_uses_profile_diagnostic_and_progress(client):
    register(client)
    client.put("/api/me/profile", json={"audience": "professeur", "domain": "genie", "objectives": ["interaction"]})
    client.post(
        "/api/me/diagnostics",
        json={"score": 40, "cefr": "B1", "skill_scores": {}, "strengths": [], "weaknesses": ["speaking"], "roadmap": []},
    )
    path = client.get("/api/path", params={"objectives": "writing"}).json()  # query ignored for accounts
    assert path["signed_in"] and categories(path)[0] == "B"
    assert any(m["course_id"] == "engineering-computing-english" for m in path["modules"])

    url = "/api/courses/classroom-interaction/lessons/{}/submit"
    first = COURSES_BY_ID["classroom-interaction"]["lessons"][0]["id"]
    for _ in range(2):
        client.post(url.format(first), json={"answers": answers(first, correct=False, course_id="classroom-interaction")})
    path = client.get("/api/path").json()
    interaction = path["modules"][0]
    assert interaction["lessons"][0]["attempts"] == 2 and interaction["lessons"][0]["status"] == "in_progress"
    assert path["extra_practice"][0]["lesson_id"] == first


def test_course_listing_exposes_the_module_category(client):
    courses = {c["id"]: c for c in client.get("/api/courses").json()["courses"]}
    assert courses["academic-writing"]["category"] == "E"
    assert courses["academic-writing"]["category_label"] == "Rédaction académique"
    assert courses["medical-english"]["category"] == "C"
