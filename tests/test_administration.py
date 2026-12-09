"""SRS phase 6: content management, disciplines, AI limits and monitoring, AI reports, errors and exports."""
import copy

from app.cli import main as cli_main
from app.data.courses import COURSES_BY_ID

from .conftest import register
from .test_writing import REPLY, TEXT


def admin(client):
    register(client, email="admin@plateforme.dz")
    cli_main(["make-admin", "admin@plateforme.dz"])


def instructor(client, other_client):
    admin(client)
    me = register(other_client, email="formatrice@univ.dz")
    client.patch(f"/api/admin/users/{me['id']}", json={"role": "instructor"})
    return me


def new_course(course_id="english-for-chemistry"):
    data = copy.deepcopy(COURSES_BY_ID["academic-writing"])
    data["id"] = course_id
    data["title"] = "English for Chemistry"
    data["title_fr"] = "Anglais pour la chimie"
    data["category"] = "C"
    data["lessons"] = data["lessons"][:1]
    return data


# ---------- Contenus ----------

def test_learners_cannot_manage_content(client):
    register(client)
    assert client.get("/api/admin/content/courses").status_code == 403
    assert client.get("/api/admin/reports").status_code == 403


def test_instructor_edits_a_course_draft_then_publishes_it(client, other_client):
    instructor(client, other_client)
    listing = {c["id"]: c for c in other_client.get("/api/admin/content/courses").json()}
    assert listing["academic-writing"]["origin"] == "base" and listing["academic-writing"]["status"] == "published"

    detail = other_client.get("/api/admin/content/courses/academic-writing").json()
    data = detail["data"]
    data["title"] = "Academic Writing (révisé)"
    data["lessons"][0]["exercises"][0]["prompt"] = "Nouvelle consigne"
    saved = other_client.put("/api/admin/content/courses/academic-writing", json={"data": data}).json()
    assert saved["has_draft"] is True
    # Learners still see the published version while the draft is being written.
    titles = {c["id"]: c["title"] for c in client.get("/api/courses").json()["courses"]}
    assert titles["academic-writing"] == "Academic Writing"

    published = other_client.post("/api/admin/content/courses/academic-writing/publish").json()
    assert published["has_draft"] is False and published["validated_at"]
    titles = {c["id"]: c["title"] for c in client.get("/api/courses").json()["courses"]}
    assert titles["academic-writing"] == "Academic Writing (révisé)"
    lesson = client.get("/api/courses/academic-writing/lessons/academic-paragraph").json()
    assert lesson["exercises"][0]["prompt"] == "Nouvelle consigne"

    # Reset to the original version (base catalogue).
    other_client.post("/api/admin/content/courses/academic-writing/reset")
    titles = {c["id"]: c["title"] for c in client.get("/api/courses").json()["courses"]}
    assert titles["academic-writing"] == "Academic Writing"
    actions = [e["action"] for e in client.get("/api/admin/audit").json()]
    assert "content.publish" in actions and "content.reset" in actions


def test_create_validate_archive_a_new_course(client):
    admin(client)
    bad = new_course()
    bad["lessons"][0]["exercises"][0]["answer"] = "z"
    refused = client.post("/api/admin/content/courses", json={"data": bad})
    assert refused.status_code == 422 and "bonne réponse" in refused.json()["detail"]
    bad = new_course("Mauvais ID")
    assert client.post("/api/admin/content/courses", json={"data": bad}).status_code == 422

    created = client.post("/api/admin/content/courses", json={"data": new_course()})
    assert created.status_code == 201
    assert client.post("/api/admin/content/courses", json={"data": new_course()}).status_code == 409
    ids = {c["id"] for c in client.get("/api/courses").json()["courses"]}
    assert "english-for-chemistry" not in ids  # draft only

    client.post("/api/admin/content/courses/english-for-chemistry/publish")
    courses = {c["id"]: c for c in client.get("/api/courses").json()["courses"]}
    assert courses["english-for-chemistry"]["category"] == "C"

    client.post("/api/admin/content/courses/english-for-chemistry/archive", json={"archived": True})
    assert "english-for-chemistry" not in {c["id"] for c in client.get("/api/courses").json()["courses"]}
    assert client.post("/api/admin/content/courses/english-for-chemistry/reset").status_code == 409


def test_discarding_a_draft(client):
    admin(client)
    data = client.get("/api/admin/content/courses/academic-writing").json()["data"]
    client.put("/api/admin/content/courses/academic-writing", json={"data": data})
    assert client.delete("/api/admin/content/courses/academic-writing/draft").status_code == 200
    assert client.delete("/api/admin/content/courses/academic-writing/draft").status_code == 409


# ---------- Disciplines ----------

def test_admin_adds_a_discipline_usable_in_profiles(client, other_client):
    admin(client)
    created = client.post("/api/admin/disciplines", json={"id": "agronomie", "label": "Agronomie"})
    assert created.status_code == 201
    assert client.post("/api/admin/disciplines", json={"id": "agronomie", "label": "Agronomie"}).status_code == 409
    assert client.post("/api/admin/disciplines", json={"id": "physique", "label": "X"}).status_code == 409
    assert "agronomie" in {d["id"] for d in client.get("/api/domains").json()}

    register(other_client, email="chimiste@univ.dz")
    assert other_client.put("/api/me/profile", json={"domain": "agronomie"}).status_code == 200

    client.patch("/api/admin/disciplines/agronomie", json={"active": False})
    assert "agronomie" not in {d["id"] for d in client.get("/api/domains").json()}
    assert client.patch("/api/admin/disciplines/physique", json={"label": "Y"}).status_code == 409


# ---------- Limites et supervision de l'IA ----------

def test_limits_apply_to_users_institutions_and_guests(client, other_client, fake_llm):
    admin(client)
    register(other_client, email="prof@univ.dz")
    limits = client.put("/api/admin/limits", json={"plans": {"free": 2}, "corrections_daily": 1, "voice_max_seconds": 90}).json()
    assert limits["plans"]["free"] == 2 and limits["corrections_daily"] == 1
    assert other_client.get("/api/me/usage").json()["limit"] == 2
    assert client.put("/api/admin/limits", json={"plans": {"gold": 5}}).status_code == 400
    assert client.put("/api/admin/limits", json={"voice_max_seconds": 5}).status_code == 400
    assert client.get("/api/limits").json()["voice_max_seconds"] == 90

    fake_llm.reply = REPLY
    assert other_client.post("/api/writing/correct", json={"text": TEXT}).status_code == 200
    capped = other_client.post("/api/writing/correct", json={"text": TEXT})
    assert capped.status_code == 429 and "corrections" in capped.json()["detail"]

    users = {u["email"]: u for u in client.get("/api/admin/users").json()}
    client.put(f"/api/admin/users/{users['prof@univ.dz']['id']}/limit", json={"daily_limit": 50})
    usage = other_client.get("/api/me/usage").json()
    assert usage["limit"] == 50 and usage["source"] == "user_override"

    usage_report = client.get("/api/admin/ai-usage").json()
    assert usage_report["totals"]["corrections"] == 1 and len(usage_report["days"]) == 14
    assert "limits.update" in [e["action"] for e in client.get("/api/admin/audit").json()]


# ---------- Signalements ----------

def test_reports_of_incorrect_ai_output(client, other_client):
    instructor(client, other_client)
    sent = client.post(
        "/api/ai-reports",
        json={"source": "chat", "agent_id": "expliquer", "excerpt": "« Actual » signifie « actuel ».", "reason": "incorrect", "comment": "Faux ami !"},
    )
    assert sent.status_code == 201
    assert client.post("/api/ai-reports", json={"source": "x", "excerpt": "a", "reason": "incorrect"}).status_code == 400
    assert client.post("/api/ai-reports", json={"source": "chat", "excerpt": "a", "reason": "boring"}).status_code == 400

    queue = other_client.get("/api/admin/reports").json()
    assert queue["counts"]["open"] == 1 and queue["reports"][0]["comment"] == "Faux ami !"
    report_id = queue["reports"][0]["id"]
    other_client.patch(f"/api/admin/reports/{report_id}", json={"status": "resolved", "resolution_note": "Prompt corrigé."})
    assert other_client.get("/api/admin/reports").json()["counts"] == {"open": 0, "resolved": 1, "dismissed": 0}


# ---------- Erreurs et exports ----------

def test_errors_and_exports(client):
    admin(client)
    errors = client.get("/api/admin/errors").json()
    assert "total_since_start" in errors and isinstance(errors["recent"], list)
    users_csv = client.get("/api/admin/export/users.csv")
    assert users_csv.status_code == 200 and "text/csv" in users_csv.headers["content-type"]
    assert "admin@plateforme.dz" in users_csv.text and "niveau estimé" in users_csv.text
    activity = client.get("/api/admin/export/activity.csv")
    assert activity.status_code == 200 and activity.text.count("\n") == 91
    actions = [e["action"] for e in client.get("/api/admin/audit").json()]
    assert {"export.users", "export.activity"} <= set(actions)
