"""Learner dashboard (cahier des charges §4.11).

Everything is computed from recorded learning activity (lesson attempts, diagnostics, AI usage, chat messages);
the dashboard shows measured facts and changes, never predictions about future success.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.data.courses import CATEGORY_OF, COURSES, COURSES_BY_ID
from app.models import AIInteraction, DiagnosticResult, LessonAttempt, LessonProgress, Message, User
from app.services.learning_path import build_path

HISTORY_DAYS = 28
RECENT_EXERCISES = 8
TIMELINE_EVENTS = 12

ACHIEVEMENTS = [
    ("first_test", "Premier diagnostic", "Passer le test de positionnement."),
    ("first_lesson", "Première leçon", "Réussir une première leçon."),
    ("five_lessons", "Cinq leçons", "Réussir cinq leçons."),
    ("module_done", "Module terminé", "Terminer toutes les leçons d’un module."),
    ("perfect", "Sans faute", "Obtenir 100 % aux exercices d’une leçon."),
    ("first_correction", "Premier texte corrigé", "Faire corriger un texte par l’IA."),
    ("streak_3", "Trois jours d’affilée", "Être actif trois jours de suite."),
]


def _as_date(value: datetime | None) -> date | None:
    if value is None:
        return None
    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc)
    return value.date()


def _lesson_title(course_id: str, lesson_id: str) -> tuple[str, str]:
    course = COURSES_BY_ID.get(course_id)
    if course is None:
        return course_id, lesson_id
    lesson = next((l for l in course["lessons"] if l["id"] == lesson_id), None)
    return course["title"], lesson["title"] if lesson else lesson_id


def _streak(active: set[date], today: date) -> int:
    """Consecutive active days ending today (or yesterday, so that the streak survives until tonight)."""
    day = today if today in active else today - timedelta(days=1)
    count = 0
    while day in active:
        count += 1
        day -= timedelta(days=1)
    return count


def build_dashboard(db: Session, user: User, now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    today = now.date()
    since = today - timedelta(days=HISTORY_DAYS - 1)
    since_dt = datetime.combine(since, datetime.min.time(), tzinfo=timezone.utc)

    progress_rows = db.scalars(select(LessonProgress).where(LessonProgress.user_id == user.id)).all()
    attempts = db.scalars(
        select(LessonAttempt).where(LessonAttempt.user_id == user.id).order_by(LessonAttempt.id.desc())
    ).all()
    diagnostics = db.scalars(
        select(DiagnosticResult).where(DiagnosticResult.user_id == user.id).order_by(DiagnosticResult.id.desc()).limit(10)
    ).all()
    corrections = db.scalars(
        select(AIInteraction)
        .where(AIInteraction.user_id == user.id, AIInteraction.kind == "writing_correction")
        .order_by(AIInteraction.id.desc())
    ).all()
    message_days = db.execute(
        select(func.date(Message.created_at), func.count())
        .where(Message.user_id == user.id, Message.role == "user")
        .group_by(func.date(Message.created_at))
    ).all()

    # ---------- Leçons ----------
    completed = [r for r in progress_rows if r.completed_at is not None and r.course_id in COURSES_BY_ID]
    in_progress = [r for r in progress_rows if r.completed_at is None and r.course_id in COURSES_BY_ID]
    total_lessons = sum(len(c["lessons"]) for c in COURSES)
    lessons = {
        "completed": len(completed),
        "in_progress": len(in_progress),
        "total": total_lessons,
        "recently_completed": [
            {
                "course_id": r.course_id,
                "lesson_id": r.lesson_id,
                "course": _lesson_title(r.course_id, r.lesson_id)[0],
                "title": _lesson_title(r.course_id, r.lesson_id)[1],
                "best_score": r.best_score,
                "completed_at": r.completed_at,
            }
            for r in sorted(completed, key=lambda r: r.completed_at, reverse=True)[:5]
        ],
        "pending": [
            {
                "course_id": r.course_id,
                "lesson_id": r.lesson_id,
                "course": _lesson_title(r.course_id, r.lesson_id)[0],
                "title": _lesson_title(r.course_id, r.lesson_id)[1],
                "best_score": r.best_score,
                "attempts": r.attempts,
            }
            for r in sorted(in_progress, key=lambda r: r.updated_at or r.started_at, reverse=True)[:5]
        ],
    }

    # ---------- Résultats des évaluations et indicateurs par compétence ----------
    assessments = [
        {"id": d.id, "cefr": d.cefr, "score": d.score, "created_at": d.created_at} for d in reversed(diagnostics)
    ]
    skills = []
    if diagnostics:
        latest, previous = diagnostics[0], diagnostics[1] if len(diagnostics) > 1 else None
        levels = (latest.details or {}).get("skill_levels", {})
        for skill, score in latest.skill_scores.items():
            before = previous.skill_scores.get(skill) if previous else None
            skills.append(
                {"skill": skill, "score": score, "level": levels.get(skill), "change": score - before if before is not None else None}
            )

    # ---------- Exercices récents ----------
    recent = []
    for a in attempts[:RECENT_EXERCISES]:
        course, title = _lesson_title(a.course_id, a.lesson_id)
        recent.append(
            {
                "course_id": a.course_id,
                "lesson_id": a.lesson_id,
                "course": course,
                "title": title,
                "score": a.score,
                "passed": a.passed,
                "created_at": a.created_at,
            }
        )

    # ---------- Historique d'activité ----------
    per_day: dict[date, dict[str, int]] = {}

    def bump(day: date | None, kind: str, amount: int = 1) -> None:
        if day is not None and day >= since:
            per_day.setdefault(day, {"lessons": 0, "messages": 0, "corrections": 0, "tests": 0})[kind] += amount

    for a in attempts:
        bump(_as_date(a.created_at), "lessons")
    for c in corrections:
        bump(_as_date(c.created_at), "corrections")
    for d in diagnostics:
        bump(_as_date(d.created_at), "tests")
    for day, count in message_days:
        bump(date.fromisoformat(str(day)[:10]) if day else None, "messages", count)

    days = []
    for offset in range(HISTORY_DAYS):
        day = since + timedelta(days=offset)
        counts = per_day.get(day, {"lessons": 0, "messages": 0, "corrections": 0, "tests": 0})
        days.append({"date": day.isoformat(), **counts, "total": sum(counts.values())})

    events = []
    for a in attempts[:TIMELINE_EVENTS]:
        course, title = _lesson_title(a.course_id, a.lesson_id)
        events.append({"kind": "lesson", "at": a.created_at, "title": title, "detail": f"{a.score} %", "passed": a.passed})
    for d in diagnostics[:TIMELINE_EVENTS]:
        events.append({"kind": "test", "at": d.created_at, "title": "Test de positionnement", "detail": d.cefr, "passed": True})
    for c in corrections[:TIMELINE_EVENTS]:
        events.append(
            {"kind": "correction", "at": c.created_at, "title": "Texte corrigé par l’IA", "detail": f"{(c.meta or {}).get('words', 0)} mots", "passed": True}
        )
    events.sort(key=lambda e: e["at"].replace(tzinfo=e["at"].tzinfo or timezone.utc), reverse=True)

    all_active = {d for d, counts in per_day.items() if sum(counts.values())}
    all_active |= {_as_date(a.created_at) for a in attempts}
    all_active |= {date.fromisoformat(str(day)[:10]) for day, _ in message_days if day}

    # ---------- Badges ----------
    module_done = any(
        all((c["id"], l["id"]) in {(r.course_id, r.lesson_id) for r in completed} for l in c["lessons"]) for c in COURSES
    )
    earned = {
        "first_test": bool(diagnostics),
        "first_lesson": len(completed) >= 1,
        "five_lessons": len(completed) >= 5,
        "module_done": module_done,
        "perfect": any(a.score == 100 for a in attempts),
        "first_correction": bool(corrections),
        "streak_3": _streak(all_active, today) >= 3,
    }
    profile = user.profile
    show_achievements = True if profile is None or profile.show_achievements is None else bool(profile.show_achievements)

    path = build_path(
        audience=profile.audience if profile else None,
        domain=profile.domain if profile else None,
        objectives=(profile.objectives or []) if profile else [],
        weaknesses=diagnostics[0].weaknesses if diagnostics else [],
        progress={
            (r.course_id, r.lesson_id): {"completed": r.completed_at is not None, "best_score": r.best_score, "attempts": r.attempts}
            for r in progress_rows
        },
        signed_in=True,
    )
    current_module = next((m for m in path["modules"] if not m["done"]), None)

    return {
        "lessons": lessons,
        "assessments": assessments,
        "skills": skills,
        "recent_exercises": recent,
        "activity": {
            "days": days,
            "active_days": sum(1 for d in days if d["total"]),
            "streak": _streak(all_active, today),
            "events": events[:TIMELINE_EVENTS],
        },
        "achievements": [
            {"id": key, "label": label, "description": description, "earned": earned[key]}
            for key, label, description in ACHIEVEMENTS
        ]
        if show_achievements
        else None,
        "current_module": {
            "course_id": current_module["course_id"],
            "title": current_module["title"],
            "category": current_module["category"],
            "category_label": current_module["category_label"],
            "completed": current_module["completed"],
            "total": current_module["total"],
        }
        if current_module
        else None,
        "next": path["next"],
        "recommendations": path["extra_practice"][:3],
        "modules_by_category": {cat: sum(1 for c in completed if CATEGORY_OF.get(c.course_id) == cat) for cat in "ABCDE"},
    }
