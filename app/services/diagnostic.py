"""Test de positionnement adaptatif (cahier des charges §4.4), environ 10 à 15 minutes.

1. Questions à choix multiples, procédure en escalier par compétence : chaque compétence démarre au
   niveau B1 ; une bonne réponse fait monter d'un niveau la question suivante de cette compétence, une
   erreur fait descendre. Les compétences alternent, QUESTIONS_PER_SKILL fois chacune.
2. Expression écrite puis expression orale (transcription) : évaluées par l'IA selon une grille CECRL.
   Ces deux épreuves sont facultatives ; une épreuve passée n'est pas notée (et non estimée).

Estimation : une réponse vaut (indice du niveau + 1) si elle est juste, (indice du niveau) sinon,
soit 0 à 4. La moyenne par compétence, pondérée par le rang de la question (l'escalier converge),
donne une « aptitude » sur 4. Les productions sont converties sur la même échelle à partir du niveau
CECRL attribué. Le niveau global est une estimation indicative, pas une certification.
"""

from __future__ import annotations

import json
import random
import re

from app.data.diagnostic_bank import LEVELS, MODULE_MAP, PRODUCTION_TASKS, PRODUCTIONS, QUESTIONS, QUESTIONS_BY_ID, SKILLS

QUESTIONS_PER_SKILL = 3
START_LEVEL = 1  # B1
SKILL_ORDER = list(SKILLS)
TOTAL_QUESTIONS = QUESTIONS_PER_SKILL * len(SKILL_ORDER)
PRODUCTION_ORDER = list(PRODUCTIONS)
MAX_PRODUCTION_CHARS = 4000
ALL_SKILLS = {**SKILLS, **PRODUCTIONS}

# Seuils d'aptitude (sur 4) → niveau CECRL indicatif
CEFR_THRESHOLDS = [(3.25, "C1"), (2.5, "B2"), (1.5, "B1"), (0.75, "A2")]
# Niveau CECRL attribué à une production → aptitude sur 4
CEFR_ABILITY = {"A1": 0.4, "A2": 1.0, "B1": 2.0, "B2": 3.0, "C1": 3.6, "C2": 4.0}

CRITERIA = {
    "writing": {
        "grammar": "grammar and sentence structure",
        "vocabulary": "academic and discipline-specific vocabulary",
        "coherence": "clarity, organisation and coherence",
        "register": "academic tone and register",
    },
    "speaking": {
        "grammar": "grammatical accuracy",
        "vocabulary": "vocabulary range and precision",
        "coherence": "clarity of the explanation and logical structure",
        "fluency": "fluency (as far as a transcript shows it)",
    },
}

# Objectifs d'apprentissage recommandés quand une compétence est à renforcer (rapport §4.4).
RECOMMENDATIONS = {
    "grammar": "Consolider la grammaire des phrases complexes (temps, voix passive, relatives).",
    "vocab": "Enrichir le vocabulaire académique et la terminologie de votre discipline.",
    "reading": "Lire régulièrement des résumés d'articles et repérer les formulations prudentes.",
    "listening": "Écouter des cours et des conférences en anglais, en repérant les transitions.",
    "amphi": "Travailler les formules pour ouvrir, structurer et conclure un cours.",
    "writing": "Rédiger des paragraphes académiques clairs : idée principale, connecteurs, registre soutenu.",
    "speaking": "Pratiquer l'explication orale de concepts avec l'agent Speaking 3D.",
}


class InvalidAnswer(ValueError):
    pass


def new_state(rng: random.Random | None = None) -> dict:
    rng = rng or random.Random()
    state = {
        "levels": {skill: START_LEVEL for skill in SKILL_ORDER},
        "answers": [],
        "current": None,
        "productions": {},
        "seed": rng.randrange(1 << 30),
    }
    state["current"] = _pick_question(state, SKILL_ORDER[0])
    return state


def phase(state: dict) -> str:
    """questions → writing → speaking → done."""
    if state.get("current"):
        return "questions"
    productions = state.setdefault("productions", {})
    for skill in PRODUCTION_ORDER:
        if skill not in productions:
            return skill
    return "done"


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
    """The current question without its answer, choices shuffled per attempt.

    Listening items carry a `script` that the browser reads aloud; the page does not display it.
    """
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
        "passage": question.get("passage"),
        "script": question.get("script"),
        "choices": choices,
        "index": len(state["answers"]) + 1,
        "total": TOTAL_QUESTIONS,
    }


def public_task(state: dict) -> dict | None:
    current = phase(state)
    if current not in PRODUCTIONS:
        return None
    task = PRODUCTION_TASKS[current]
    return {
        "skill": current,
        "skill_label": PRODUCTIONS[current],
        "prompt": task["prompt"],
        "min_words": task["min_words"],
        "index": PRODUCTION_ORDER.index(current) + 1,
        "total": len(PRODUCTION_ORDER),
    }


def answer(state: dict, question_id: str, choice_id: str) -> dict:
    """Record an answer and move to the next question. Returns the updated state."""
    if state.get("current") is None:
        raise InvalidAnswer("Les questions sont terminées.")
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


# ---------- Productions évaluées par l'IA ----------

def word_count(text: str) -> int:
    return len(re.findall(r"[A-Za-z]+(?:['’-][A-Za-z]+)*", text))


def grading_messages(skill: str, text: str) -> list[dict]:
    criteria = CRITERIA[skill]
    keys = ", ".join(f'"{k}"' for k in criteria)
    described = "; ".join(f"{k} = {v}" for k, v in criteria.items())
    medium = (
        "a short written text"
        if skill == "writing"
        else "the transcript of a spoken answer produced by speech recognition (ignore punctuation and capital letters)"
    )
    system = f"""
You assess the academic English of university teachers, researchers and students for a placement test.
Evaluate {medium} against the CEFR descriptors (A1, A2, B1, B2, C1, C2).
Criteria: {described}.
Be realistic: a short, simple or off-topic answer cannot be above B1. Do not reward length alone.
Reply with JSON only, no markdown, exactly in this shape:
{{"criteria": {{{keys}: CEFR level strings}}, "level": overall CEFR level,
 "feedback": "2-3 sentences in simple English: strengths and main weaknesses",
 "tips": ["3 short, concrete improvement tips"]}}
""".strip()
    user = f"Task:\n{PRODUCTION_TASKS[skill]['prompt']}\n\nAnswer:\n{text}"
    return [{"role": "system", "content": system}, {"role": "user", "content": user}]


def _cefr(value) -> str | None:
    match = re.search(r"\b([ABC][12])\b", str(value or "").upper())
    return match.group(1) if match else None


def parse_grading(skill: str, raw: str) -> dict:
    """Validate the AI's JSON assessment. Raises InvalidAnswer when it cannot be used."""
    match = re.search(r"\{.*\}", raw or "", re.S)
    try:
        data = json.loads(match.group(0)) if match else None
    except json.JSONDecodeError:
        data = None
    if not isinstance(data, dict):
        raise InvalidAnswer("L'évaluation automatique n'a pas abouti. Réessayez ou passez cette épreuve.")
    raw_criteria = data.get("criteria") if isinstance(data.get("criteria"), dict) else {}
    criteria = {key: level for key in CRITERIA[skill] if (level := _cefr(raw_criteria.get(key)))}
    if criteria:
        ability = sum(CEFR_ABILITY[level] for level in criteria.values()) / len(criteria)
    elif _cefr(data.get("level")):
        ability = CEFR_ABILITY[_cefr(data.get("level"))]
    else:
        raise InvalidAnswer("L'évaluation automatique n'a pas abouti. Réessayez ou passez cette épreuve.")
    tips = data.get("tips") if isinstance(data.get("tips"), list) else []
    return {
        "ability": round(ability, 2),
        "level": cefr_for(ability),
        "criteria": criteria,
        "feedback": str(data.get("feedback", ""))[:800],
        "tips": [str(t)[:240] for t in tips if str(t).strip()][:3],
    }


def record_production(state: dict, skill: str, text: str, grade_fn) -> dict:
    """Grade a written or spoken answer with `grade_fn(messages) -> str`. An empty text skips the task."""
    if phase(state) != skill:
        raise InvalidAnswer("Cette épreuve n'est pas l'étape en cours.")
    text = (text or "").strip()[:MAX_PRODUCTION_CHARS]
    if not text:
        state["productions"][skill] = {"skipped": True}
        return state
    words = word_count(text)
    minimum = PRODUCTION_TASKS[skill]["min_words"]
    if words < minimum:
        raise InvalidAnswer(f"Réponse trop courte : au moins {minimum} mots (actuellement {words}).")
    grading = parse_grading(skill, grade_fn(grading_messages(skill, text)))
    state["productions"][skill] = {"skipped": False, "words": words, **grading}
    return state


# ---------- Rapport ----------

def cefr_for(ability: float) -> str:
    for threshold, label in CEFR_THRESHOLDS:
        if ability >= threshold:
            return label
    return "A1"


def compute_result(state: dict) -> dict:
    """Diagnostic report (same shape as DiagnosticIn, plus `details` and a per-question review)."""
    abilities: dict[str, float] = {}
    for skill in SKILL_ORDER:
        items = [a for a in state["answers"] if a["skill"] == skill]
        values = [a["level"] + (1 if a["correct"] else 0) for a in items]
        weights = range(1, len(values) + 1)
        abilities[skill] = sum(v * w for v, w in zip(values, weights)) / sum(weights) if values else 0.0

    feedback = {}
    not_assessed = []
    for skill in PRODUCTION_ORDER:
        production = state.get("productions", {}).get(skill)
        if not production or production.get("skipped"):
            not_assessed.append(skill)
            continue
        abilities[skill] = production["ability"]
        feedback[skill] = {k: production[k] for k in ("level", "criteria", "feedback", "tips", "words")}

    order = list(ALL_SKILLS)
    overall = sum(abilities.values()) / len(abilities)
    ranked = sorted(abilities, key=lambda s: (abilities[s], -order.index(s)))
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
                "passage": question.get("passage"),
                "script": question.get("script"),
            }
        )

    return {
        "score": round(overall / 4 * 100),
        "cefr": cefr_for(overall),
        "skill_scores": {skill: round(value / 4 * 100) for skill, value in abilities.items()},
        "skill_levels": {skill: cefr_for(value) for skill, value in abilities.items()},
        "strengths": strengths,
        "weaknesses": weaknesses,
        "roadmap": roadmap,
        "details": {
            "version": 2,
            "not_assessed": not_assessed,
            "recommendations": [{"skill": s, "text": RECOMMENDATIONS[s]} for s in weaknesses],
            "feedback": feedback,
            "skill_levels": {skill: cefr_for(value) for skill, value in abilities.items()},
        },
        "review": review,
    }
