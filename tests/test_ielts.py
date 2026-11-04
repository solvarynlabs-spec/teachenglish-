import json

import pytest

from app.data.ielts_bank import QUESTIONS_BY_ID
from app.services import ielts as engine

from .conftest import register

WRITING = (
    "In my opinion universities should do both. On the one hand, students need practical skills to find a job "
    "after graduation. On the other hand, research for its own sake has produced many discoveries that changed "
    "our lives, so it should be protected."
)
GRADING = json.dumps(
    {
        "criteria": {"task": 6, "coherence": 6.5, "lexical": 6, "grammar": 5.5},
        "band": 6,
        "feedback": "Clear position, but ideas need more development.",
        "tips": ["Add examples", "Use more linking words", "Check articles"],
    }
)


def answer_all(client, attempt, correct=True):
    """Answer every multiple-choice question (all right or all wrong); returns the last payload."""
    while attempt["phase"] == "questions":
        question = attempt["question"]
        expected = QUESTIONS_BY_ID[question["id"]]["answer"]
        choice = expected if correct else next(c["id"] for c in question["choices"] if c["id"] != expected)
        response = client.post(
            f"/api/ielts/attempts/{attempt['attempt_id']}/answer",
            json={"question_id": question["id"], "choice_id": choice},
        )
        assert response.status_code == 200, response.text
        attempt = response.json()
    return attempt


def test_round_band_follows_ielts_rules():
    assert engine.round_band(6.25) == 6.5
    assert engine.round_band(6.125) == 6.0
    assert engine.round_band(6.75) == 7.0
    assert engine.round_band(6.6) == 6.5


def test_unknown_module_is_rejected(client):
    assert client.post("/api/ielts/attempts", json={"module": "toefl"}).status_code == 400


def test_full_level_check_saves_bands_for_an_account(client, fake_llm):
    register(client)
    fake_llm.reply = GRADING
    attempt = client.post("/api/ielts/attempts", json={"module": "academic"}).json()
    assert attempt["phase"] == "questions" and attempt["question"]["total"] == engine.TOTAL_QUESTIONS
    assert "answer" not in attempt["question"] and "explanation" not in attempt["question"]

    attempt = answer_all(client, attempt, correct=True)
    assert attempt["phase"] == "writing" and "universities" in attempt["task"]["prompt"]

    too_short = client.post(f"/api/ielts/attempts/{attempt['attempt_id']}/production", json={"skill": "writing", "text": "Too short."})
    assert too_short.status_code == 422

    attempt = client.post(
        f"/api/ielts/attempts/{attempt['attempt_id']}/production", json={"skill": "writing", "text": WRITING}
    ).json()
    assert attempt["phase"] == "speaking"
    assert "IELTS Academic Writing" in fake_llm.calls[-1]["messages"][0]["content"]

    # Skipping speaking: the band is estimated from the receptive skills.
    attempt = client.post(
        f"/api/ielts/attempts/{attempt['attempt_id']}/production", json={"skill": "speaking", "text": ""}
    ).json()
    result = attempt["result"]
    assert attempt["phase"] == "done" and result["saved_id"]
    assert result["bands"]["listening"] >= 7.5 and result["bands"]["reading"] >= 7.5
    assert result["bands"]["writing"] == 6.0  # mean of the criteria, rounded
    assert result["estimated"] == ["speaking"]
    assert result["weakest"] == "writing"
    assert all(item["correct"] for item in result["review"])

    me = client.get("/api/ielts/me").json()
    assert me["module"] == "academic" and me["latest"]["overall"] == result["overall"]
    assert len(me["history"]) == 1


def test_wrong_answers_lower_the_band_and_guests_are_not_saved(client):
    attempt = client.post("/api/ielts/attempts", json={"module": "general"}).json()
    attempt = answer_all(client, attempt, correct=False)
    for skill in ("writing", "speaking"):
        attempt = client.post(
            f"/api/ielts/attempts/{attempt['attempt_id']}/production", json={"skill": skill, "text": ""}
        ).json()
    result = attempt["result"]
    assert result["bands"]["listening"] <= 4.5 and "saved_id" not in result
    assert client.get("/api/ielts/me").status_code == 401


def test_grading_failure_and_unusable_reply(client, fake_llm):
    attempt = answer_all(client, client.post("/api/ielts/attempts", json={"module": "academic"}).json())
    url = f"/api/ielts/attempts/{attempt['attempt_id']}/production"
    fake_llm.reply = "I think this is a good essay."
    assert client.post(url, json={"skill": "writing", "text": WRITING}).status_code == 422
    fake_llm.fail_chat = True
    assert client.post(url, json={"skill": "writing", "text": WRITING}).status_code == 503
    # Out-of-order step
    assert client.post(url, json={"skill": "speaking", "text": ""}).status_code == 422


def test_attempts_are_private(client, other_client):
    register(client)
    attempt = client.post("/api/ielts/attempts", json={"module": "academic"}).json()
    assert other_client.get(f"/api/ielts/attempts/{attempt['attempt_id']}").status_code == 404


def test_profile_target_band(client):
    register(client)
    me = client.put("/api/ielts/me", json={"module": "general", "target_band": 7.25}).json()
    assert me["module"] == "general" and me["target_band"] == 7.5
    me = client.put("/api/ielts/me", json={"module": "academic"}).json()
    assert me["target_band"] == 7.5  # untouched when not sent
    assert client.put("/api/ielts/me", json={"module": "x"}).status_code == 400


@pytest.mark.parametrize("agent", ["ielts_listening", "ielts_reading", "ielts_writing", "ielts_speaking"])
def test_skill_agents_use_the_measured_band(client, fake_llm, agent):
    response = client.post(
        "/api/chat",
        json={"agent_id": agent, "message": "Start", "band": 6.5, "ielts_module": "general", "lang": "en"},
    )
    assert response.status_code == 200, response.text
    system = fake_llm.calls[-1]["messages"][0]["content"]
    assert "band (from the placement agent): 6.5" in system
    assert "IELTS General Training" in system and "TeachInEnglish" in system


def test_skill_agent_reads_the_latest_result_of_an_account(client, fake_llm):
    register(client)
    fake_llm.reply = GRADING
    attempt = answer_all(client, client.post("/api/ielts/attempts", json={"module": "academic"}).json())
    url = f"/api/ielts/attempts/{attempt['attempt_id']}/production"
    client.post(url, json={"skill": "writing", "text": WRITING})
    client.post(url, json={"skill": "speaking", "text": ""})

    fake_llm.reply = "Here is your task."
    client.post("/api/chat", json={"agent_id": "ielts_writing", "message": "Start"})
    system = fake_llm.calls[-1]["messages"][0]["content"]
    assert "writing band (from the placement agent): 6.0" in system and "IELTS Academic" in system


def test_privacy_export_and_deletion_include_ielts(client, fake_llm):
    register(client)
    attempt = answer_all(client, client.post("/api/ielts/attempts", json={"module": "academic"}).json())
    url = f"/api/ielts/attempts/{attempt['attempt_id']}/production"
    client.post(url, json={"skill": "writing", "text": ""})
    client.post(url, json={"skill": "speaking", "text": ""})
    export = client.get("/api/me/export").json()
    assert len(export["ielts_results"]) == 1
    assert client.request("DELETE", "/api/me", json={"password": "motdepasse123"}).status_code == 204
