"""SRS §3.5: institutional coordinator — programmes, aggregated report, export, e-mail enrolment."""
from app.cli import main as cli_main
from app.services.email import OUTBOX

from .conftest import register
from .test_courses import answers


def setup_org(client, other_client):
    """`client` creates the institution (org admin); `other_client` joins as a member."""
    register(client)
    client.post("/api/org", json={"name": "Université de Béjaïa"})
    token = client.post("/api/org/invitations", json={}).json()["link"].rsplit("/", 1)[1]
    member = register(other_client, email="doc@univ.dz", display_name="Mme Haddad")
    assert other_client.post(f"/api/invitations/{token}/accept").status_code == 200
    return member


def test_members_cannot_coordinate(client, other_client):
    setup_org(client, other_client)
    assert other_client.get("/api/org/report").status_code == 403
    assert other_client.post("/api/org/programs", json={"title": "X", "course_ids": ["academic-writing"]}).status_code == 403
    assert other_client.get("/api/org/programs").json()["can_manage"] is False


def test_platform_coordinator_role_gives_access(client, other_client):
    member = setup_org(client, other_client)
    cli_main(["make-admin", "prof@univ.dz"])  # the org admin is also platform admin here
    client.patch(f"/api/admin/users/{member['id']}", json={"role": "coordinator"})
    assert other_client.get("/api/org/report").status_code == 200
    assert other_client.get("/api/org/programs").json()["can_manage"] is True


def test_programme_lifecycle_and_member_progress(client, other_client):
    setup_org(client, other_client)
    bad = client.post("/api/org/programs", json={"title": "Écriture", "course_ids": ["inconnu"]})
    assert bad.status_code == 400
    created = client.post(
        "/api/org/programs",
        json={"title": "Écrire en anglais", "description": "Pour les doctorants", "course_ids": ["academic-writing"], "due_date": "2026-12-31"},
    )
    assert created.status_code == 201
    program = created.json()
    assert program["courses"][0]["title"] == "Academic Writing" and program["due_date"] == "2026-12-31"

    # The member is notified and sees the programme with their own progress.
    titles = [n["title"] for n in other_client.get("/api/notifications").json()["items"]]
    assert "Nouveau programme : Écrire en anglais" in titles
    other_client.post(
        "/api/courses/academic-writing/lessons/academic-paragraph/submit",
        json={"answers": answers("academic-paragraph", course_id="academic-writing")},
    )
    mine = other_client.get("/api/org/programs").json()["programs"][0]
    assert mine["progress"] == {"completed": 1, "total": 4, "done": False}

    report = client.get("/api/org/report").json()
    assert report["members"] == 2 and report["active_members"] == 1
    assert report["programs"][0]["members_in_progress"] == 1 and report["programs"][0]["members_not_started"] == 1
    assert report["level_distribution"] is None  # fewer than 5 members: no distribution
    assert report["courses"][0]["id"] == "academic-writing"

    updated = client.put(f"/api/org/programs/{program['id']}", json={"title": "Écrire et publier", "course_ids": ["academic-writing", "research-and-publications"]})
    assert updated.json()["title"] == "Écrire et publier" and len(updated.json()["courses"]) == 2
    assert client.delete(f"/api/org/programs/{program['id']}").status_code == 204
    assert other_client.get("/api/org/programs").json()["programs"] == []


def test_report_is_aggregated_and_export_is_audited(client, other_client):
    setup_org(client, other_client)
    other_client.post("/api/chat", json={"agent_id": "quiz", "message": "Mon message privé"})
    report = client.get("/api/org/report").json()
    text = str(report)
    assert "Mon message privé" not in text and "doc@univ.dz" not in text  # no conversations, no individuals
    csv = client.get("/api/org/report.csv")
    assert csv.status_code == 200 and "Université de Béjaïa" in csv.text and "Membres actifs" in csv.text
    cli_main(["make-admin", "prof@univ.dz"])
    actions = [e["action"] for e in client.get("/api/admin/audit").json()]
    assert "export.org_report" in actions


def test_invitations_by_email(client, other_client):
    setup_org(client, other_client)
    OUTBOX.clear()
    result = client.post(
        "/api/org/invite-emails",
        json={"emails": ["nouveau@univ.dz", "DOC@univ.dz", "nouveau@univ.dz"], "message": "Bienvenue dans le programme."},
    ).json()
    assert result == {"sent": ["nouveau@univ.dz"], "already_members": ["doc@univ.dz"]}
    assert len(OUTBOX) == 1 and "Bienvenue dans le programme." in OUTBOX[0].get_content()
    assert "/rejoindre/" in OUTBOX[0].get_content()
    assert client.post("/api/org/invite-emails", json={"emails": ["pas-une-adresse"]}).status_code == 422
