"""Test de positionnement adaptatif (procédure en escalier par compétence).

Chaque compétence démarre au niveau B1. Une bonne réponse fait monter d'un niveau pour la
question suivante de cette compétence, une erreur fait descendre. Les compétences sont
interrogées à tour de rôle, QUESTIONS_PER_SKILL fois chacune.

Estimation : chaque réponse vaut (indice du niveau + 1) si elle est juste, (indice du niveau)
sinon, soit une valeur entre 0 et 4. La moyenne par compétence, pondérée par le rang de la
question (l'escalier converge : les dernières réponses sont les plus informatives), donne une
« aptitude » sur 4, dont on déduit un pourcentage et un niveau CECRL indicatif.
"""

from __future__ import annotations

import random

from app.data.diagnostic_bank import LEVELS, MODULE_MAP, QUESTIONS, QUESTIONS_BY_ID, SKILLS

QUESTIONS_PER_SKILL = 3
START_LEVEL = 1  # B1
SKILL_ORDER = list(SKILLS)
TOTAL_QUESTIONS = QUESTIONS_PER_SKILL * len(SKILL_ORDER)

# Seuils d'aptitude (sur 4) → niveau CECRL indicatif
CEFR_THRESHOLDS = [(3.25, "C1"), (2.5, "B2"), (1.5, "B1")]


def new_state(rng: random.Random | None = None) -> dict:
    rng = rng or random.Random()
    state = {
        "levels": {skill: START_LEVEL for skill in SKILL_ORDER},
        "answers": [],
        "current": None,
        "seed": rng.randrange(1 << 30),
    }
    state["current"] = _pick_question(state, SKILL_ORDER[0])
    return state


def _asked_ids(state: dict) -> set[str]:
    ids = {a["question_id"] for a in state["answers"]}
    if state.get("current"):
        ids.add(state["current"])
    return ids


def _pick_question(state: dict, skill: str) -> str:
    """Unused question of `skill` at the current level, else at the nearest level."""
    target = state["levels"][skill]
    asked = _asked_ids(state)
    rng = random.Random(f"{state['seed']}-{len(state['answers'])}")
    candidates = [q for q in QUESTIONS if q["skill"] == skill and q["id"] not in asked]
    candidates.sort(key=lambda q: (abs(LEVELS.index(q["level"]) - target), rng.random()))
    return candidates[0]["id"]


def next_skill(state: dict) -> str | None:
    index = len(state["answers"])
    if index >= TOTAL_QUESTIONS:
        return None
    return SKILL_ORDER[index % len(SKILL_ORDER)]


def public_question(state: dict) -> dict | None:
    """The current question without its answer, choices shuffled per attempt."""
    qid = state.get("current")
    if not qid:
        return None
    question = QUESTIONS_BY_ID[qid]
    choices = [dict(c) for c in question["choices"]]
    random.Random(f"{state['seed']}-{qid}").shuffle(choices)
    return {
        "id": qid,
        "skill": question["skill"],
        "skill_label": SKILLS[question["skill"]],
        "prompt": question["prompt"],
        "choices": choices,
        "index": len(state["answers"]) + 1,
        "total": TOTAL_QUESTIONS,
    }


class InvalidAnswer(ValueError):
    pass


def answer(state: dict, question_id: str, choice_id: str) -> dict:
    """Record an answer and move to the next question. Returns the updated state."""
    if state.get("current") is None:
        raise InvalidAnswer("Le test est déjà terminé.")
    if question_id != state["current"]:
        raise InvalidAnswer("Cette question n'est pas la question en cours.")
    question = QUESTIONS_BY_ID[question_id]
    if choice_id not in {c["id"] for c in question["choices"]}:
        raise InvalidAnswer("Choix inconnu.")

    level = LEVELS.index(question["level"])
    correct = choice_id == question["answer"]
    state["answers"].append(
        {
            "question_id": question_id,
            "skill": question["skill"],
            "level": level,
            "choice": choice_id,
            "correct": correct,
        }
    )
    skill = question["skill"]
    state["levels"][skill] = min(len(LEVELS) - 1, level + 1) if correct else max(0, level - 1)

    upcoming = next_skill(state)
    state["current"] = _pick_question(state, upcoming) if upcoming else None
    return state


def cefr_for(ability: float) -> str:
    for threshold, label in CEFR_THRESHOLDS:
        if ability >= threshold:
            return label
    return "A2"


def compute_result(state: dict) -> dict:
    """Result in the same shape as DiagnosticIn (+ a per-question review)."""
    abilities: dict[str, float] = {}
    for skill in SKILL_ORDER:
        items = [a for a in state["answers"] if a["skill"] == skill]
        values = [a["level"] + (1 if a["correct"] else 0) for a in items]
        weights = range(1, len(values) + 1)
        abilities[skill] = (
            sum(v * w for v, w in zip(values, weights)) / sum(weights) if values else 0.0
        )

    overall = sum(abilities.values()) / len(abilities)
    skill_scores = {skill: round(value / 4 * 100) for skill, value in abilities.items()}
    ranked = sorted(SKILL_ORDER, key=lambda s: (abilities[s], -SKILL_ORDER.index(s)))
    weaknesses = ranked[:2]
    strengths = list(reversed(ranked[-2:]))

    roadmap = []
    for skill in [*weaknesses, "amphi", "vocab"]:
        module = MODULE_MAP[skill]
        if module not in roadmap:
            roadmap.append(module)

    review = []
    for a in state["answers"]:
        question = QUESTIONS_BY_ID[a["question_id"]]
        texts = {c["id"]: c["text"] for c in question["choices"]}
        review.append(
            {
                "prompt": question["prompt"],
                "skill": a["skill"],
                "level": LEVELS[a["level"]],
                "correct": a["correct"],
                "your_answer": texts[a["choice"]],
                "correct_answer": texts[question["answer"]],
                "explanation": question["explanation"],
            }
        )

    return {
        "score": round(overall / 4 * 100),
        "cefr": cefr_for(overall),
        "skill_scores": skill_scores,
        "skill_levels": {skill: cefr_for(value) for skill, value in abilities.items()},
        "strengths": strengths,
        "weaknesses": weaknesses,
        "roadmap": roadmap,
        "review": review,
    }
