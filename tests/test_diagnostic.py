import random

from app.data.diagnostic_bank import LEVELS, QUESTIONS, QUESTIONS_BY_ID, SKILLS
from app.services import diagnostic as engine

from .conftest import register


def run(state, policy):
    """Answer every question with policy(question) -> bool (True = answer correctly)."""
    while state["current"]:
        question = QUESTIONS_BY_ID[state["current"]]
        choice = question["answer"] if policy(question) else next(
            c["id"] for c in question["choices"] if c["id"] != question["answer"]
        )
        engine.answer(state, question["id"], choice)
    return engine.compute_result(state)


def test_bank_is_complete_and_well_formed():
    for skill in SKILLS:
        for level in LEVELS:
            items = [q for q in QUESTIONS if q["skill"] == skill and q["level"] == level]
            assert len(items) == 2, (skill, level)
    assert len(QUESTIONS_BY_ID) == len(QUESTIONS)
    for q in QUESTIONS:
        ids = [c["id"] for c in q["choices"]]
        assert q["answer"] in ids and len(ids) == len(set(ids)) >= 3
        assert q["explanation"]


def test_all_correct_reaches_c1_and_all_wrong_gives_a2():
    best = run(engine.new_state(random.Random(1)), lambda q: True)
    worst = run(engine.new_state(random.Random(1)), lambda q: False)
    assert best["cefr"] == "C1" and best["score"] >= 80
    assert worst["cefr"] == "A2" and worst["score"] <= 20


def test_difficulty_adapts_per_skill():
    state = engine.new_state(random.Random(2))
    run(state, lambda q: q["skill"] == "amphi")
    amphi_levels = [a["level"] for a in state["answers"] if a["skill"] == "amphi"]
    vocab_levels = [a["level"] for a in state["answers"] if a["skill"] == "vocab"]
    assert amphi_levels == sorted(amphi_levels) and amphi_levels[-1] > amphi_levels[0]
    assert vocab_levels == sorted(vocab_levels, reverse=True) and vocab_levels[-1] < vocab_levels[0]


def test_result_shape_and_no_repeated_questions():
    state = engine.new_state(random.Random(3))
    result = run(state, lambda q: q["skill"] in ("amphi", "vocab"))
    ids = [a["question_id"] for a in state["answers"]]
    assert len(ids) == engine.TOTAL_QUESTIONS == len(set(ids))
    assert set(result["strengths"]) == {"amphi", "vocab"}
    assert set(result["weaknesses"]) == {"interaction", "recherche"}
    assert result["roadmap"][0]["agent"] in ("speaking", "recherche")
    assert len({m["agent"] for m in result["roadmap"]}) == len(result["roadmap"])
    assert len(result["review"]) == engine.TOTAL_QUESTIONS


def test_public_question_hides_the_answer(client):
    data = client.post("/api/diagnostic/attempts").json()
    question = data["question"]
    assert "answer" not in question and "explanation" not in question
    assert question["index"] == 1 and question["total"] == engine.TOTAL_QUESTIONS


def answer_all_via_api(test_client, correct=True):
    data = test_client.post("/api/diagnostic/attempts").json()
    attempt_id = data["attempt_id"]
    while data["question"]:
        q = QUESTIONS_BY_ID[data["question"]["id"]]
        choice = q["answer"] if correct else next(c["id"] for c in q["choices"] if c["id"] != q["answer"])
        response = test_client.post(
            f"/api/diagnostic/attempts/{attempt_id}/answer", json={"question_id": q["id"], "choice_id": choice}
        )
        assert response.status_code == 200, response.text
        data = response.json()
    return attempt_id, data["result"]


def test_guest_attempt_returns_result_without_saving(client):
    attempt_id, result = answer_all_via_api(client)
    assert result["cefr"] == "C1" and "saved_id" not in result
    assert client.get(f"/api/diagnostic/attempts/{attempt_id}").json()["result"]["cefr"] == "C1"


def test_logged_in_attempt_is_saved_to_history(client):
    register(client)
    _, result = answer_all_via_api(client, correct=False)
    history = client.get("/api/me/diagnostics").json()
    assert history[0]["id"] == result["saved_id"] and history[0]["cefr"] == "A2"


def test_answer_validation(client):
    data = client.post("/api/diagnostic/attempts").json()
    url = f"/api/diagnostic/attempts/{data['attempt_id']}/answer"
    current = data["question"]["id"]
    other = next(q["id"] for q in QUESTIONS if q["id"] != current)
    assert client.post(url, json={"question_id": other, "choice_id": "a"}).status_code == 409
    assert client.post(url, json={"question_id": current, "choice_id": "z"}).status_code == 409
    assert client.post("/api/diagnostic/attempts/nope/answer", json={"question_id": current, "choice_id": "a"}).status_code == 404


def test_attempt_is_private(client, other_client):
    register(client)
    attempt_id = client.post("/api/diagnostic/attempts").json()["attempt_id"]
    assert other_client.get(f"/api/diagnostic/attempts/{attempt_id}").status_code == 404


def test_finished_attempt_rejects_more_answers(client):
    attempt_id, _ = answer_all_via_api(client)
    response = client.post(
        f"/api/diagnostic/attempts/{attempt_id}/answer", json={"question_id": "amphi-a2-1", "choice_id": "a"}
    )
    assert response.status_code == 409
