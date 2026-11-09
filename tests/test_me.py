from app.db import get_messages

from .conftest import register

DIAGNOSTIC = {
    "score": 63,
    "cefr": "B1",
    "skill_scores": {"amphi": 100, "vocab": 50, "interaction": 50, "recherche": 50},
    "strengths": ["amphi", "vocab"],
    "weaknesses": ["interaction", "recherche"],
    "roadmap": [{"agent": "speaking", "title": "Q&A", "minutes": 15}],
}


def test_me_endpoints_require_login(client):
    for method, path in [
        ("get", "/api/me/profile"),
        ("put", "/api/me/profile"),
        ("get", "/api/me/diagnostics"),
        ("post", "/api/me/diagnostics"),
        ("get", "/api/me/progress"),
    ]:
        assert getattr(client, method)(path).status_code == 401, path


def test_profile_starts_empty_then_partial_updates(client):
    register(client)
    empty = client.get("/api/me/profile").json()
    assert empty["display_name"] == "Dr. Benali" and empty["domain"] is None

    updated = client.put("/api/me/profile", json={"domain": "physique", "audience": "chercheur"}).json()
    assert (updated["domain"], updated["audience"]) == ("physique", "chercheur")

    again = client.put("/api/me/profile", json={"journey_step": "train", "display_name": "Pr. Benali"}).json()
    assert again["domain"] == "physique"
    assert again["journey_step"] == "train" and again["display_name"] == "Pr. Benali"
    assert client.get("/api/auth/me").json()["display_name"] == "Pr. Benali"


def test_profile_rejects_unknown_values(client):
    register(client)
    assert client.put("/api/me/profile", json={"domain": "astrologie"}).status_code == 400
    assert client.put("/api/me/profile", json={"preferred_agent": "nope"}).status_code == 400
    assert client.put("/api/me/profile", json={"journey_step": "nope"}).status_code == 400


def test_diagnostics_history(client):
    register(client)
    first = client.post("/api/me/diagnostics", json=DIAGNOSTIC)
    assert first.status_code == 201
    client.post("/api/me/diagnostics", json={**DIAGNOSTIC, "score": 88, "cefr": "C1"})
    history = client.get("/api/me/diagnostics").json()
    assert [d["score"] for d in history] == [88, 63]
    assert history[1]["roadmap"][0]["agent"] == "speaking"


def test_diagnostic_validation(client):
    register(client)
    assert client.post("/api/me/diagnostics", json={**DIAGNOSTIC, "score": 140}).status_code == 422


def test_progress(client):
    register(client)
    empty = client.get("/api/me/progress").json()
    assert empty["total_messages"] == 0 and empty["latest_diagnostic"] is None

    conv = client.post("/api/chat", json={"agent_id": "quiz", "message": "Quiz !"}).json()["conversation_id"]
    client.post("/api/chat", json={"agent_id": "quiz", "message": "Encore", "conversation_id": conv})
    client.post("/api/chat", json={"agent_id": "traduire", "message": "Traduis TD"})
    client.post("/api/me/diagnostics", json=DIAGNOSTIC)
    client.post("/api/me/diagnostics", json={**DIAGNOSTIC, "score": 88, "cefr": "C1"})

    data = client.get("/api/me/progress").json()
    assert data["total_messages"] == 3
    assert data["conversations"] == 2
    assert data["active_days"] == 1
    assert data["messages_by_agent"] == {"quiz": 2, "expliquer": 1}  # « traduire » est fusionné dans « expliquer »
    assert data["diagnostics_count"] == 2
    assert (data["first_score"], data["best_score"]) == (63, 88)
    assert data["latest_diagnostic"]["cefr"] == "C1"


def test_users_do_not_see_each_others_data(client, other_client):
    register(client)
    register(other_client, email="doc@univ.dz")
    client.put("/api/me/profile", json={"domain": "medecine"})
    client.post("/api/me/diagnostics", json=DIAGNOSTIC)
    client.post("/api/chat", json={"agent_id": "quiz", "message": "Quiz !"})

    assert other_client.get("/api/me/profile").json()["domain"] is None
    assert other_client.get("/api/me/diagnostics").json() == []
    assert other_client.get("/api/me/progress").json()["total_messages"] == 0


def test_conversation_cannot_be_extended_or_deleted_by_another_user(client, other_client, fake_llm):
    register(client)
    conv = client.post("/api/chat", json={"agent_id": "quiz", "message": "Secret"}).json()["conversation_id"]

    register(other_client, email="doc@univ.dz")
    hijack = other_client.post(
        "/api/chat", json={"agent_id": "quiz", "message": "Et alors ?", "conversation_id": conv}
    ).json()
    assert hijack["conversation_id"] != conv
    # The other user's prompt contains no message from the first conversation.
    assert [m["role"] for m in fake_llm.calls[-1]["messages"]] == ["system", "user"]

    other_client.delete(f"/api/conversations/{conv}")
    assert len(get_messages(conv)) == 2


def test_guest_cannot_read_an_account_conversation(client, other_client, fake_llm):
    register(client)
    conv = client.post("/api/chat", json={"agent_id": "quiz", "message": "Secret"}).json()["conversation_id"]
    guest = other_client.post(
        "/api/chat", json={"agent_id": "quiz", "message": "Hi", "conversation_id": conv}
    ).json()
    assert guest["conversation_id"] != conv
    assert [m["role"] for m in fake_llm.calls[-1]["messages"]] == ["system", "user"]
