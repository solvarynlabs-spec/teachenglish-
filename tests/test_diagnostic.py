import json
import random

from app.data.diagnostic_bank import LEVELS, PRODUCTIONS, QUESTIONS, QUESTIONS_BY_ID, SKILLS
from app.services import diagnostic as engine

from .conftest import register

WRITING = (
    "Good morning everyone. My discipline is computer science, and today I would like to introduce the topic of "
    "algorithms. An algorithm is a precise sequence of steps that solves a problem. In this course we will compare "
    "sorting algorithms and discuss why some of them are faster than others on large data sets."
)
SPEECH = (
    "so today i want to explain what a variable is in programming a variable is like a box with a name where we "
    "store a value and we can change this value later in the program for example a counter"
)
GRADING = json.dumps(
    {
        "criteria": {"grammar": "B2", "vocabulary": "B2", "coherence": "C1", "register": "B1"},
        "level": "B2",
        "feedback": "Clear introduction with good structure.",
        "tips": ["Use more hedging", "Vary linking words", "Check articles"],
    }
)


def run(state, policy):
    """Answer every question with policy(question) -> bool (True = answer correctly)."""
    while state["current"]:
        question = QUESTIONS_BY_ID[state["current"]]
        choice = question["answer"] if policy(question) else next(
            c["id"] for c in question["choices"] if c["id"] != question["answer"]
        )
        engine.answer(state, question["id"], choice)
    for skill in PRODUCTIONS:
        engine.record_production(state, skill, "", lambda messages: "")
    return engine.compute_result(state)


def test_bank_is_complete_and_well_formed():
    assert set(SKILLS) == {"grammar", "vocab", "reading", "listening", "amphi"}
    for skill in SKILLS:
        for level in LEVELS:
            items = [q for q in QUESTIONS if q["skill"] == skill and q["level"] == level]
            assert len(items) >= 2, (skill, level)
    assert len(QUESTIONS_BY_ID) == len(QUESTIONS)
    for q in QUESTIONS:
        ids = [c["id"] for c in q["choices"]]
        assert q["answer"] in ids and len(ids) == len(set(ids)) >= 3
        assert q["explanation"]
        assert bool(q["passage"]) == (q["skill"] == "reading")
        assert bool(q["script"]) == (q["skill"] == "listening")


def test_all_correct_reaches_c1_and_all_wrong_gives_a1():
    best = run(engine.new_state(random.Random(1)), lambda q: True)
    worst = run(engine.new_state(random.Random(1)), lambda q: False)
    assert best["cefr"] == "C1" and best["score"] >= 80
    assert worst["cefr"] == "A1" and worst["score"] <= 20
    assert best["details"]["not_assessed"] == ["writing", "speaking"]
    assert "writing" not in best["skill_scores"]


def test_difficulty_adapts_per_skill():
    state = engine.new_state(random.Random(2))
    run(state, lambda q: q["skill"] == "amphi")
    amphi_levels = [a["level"] for a in state["answers"] if a["skill"] == "amphi"]
    vocab_levels = [a["level"] for a in state["answers"] if a["skill"] == "vocab"]
    assert amphi_levels == sorted(amphi_levels) and amphi_levels[-1] > amphi_levels[0]
    assert vocab_levels == sorted(vocab_levels, reverse=True) and vocab_levels[-1] < vocab_levels[0]


def test_result_shape_and_no_repeated_questions():
    state = engine.new_state(random.Random(3))
    result = run(state, lambda q: q["skill"] in ("amphi", "vocab", "reading"))
    ids = [a["question_id"] for a in state["answers"]]
    assert len(ids) == engine.TOTAL_QUESTIONS == len(set(ids)) == 15
    assert set(result["strengths"]) <= {"amphi", "vocab", "reading"}
    assert set(result["weaknesses"]) <= {"grammar", "listening"}
    assert [r["skill"] for r in result["details"]["recommendations"]] == result["weaknesses"]
    assert len({m["agent"] for m in result["roadmap"]}) == len(result["roadmap"])
    assert len(result["review"]) == engine.TOTAL_QUESTIONS
    listening = [r for r in result["review"] if r["skill"] == "listening"]
    assert listening and all(r["script"] for r in listening)


def test_production_grading_and_parsing():
    state = engine.new_state(random.Random(4))
    while state["current"]:
        question = QUESTIONS_BY_ID[state["current"]]
        engine.answer(state, question["id"], question["answer"])
    sent = []
    engine.record_production(state, "writing", WRITING, lambda messages: sent.append(messages) or GRADING)
    assert "CEFR" in sent[0][0]["content"] and WRITING in sent[0][1]["content"]
    engine.record_production(state, "speaking", "", lambda messages: "")
    result = engine.compute_result(state)
    writing = result["details"]["feedback"]["writing"]
    assert writing["criteria"] == {"grammar": "B2", "vocabulary": "B2", "coherence": "C1", "register": "B1"}
    assert writing["level"] == "B2" and len(writing["tips"]) == 3
    assert result["skill_levels"]["writing"] == "B2"
    assert result["details"]["not_assessed"] == ["speaking"]

    # Unusable AI replies are rejected instead of inventing a score.
    for raw in ("This is a good text.", '{"criteria": {}, "level": "excellent"}'):
        try:
            engine.parse_grading("writing", raw)
        except engine.InvalidAnswer:
            pass
        else:
            raise AssertionError(raw)
    # A plain overall level is enough when criteria are missing.
    assert engine.parse_grading("speaking", '{"level": "B1"}')["level"] == "B1"


def test_public_question_hides_the_answer(client):
    data = client.post("/api/diagnostic/attempts").json()
    question = data["question"]
    assert data["phase"] == "questions" and data["task"] is None
    assert "answer" not in question and "explanation" not in question
    assert question["index"] == 1 and question["total"] == engine.TOTAL_QUESTIONS


def answer_questions_via_api(test_client, correct=True):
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
    return attempt_id, data


def skip_productions(test_client, attempt_id):
    data = None
    for skill in ("writing", "speaking"):
        data = test_client.post(f"/api/diagnostic/attempts/{attempt_id}/production", json={"skill": skill, "text": ""}).json()
    return data["result"]


def test_guest_attempt_returns_result_without_saving(client):
    attempt_id, data = answer_questions_via_api(client)
    assert data["phase"] == "writing" and data["task"]["skill"] == "writing" and data["result"] is None
    result = skip_productions(client, attempt_id)
    assert result["cefr"] == "C1" and "saved_id" not in result
    assert client.get(f"/api/diagnostic/attempts/{attempt_id}").json()["result"]["cefr"] == "C1"


def test_logged_in_attempt_is_saved_with_details(client, fake_llm):
    register(client)
    fake_llm.reply = GRADING
    attempt_id, _ = answer_questions_via_api(client, correct=False)
    url = f"/api/diagnostic/attempts/{attempt_id}/production"
    assert client.post(url, json={"skill": "writing", "text": "Too short."}).status_code == 422
    data = client.post(url, json={"skill": "writing", "text": WRITING}).json()
    assert data["phase"] == "speaking" and data["task"]["skill"] == "speaking"
    result = client.post(url, json={"skill": "speaking", "text": SPEECH}).json()["result"]
    assert result["skill_levels"]["writing"] == "B2" and result["details"]["not_assessed"] == []
    history = client.get("/api/me/diagnostics").json()
    assert history[0]["id"] == result["saved_id"]
    assert history[0]["details"]["feedback"]["speaking"]["level"] == "B2"
    assert len(history) == 1


def test_production_errors(client, fake_llm):
    attempt_id, _ = answer_questions_via_api(client)
    url = f"/api/diagnostic/attempts/{attempt_id}/production"
    assert client.post(url, json={"skill": "speaking", "text": ""}).status_code == 422  # not the current step
    fake_llm.reply = "Nice text!"
    assert client.post(url, json={"skill": "writing", "text": WRITING}).status_code == 422
    fake_llm.fail_chat = True
    assert client.post(url, json={"skill": "writing", "text": WRITING}).status_code == 503
    assert client.post(url, json={"skill": "writing", "text": ""}).status_code == 200  # skipping still works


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


def test_finished_questions_reject_more_answers(client):
    attempt_id, _ = answer_questions_via_api(client)
    response = client.post(
        f"/api/diagnostic/attempts/{attempt_id}/answer", json={"question_id": "amphi-a2-1", "choice_id": "a"}
    )
    assert response.status_code == 409


def test_guest_result_can_be_saved_with_details_after_sign_up(client):
    register(client)
    payload = {
        "score": 60, "cefr": "B2", "skill_scores": {"grammar": 60}, "strengths": ["grammar"], "weaknesses": [],
        "roadmap": [], "details": {"version": 2, "not_assessed": ["speaking"]},
    }
    saved = client.post("/api/me/diagnostics", json=payload).json()
    assert saved["details"]["not_assessed"] == ["speaking"]
