"""SRS phase 4: AI writing correction (§4.8)."""
import json

from app.services import writing as engine

from .conftest import register

TEXT = "In this study we has analyse the datas of 40 students. The results shows a lot of improvement."
REPLY = json.dumps(
    {
        "corrections": [
            {"original": "has analyse", "replacement": "analysed", "category": "grammar", "explanation": "Prétérit."},
            {"original": "datas", "replacement": "data", "category": "spelling", "explanation": "Indénombrable."},
            {"original": "results shows", "replacement": "results show", "category": "grammar", "explanation": "Accord."},
            {"original": "a lot of", "replacement": "considerable", "category": "tone", "explanation": "Registre."},
            {"original": "not in the text", "replacement": "x", "category": "grammar", "explanation": "Ignorée."},
            {"original": "datas of", "replacement": "data from", "category": "vocabulary", "explanation": "Chevauche."},
            {"original": "students", "replacement": "students", "category": "grammar", "explanation": "Identique."},
            {"original": "40", "replacement": "forty", "category": "inconnue", "explanation": "Catégorie inconnue."},
        ],
        "alternatives": [{"original": "improvement", "suggestion": "a marked improvement", "note": "Plus précis."}],
        "suggestions": ["Précisez la méthode.", ""],
        "summary": "Texte compréhensible, quelques erreurs de grammaire.",
    }
)


def test_parse_keeps_only_located_non_overlapping_corrections():
    result = engine.parse_correction(TEXT, REPLY)
    originals = [c["original"] for c in result["corrections"]]
    assert originals == ["has analyse", "datas", "40", "results shows", "a lot of"]
    for c in result["corrections"]:
        assert TEXT[c["start"] : c["end"]] == c["original"]
    assert result["corrections"][2]["category"] == "grammar"  # unknown category falls back
    assert result["corrected_text"] == (
        "In this study we analysed the data of forty students. The results show considerable improvement."
    )
    assert result["suggestions"] == ["Précisez la méthode."] and result["ai_generated"] is True


def test_learner_chooses_which_corrections_to_apply():
    corrections = engine.parse_correction(TEXT, REPLY)["corrections"]
    accepted = {c["id"] for c in corrections if c["category"] != "tone"}
    assert engine.apply_corrections(TEXT, corrections, accepted).endswith("show a lot of improvement.")
    assert engine.apply_corrections(TEXT, corrections, set()) == TEXT


def test_unusable_reply_is_rejected():
    for raw in ("Your text is good.", "[]", "{not json"):
        try:
            engine.parse_correction(TEXT, raw)
        except engine.CorrectionError:
            continue
        raise AssertionError(raw)
    # Valid JSON without corrections is fine (nothing to correct).
    assert engine.parse_correction(TEXT, '{"corrections": [], "summary": "OK"}')["corrected_text"] == TEXT


def test_prompt_uses_the_discipline_and_forbids_inventing_content():
    system = engine.correction_messages(TEXT, "medecine")[0]["content"]
    assert "Médecine" in system and "Never add facts" in system


def test_correct_endpoint_for_an_account_counts_quota_without_storing_text(client, fake_llm):
    register(client)
    client.put("/api/me/profile", json={"domain": "informatique"})
    fake_llm.reply = REPLY
    before = client.get("/api/me/usage").json()["used"]
    data = client.post("/api/writing/correct", json={"text": TEXT}).json()
    assert data["domain"] == "informatique" and len(data["corrections"]) == 5
    assert "Informatique" in fake_llm.calls[-1]["messages"][0]["content"]
    assert client.get("/api/me/usage").json()["used"] == before + 1
    export = client.get("/api/me/export").json()
    assert export["ai_interactions"][0]["kind"] == "writing_correction"
    assert export["ai_interactions"][0]["meta"]["corrections"] == 5
    assert TEXT not in json.dumps(export)  # the text itself is never stored


def test_correct_endpoint_errors(client, fake_llm, monkeypatch):
    assert client.post("/api/writing/correct", json={"text": "Too short."}).status_code == 422
    assert client.post("/api/writing/correct", json={"text": "x" * 5001}).status_code == 422
    fake_llm.reply = "Looks fine to me."
    assert client.post("/api/writing/correct", json={"text": TEXT}).status_code == 422
    fake_llm.fail_chat = True
    assert client.post("/api/writing/correct", json={"text": TEXT}).status_code == 503

    fake_llm.fail_chat = False
    fake_llm.reply = REPLY
    monkeypatch.setenv("TIE_GUEST_DAILY_MESSAGES", "1")
    from app.core.config import get_settings

    get_settings.cache_clear()
    assert client.post("/api/writing/correct", json={"text": TEXT}).status_code == 200
    limited = client.post("/api/writing/correct", json={"text": TEXT})
    assert limited.status_code == 429


def test_categories_endpoint(client):
    ids = {c["id"] for c in client.get("/api/writing/categories").json()}
    assert {"grammar", "spelling", "vocabulary", "structure", "clarity", "coherence", "tone", "terminology"} == ids


def test_sentence_level_rewrites_are_split_into_word_level_corrections():
    text = "The results shows that our method is very good and it work in a lot of case."
    reply = json.dumps(
        {
            "corrections": [
                {
                    "original": "The results shows that our method is very good and it work in a lot of case",
                    "replacement": "The results show that our method is very good and it works in many cases",
                    "category": "grammar",
                    "explanation": "Accords sujet-verbe et pluriel.",
                }
            ]
        }
    )
    result = engine.parse_correction(text, reply)
    assert [(c["original"], c["replacement"]) for c in result["corrections"]] == [
        ("shows", "show"),
        ("work", "works"),
        ("a lot of case", "many cases"),
    ]
    assert result["corrections"][0]["explanation"] and not result["corrections"][1]["explanation"]
    assert result["corrected_text"] == "The results show that our method is very good and it works in many cases."
    # Accepting only one part keeps the rest of the sentence untouched.
    only_first = engine.apply_corrections(text, result["corrections"], {result["corrections"][0]["id"]})
    assert only_first == "The results show that our method is very good and it work in a lot of case."


def test_correct_retries_once_after_an_unusable_reply(client, fake_llm):
    replies = iter(["", REPLY])  # first reply empty (seen with some hosted models), second one valid
    fake_llm.chat = lambda model, messages: next(replies)
    response = client.post("/api/writing/correct", json={"text": TEXT})
    assert response.status_code == 200
    assert len(response.json()["corrections"]) == 5
