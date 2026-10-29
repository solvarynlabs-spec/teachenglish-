from app.db import get_messages


def send(client, **overrides):
    payload = {"agent_id": "expliquer", "message": "Explique « dériver »."}
    payload.update(overrides)
    return client.post("/api/chat", json=payload)


def test_chat_returns_reply_and_persists(client, fake_llm):
    response = send(client)
    assert response.status_code == 200
    data = response.json()
    assert data["reply"] == "Fake reply."
    assert data["agent_name"] == "Expliquer"
    assert data["model"] == "qwen2.5:7b"
    assert data["domain"] == "pedagogie" and data["audience"] == "professeur"

    stored = get_messages(data["conversation_id"])
    assert [m["role"] for m in stored] == ["user", "assistant"]

    system = fake_llm.calls[0]["messages"][0]
    assert system["role"] == "system"
    assert "TeachInEnglish" in system["content"]


def test_chat_sends_history_on_follow_up(client, fake_llm):
    first = send(client).json()
    send(client, message="Et en physique ?", conversation_id=first["conversation_id"])
    roles = [m["role"] for m in fake_llm.calls[1]["messages"]]
    assert roles == ["system", "user", "assistant", "user"]


def test_switching_agent_resets_history(client, fake_llm):
    first = send(client).json()
    send(client, agent_id="quiz", message="Quiz !", conversation_id=first["conversation_id"])
    roles = [m["role"] for m in fake_llm.calls[1]["messages"]]
    assert roles == ["system", "user"]
    assert {m["agent_id"] for m in get_messages(first["conversation_id"])} == {"quiz"}


def test_chat_normalises_ids_and_aliases(client):
    data = send(client, agent_id=" QUIZ ", domain="Sante", audience="Doctorant").json()
    assert (data["agent_id"], data["domain"], data["audience"]) == ("quiz", "medecine", "doctorant")


def test_chat_validation_errors(client):
    assert send(client, agent_id="nope").status_code == 400
    assert send(client, audience="nope").status_code == 400
    assert send(client, message="").status_code == 422
    assert send(client, message="   ").status_code == 422
    assert send(client, message="x" * 8001).status_code == 422


def test_chat_unknown_model(client):
    assert send(client, model="mistral:7b").status_code == 400


def test_chat_model_not_checked_when_list_fails(client, fake_llm):
    fake_llm.fail_list = True
    assert send(client, model="mistral:7b").status_code == 200


def test_chat_llm_failure_returns_503_without_saving(client, fake_llm):
    fake_llm.fail_chat = True
    response = send(client, conversation_id="conv-1")
    assert response.status_code == 503
    assert get_messages("conv-1") == []


def test_delete_conversation(client):
    conv = send(client).json()["conversation_id"]
    response = client.delete(f"/api/conversations/{conv}")
    assert response.json() == {"status": "deleted", "conversation_id": conv}
    assert get_messages(conv) == []
