"""Personalised learning path (cahier des charges §4.5 et §5.2).

The path is made of modules (courses of categories A–E) ordered by a priority score built from:
- the learner's objectives (onboarding),
- the skills to improve found by the latest diagnostic,
- the user category (students do not teach: modules A and B weigh less for them),
- the discipline (module C uses the course of that discipline),
- exercise history: completed modules move to the end; a module already started stays high.

Extra practice is recommended when a lesson was failed repeatedly (several attempts, best score below the pass
mark) and for each skill to improve.
"""
from __future__ import annotations

from app.data.courses import CATEGORY_OF, COURSES, COURSES_BY_ID, DOMAIN_COURSE, MODULES
from app.data.diagnostic_bank import MODULE_MAP

PASS_SCORE = 60
STRUGGLE_ATTEMPTS = 2
MAX_MODULES = 5

# Objectif d'apprentissage → catégories de module (poids)
OBJECTIVE_CATEGORIES = {
    "lecturing": {"A": 3},
    "interaction": {"B": 3},
    "vocabulary": {"C": 3},
    "research": {"D": 3},
    "thesis": {"D": 3, "E": 1},
    "writing": {"E": 3, "D": 1},
    "general": {"A": 1, "B": 1, "C": 1, "E": 1},
}

# Compétence à renforcer (diagnostic) → catégories de module (poids)
SKILL_CATEGORIES = {
    "grammar": {"E": 2},
    "vocab": {"C": 2},
    "reading": {"D": 2},
    "listening": {"A": 1, "B": 1},
    "amphi": {"A": 2},
    "writing": {"E": 2},
    "speaking": {"B": 2},
    # anciennes compétences
    "interaction": {"B": 2},
    "recherche": {"D": 2},
}

STUDENTS = {"master", "licence"}

REASONS = {
    "objective": "Correspond à vos objectifs",
    "weakness": "Compétence à renforcer d’après votre test",
    "discipline": "Vocabulaire de votre discipline",
    "started": "Module déjà commencé",
    "default": "Recommandé pour tous",
}


def _base_scores(audience: str | None, objectives: list[str], weaknesses: list[str]) -> tuple[dict, dict]:
    scores = {category: 0.0 for category in MODULES}
    reasons: dict[str, set[str]] = {category: set() for category in MODULES}
    for objective in objectives:
        for category, weight in OBJECTIVE_CATEGORIES.get(objective, {}).items():
            scores[category] += weight
            reasons[category].add("objective")
    for skill in weaknesses:
        for category, weight in SKILL_CATEGORIES.get(skill, {}).items():
            scores[category] += weight
            reasons[category].add("weakness")
    if audience in STUDENTS:
        scores["A"] -= 2
        scores["B"] -= 2
        scores["D"] += 1
        scores["E"] += 1
    else:
        scores["A"] += 1  # enseignants : l'enseignement en anglais reste central
    return scores, reasons


def _lesson_rows(course: dict, progress: dict) -> list[dict]:
    rows = []
    previous_done = True
    for lesson in course["lessons"]:
        row = progress.get((course["id"], lesson["id"]))
        completed = bool(row and row.get("completed"))
        if completed:
            status = "completed"
        elif row:
            status = "in_progress"
        elif previous_done:
            status = "available"
        else:
            status = "locked"
        rows.append(
            {
                "id": lesson["id"],
                "title": lesson["title"],
                "minutes": lesson["minutes"],
                "status": status,
                "best_score": row.get("best_score") if row else None,
                "attempts": row.get("attempts", 0) if row else 0,
            }
        )
        previous_done = completed
    return rows


def build_path(
    *,
    audience: str | None,
    domain: str | None,
    objectives: list[str] | None,
    weaknesses: list[str] | None,
    progress: dict[tuple[str, str], dict] | None = None,
    signed_in: bool = False,
) -> dict:
    """progress: {(course_id, lesson_id): {"completed": bool, "best_score": int|None, "attempts": int}}."""
    objectives = list(objectives or [])
    weaknesses = list(weaknesses or [])
    progress = progress or {}
    scores, reasons = _base_scores(audience, objectives, weaknesses)

    discipline_course = DOMAIN_COURSE.get(domain or "")
    candidates = []
    for course in COURSES:
        category = CATEGORY_OF[course["id"]]
        if category == "C" and course["id"] != discipline_course:
            continue  # module C : le cours de la discipline du profil seulement
        lessons = _lesson_rows(course, progress)
        completed = sum(1 for l in lessons if l["status"] == "completed")
        started = any(l["status"] in ("completed", "in_progress") for l in lessons)
        done = completed == len(lessons)
        why = set(reasons[category])
        score = scores[category]
        if category == "C":
            score += 1.5
            why.add("discipline")
        if started and not done:
            score += 2
            why.add("started")
        if not why:
            why.add("default")
        candidates.append((done, -score, COURSES.index(course), course, category, lessons, completed, why))

    candidates.sort(key=lambda c: c[:3])
    modules = []
    for done, neg_score, _, course, category, lessons, completed, why in candidates[:MAX_MODULES]:
        next_lesson = next((l for l in lessons if l["status"] in ("in_progress", "available")), None)
        modules.append(
            {
                "category": category,
                "category_label": MODULES[category],
                "course_id": course["id"],
                "title": course["title"],
                "title_fr": course["title_fr"],
                "level": course["level"],
                "summary": course["summary"],
                "reasons": [REASONS[r] for r in ("objective", "weakness", "discipline", "started", "default") if r in why],
                "completed": completed,
                "total": len(lessons),
                "minutes_left": sum(l["minutes"] for l in lessons if l["status"] != "completed"),
                "done": done,
                "next_lesson": {"id": next_lesson["id"], "title": next_lesson["title"]} if next_lesson else None,
                "lessons": lessons,
            }
        )

    next_activity = next(
        (
            {"course_id": m["course_id"], "lesson_id": m["next_lesson"]["id"], "title": m["next_lesson"]["title"], "module": m["title"]}
            for m in modules
            if m["next_lesson"]
        ),
        None,
    )
    return {
        "modules": modules,
        "next": next_activity,
        "extra_practice": extra_practice(progress, weaknesses),
        "personalised": bool(objectives or weaknesses),
        "signed_in": signed_in,
    }


def extra_practice(progress: dict[tuple[str, str], dict], weaknesses: list[str]) -> list[dict]:
    """Additional practice for lessons failed repeatedly and for skills to improve."""
    items = []
    for (course_id, lesson_id), row in progress.items():
        course = COURSES_BY_ID.get(course_id)
        if course is None or row.get("completed"):
            continue
        if row.get("attempts", 0) >= STRUGGLE_ATTEMPTS and (row.get("best_score") or 0) < PASS_SCORE:
            lesson = next((l for l in course["lessons"] if l["id"] == lesson_id), None)
            if lesson is None:
                continue
            items.append(
                {
                    "kind": "lesson",
                    "course_id": course_id,
                    "lesson_id": lesson_id,
                    "title": lesson["title"],
                    "reason": f"{row.get('attempts', 0)} tentatives, meilleur score {row.get('best_score') or 0} %",
                    "agent": lesson["practice"]["agent"],
                    "prompt": lesson["practice"]["prompt"],
                }
            )
    for skill in weaknesses:
        module = MODULE_MAP.get(skill)
        if module and not any(i.get("agent") == module["agent"] and i["kind"] == "skill" for i in items):
            items.append(
                {
                    "kind": "skill",
                    "skill": skill,
                    "title": module["title"],
                    "reason": "Compétence à renforcer d’après votre test",
                    "agent": module["agent"],
                    "prompt": None,
                }
            )
    return items[:6]
