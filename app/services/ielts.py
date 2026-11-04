"""IELTS level check: adaptive Listening/Reading items, then Writing and Speaking graded by an agent.

Listening and Reading use the same staircase as the general placement test: each skill starts at
band 5.5, a right answer raises the level of the next item of that skill, a wrong one lowers it.
Each answer is worth (level + 1) if right and (level) if wrong, i.e. 0–4; the weighted mean of a
skill (later answers weigh more, the staircase converges) is mapped onto the band scale.

Writing and Speaking are graded by the placement agent (LLM) against the public IELTS criteria.
A skipped task is estimated from the receptive skills and flagged as such.
"""

from __future__ import annotations

import json
import math
import random
import re

from app.data.ielts_bank import (
    LEVEL_BANDS,
    MODULES,
    QUESTIONS,
    QUESTIONS_BY_ID,
    RECEPTIVE,
    SKILLS,
    SPEAKING_TASKS,
    WRITING_TASKS,
)

QUESTIONS_PER_SKILL = 4
START_LEVEL = 1  # band 5.5
TOTAL_QUESTIONS = QUESTIONS_PER_SKILL * len(RECEPTIVE)
PRODUCTIVE = ["writing", "speaking"]
MIN_WORDS = 20
MAX_PRODUCTION_CHARS = 6000

CRITERIA = {
    "writing": {
        "task": "Task response",
        "coherence": "Coherence and cohesion",
        "lexical": "Lexical resource",
        "grammar": "Grammatical range and accuracy",
    },
    "speaking": {
        "fluency": "Fluency and coherence",
        "lexical": "Lexical resource",
        "grammar": "Grammatical range and accuracy",
        "pronunciation": "Pronunciation (estimated from the transcript)",
    },
}


class InvalidStep(ValueError):
    pass


def round_band(value: float) -> float:
    """IELTS rounding to the nearest half band (x.25 rounds up to x.5, x.75 up to x+1)."""
    return math.floor(value * 2 + 0.5) / 2


def clamp_band(value: float) -> float:
    return max(0.0, min(9.0, round_band(value)))


def new_state(module: str, rng: random.Random | None = None) -> dict:
    if module not in MODULES:
        raise InvalidStep("Module IELTS inconnu.")
    rng = rng or random.Random()
    state = {
        "module": module,
        "levels": {skill: START_LEVEL for skill in RECEPTIVE},
        "answers": [],
        "current": None,
        "productions": {},
        "seed": rng.randrange(1 << 30),
    }
    state["current"] = _pick_question(state, RECEPTIVE[0])
    return state


def phase(state: dict) -> str:
    if state.get("current"):
        return "questions"
    for skill in PRODUCTIVE:
        if skill not in state["productions"]:
            return skill
    return "done"


def _asked_ids(state: dict) -> set[str]:
    ids = {a["question_id"] for a in state["answers"]}
    if state.get("current"):
        ids.add(state["current"])
    return ids


def _pick_question(state: dict, skill: str) -> str:
    target = state["levels"][skill]
    asked = _asked_ids(state)
    rng = random.Random(f"{state['seed']}-{len(state['answers'])}")
    candidates = [q for q in QUESTIONS if q["skill"] == skill and q["id"] not in asked]
    candidates.sort(key=lambda q: (abs(q["level"] - target), rng.random()))
    return candidates[0]["id"]


def public_step(state: dict) -> dict:
    """What the learner sees next: a question (without its answer), a production task, or nothing."""
    current = phase(state)
    if current == "questions":
        qid = state["current"]
        question = QUESTIONS_BY_ID[qid]
        choices = [dict(c) for c in question["choices"]]
        random.Random(f"{state['seed']}-{qid}").shuffle(choices)
        return {
            "phase": "questions",
            "question": {
                "id": qid,
                "skill": question["skill"],
                "passage": question["passage"],
                # Listening scripts are read aloud by the browser; the learner may not read them first.
                "script": question["script"],
                "prompt": question["prompt"],
                "choices": choices,
                "index": len(state["answers"]) + 1,
                "total": TOTAL_QUESTIONS,
            },
            "task": None,
        }
    if current in PRODUCTIVE:
        tasks = WRITING_TASKS if current == "writing" else SPEAKING_TASKS
        return {
            "phase": current,
            "question": None,
            "task": {"skill": current, "prompt": tasks[state["module"]], "min_words": MIN_WORDS},
        }
    return {"phase": "done", "question": None, "task": None}


def answer(state: dict, question_id: str, choice_id: str) -> dict:
    if not state.get("current"):
        raise InvalidStep("Les questions sont terminées.")
    if question_id != state["current"]:
        raise InvalidStep("Cette question n'est pas la question en cours.")
    question = QUESTIONS_BY_ID[question_id]
    if choice_id not in {c["id"] for c in question["choices"]}:
        raise InvalidStep("Choix inconnu.")

    level = question["level"]
    correct = choice_id == question["answer"]
    skill = question["skill"]
    state["answers"].append(
        {"question_id": question_id, "skill": skill, "level": level, "choice": choice_id, "correct": correct}
    )
    state["levels"][skill] = min(len(LEVEL_BANDS) - 1, level + 1) if correct else max(0, level - 1)

    index = len(state["answers"])
    state["current"] = (
        _pick_question(state, RECEPTIVE[index % len(RECEPTIVE)]) if index < TOTAL_QUESTIONS else None
    )
    return state


def word_count(text: str) -> int:
    return len(re.findall(r"[A-Za-z]+(?:['’-][A-Za-z]+)*", text))


def grading_messages(skill: str, module: str, task: str, text: str) -> list[dict]:
    criteria = CRITERIA[skill]
    keys = ", ".join(f'"{k}"' for k in criteria)
    names = "; ".join(f"{k} = {v}" for k, v in criteria.items())
    medium = "written answer" if skill == "writing" else "transcript of a spoken answer (speech recognition, no punctuation guaranteed)"
    system = f"""
You are a certified IELTS examiner acting as the placement agent of an IELTS preparation platform.
Grade the candidate's {medium} for {MODULES[module]} {SKILLS[skill]} using the public IELTS band descriptors.
Criteria: {names}.
Be strict and realistic: a short or off-topic answer cannot score above band 5. Use half bands (e.g. 5.5).
{"Do not penalise missing punctuation or capitals: they come from speech recognition." if skill == "speaking" else ""}
Reply with JSON only, no markdown, exactly in this shape:
{{"criteria": {{{keys}: band numbers}}, "band": overall band number,
 "feedback": "3-4 sentences in simple English: main strengths and weaknesses",
 "tips": ["3 short, concrete improvement tips"]}}
""".strip()
    user = f"Task:\n{task}\n\nCandidate's answer:\n{text}"
    return [{"role": "system", "content": system}, {"role": "user", "content": user}]


def parse_grading(skill: str, raw: str) -> dict:
    """Validate the agent's JSON. Raises InvalidStep when it cannot be used."""
    match = re.search(r"\{.*\}", raw, re.S)
    if not match:
        raise InvalidStep("L'agent n'a pas renvoyé d'évaluation exploitable. Réessayez.")
    try:
        data = json.loads(match.group(0))
    except json.JSONDecodeError as exc:
        raise InvalidStep("L'agent n'a pas renvoyé d'évaluation exploitable. Réessayez.") from exc

    criteria = {}
    raw_criteria = data.get("criteria") if isinstance(data.get("criteria"), dict) else {}
    for key in CRITERIA[skill]:
        try:
            criteria[key] = clamp_band(float(raw_criteria[key]))
        except (KeyError, TypeError, ValueError):
            continue
    if criteria:
        band = clamp_band(sum(criteria.values()) / len(criteria))
    else:
        try:
            band = clamp_band(float(data["band"]))
        except (KeyError, TypeError, ValueError) as exc:
            raise InvalidStep("L'agent n'a pas renvoyé de band score. Réessayez.") from exc

    tips = [str(t)[:300] for t in data.get("tips", []) if str(t).strip()][:3] if isinstance(data.get("tips"), list) else []
    return {
        "band": band,
        "criteria": criteria,
        "feedback": str(data.get("feedback", ""))[:1200],
        "tips": tips,
    }


def record_production(state: dict, skill: str, text: str, grade_fn) -> dict:
    """Grade a Writing/Speaking answer with `grade_fn(messages) -> str`; an empty text skips the task."""
    if phase(state) != skill:
        raise InvalidStep("Cette épreuve n'est pas l'étape en cours.")
    text = text.strip()[:MAX_PRODUCTION_CHARS]
    if not text:
        state["productions"][skill] = {"skipped": True}
        return state
    words = word_count(text)
    if words < MIN_WORDS:
        raise InvalidStep(f"Réponse trop courte : au moins {MIN_WORDS} mots (actuellement {words}).")

    tasks = WRITING_TASKS if skill == "writing" else SPEAKING_TASKS
    raw = grade_fn(grading_messages(skill, state["module"], tasks[state["module"]], text))
    grading = parse_grading(skill, raw)
    state["productions"][skill] = {"skipped": False, "words": words, "text": text, **grading}
    return state


def _receptive_band(state: dict, skill: str) -> float:
    items = [a for a in state["answers"] if a["skill"] == skill]
    values = [a["level"] + (1 if a["correct"] else 0) for a in items]
    if not values:
        return 0.0
    weights = range(1, len(values) + 1)
    ability = sum(v * w for v, w in zip(values, weights)) / sum(weights)  # 0–4
    return clamp_band(3.5 + ability * 1.25)  # 0 → 3.5, 2 → 6.0, 4 → 8.5


FOCUS = {
    "listening": "Train with short recordings and note-completion; listen for numbers, names and paraphrases.",
    "reading": "Practise skimming and scanning, and True / False / Not Given questions under time pressure.",
    "writing": "Plan before writing: a clear position, one idea per paragraph, and varied linking words.",
    "speaking": "Answer in full sentences, extend each answer with a reason and an example, and keep talking.",
}


def compute_result(state: dict) -> dict:
    if phase(state) != "done":
        raise InvalidStep("Le test n'est pas terminé.")
    bands: dict[str, float] = {skill: _receptive_band(state, skill) for skill in RECEPTIVE}
    receptive_mean = sum(bands.values()) / len(bands)
    estimated = []
    feedback = {}
    for skill in PRODUCTIVE:
        production = state["productions"][skill]
        if production.get("skipped"):
            # Productive skills usually lag behind receptive ones.
            bands[skill] = clamp_band(receptive_mean - 0.5)
            estimated.append(skill)
        else:
            bands[skill] = production["band"]
            feedback[skill] = {k: production[k] for k in ("criteria", "feedback", "tips", "words")}

    ordered = {skill: bands[skill] for skill in SKILLS}
    overall = round_band(sum(ordered.values()) / len(ordered))
    ranked = sorted(SKILLS, key=lambda s: (ordered[s], list(SKILLS).index(s)))

    review = []
    for a in state["answers"]:
        question = QUESTIONS_BY_ID[a["question_id"]]
        texts = {c["id"]: c["text"] for c in question["choices"]}
        review.append(
            {
                "skill": a["skill"],
                "band": LEVEL_BANDS[a["level"]],
                "prompt": question["prompt"],
                "correct": a["correct"],
                "your_answer": texts[a["choice"]],
                "correct_answer": texts[question["answer"]],
                "explanation": question["explanation"],
                "script": question["script"],
            }
        )

    return {
        "module": state["module"],
        "overall": overall,
        "bands": ordered,
        "estimated": estimated,
        "weakest": ranked[0],
        "focus": [{"skill": s, "band": ordered[s], "advice": FOCUS[s]} for s in ranked],
        "feedback": feedback,
        "review": review,
    }
