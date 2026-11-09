"""Courses: catalogue, lessons and server-side graded exercises.

Content is versioned with the code (app/data/courses*.py); only progress is stored.
For signed-in learners, a lesson opens once the previous one is completed (guests can read everything,
but nothing is saved for them).
"""
import random
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_user
from app.data.courses import CATEGORY_OF, COURSES, COURSES_BY_ID, DOMAIN_GROUP, GROUPS, MODULES, find_lesson
from app.db import get_db
from app.services.notifications import check_milestones
from app.models import LessonAttempt, LessonProgress, Profile, User

router = APIRouter(prefix="/api/courses")

PASS_SCORE = 60


class SubmitIn(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict)


def _progress_map(db: Session, user: User | None) -> dict[tuple[str, str], LessonProgress]:
    if user is None:
        return {}
    rows = db.scalars(select(LessonProgress).where(LessonProgress.user_id == user.id)).all()
    return {(r.course_id, r.lesson_id): r for r in rows}


def _lesson_states(course: dict, progress: dict, signed_in: bool) -> list[dict]:
    states = []
    previous_done = True
    for lesson in course["lessons"]:
        row = progress.get((course["id"], lesson["id"]))
        if row and row.completed_at:
            status = "completed"
        elif row:
            status = "in_progress"
        elif previous_done or not signed_in:
            status = "available"
        else:
            status = "locked"
        states.append(
            {
                "id": lesson["id"],
                "title": lesson["title"],
                "minutes": lesson["minutes"],
                "status": status,
                "best_score": row.best_score if row else None,
            }
        )
        previous_done = bool(row and row.completed_at)
    return states


def _course_summary(course: dict, progress: dict, signed_in: bool, user_group: str | None) -> dict:
    lessons = _lesson_states(course, progress, signed_in)
    completed = sum(1 for l in lessons if l["status"] == "completed")
    started = any(l["status"] in ("completed", "in_progress") for l in lessons)
    next_lesson = next((l["id"] for l in lessons if l["status"] in ("in_progress", "available")), None)
    return {
        "id": course["id"],
        "title": course["title"],
        "title_fr": course["title_fr"],
        "group": course["group"],
        "group_label": GROUPS[course["group"]],
        "category": CATEGORY_OF[course["id"]],
        "category_label": MODULES[CATEGORY_OF[course["id"]]],
        "level": course["level"],
        "summary": course["summary"],
        "cover": course["cover"],
        "lessons_count": len(lessons),
        "minutes_total": sum(l["minutes"] for l in lessons),
        "completed": completed,
        "status": "completed" if completed == len(lessons) else "in_progress" if started else "not_started",
        "next_lesson_id": next_lesson,
        "recommended": course["group"] in (user_group, "transversal") if user_group else course["group"] == "transversal",
    }


def _user_group(db: Session, user: User | None) -> str | None:
    if user is None:
        return None
    profile = db.get(Profile, user.id)
    return DOMAIN_GROUP.get(profile.domain) if profile and profile.domain else None


@router.get("")
def list_courses(user: User | None = Depends(get_optional_user), db: Session = Depends(get_db, scope="function")):
    progress = _progress_map(db, user)
    group = _user_group(db, user)
    return {
        "groups": [{"id": key, "label": label} for key, label in GROUPS.items()],
        "courses": [_course_summary(c, progress, user is not None, group) for c in COURSES],
    }


def _course_or_404(course_id: str) -> dict:
    course = COURSES_BY_ID.get(course_id)
    if course is None:
        raise HTTPException(status_code=404, detail="Cours introuvable.")
    return course


@router.get("/{course_id}")
def course_detail(course_id: str, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db, scope="function")):
    course = _course_or_404(course_id)
    progress = _progress_map(db, user)
    return {
        **_course_summary(course, progress, user is not None, _user_group(db, user)),
        "lessons": _lesson_states(course, progress, user is not None),
    }


def _public_exercises(lesson: dict) -> list[dict]:
    """Exercises without answers; choice order is shuffled (stable per exercise)."""
    exercises = []
    for ex in lesson["exercises"]:
        choices = [dict(c) for c in ex["choices"]]
        random.Random(ex["id"]).shuffle(choices)
        exercises.append({"id": ex["id"], "prompt": ex["prompt"], "choices": choices})
    return exercises


def _lesson_access(course_id: str, lesson_id: str, user: User | None, db: Session):
    found = find_lesson(course_id, lesson_id)
    if found is None:
        raise HTTPException(status_code=404, detail="Leçon introuvable.")
    course, lesson, index = found
    progress = _progress_map(db, user)
    states = _lesson_states(course, progress, user is not None)
    if states[index]["status"] == "locked":
        raise HTTPException(status_code=403, detail="Terminez la leçon précédente pour débloquer celle-ci.")
    return course, lesson, index, states, progress


@router.get("/{course_id}/lessons/{lesson_id}")
def lesson_detail(
    course_id: str, lesson_id: str, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db, scope="function")
):
    course, lesson, index, states, _ = _lesson_access(course_id, lesson_id, user, db)
    lessons = course["lessons"]
    return {
        "course_id": course["id"],
        "course_title": course["title"],
        "index": index + 1,
        "total": len(lessons),
        "status": states[index]["status"],
        "best_score": states[index]["best_score"],
        "previous_lesson_id": lessons[index - 1]["id"] if index > 0 else None,
        "next_lesson_id": lessons[index + 1]["id"] if index + 1 < len(lessons) else None,
        "pass_score": PASS_SCORE,
        **{key: lesson[key] for key in ("id", "title", "minutes", "objectives", "intro", "vocabulary", "phrases", "example", "pitfalls", "practice")},
        "exercises": _public_exercises(lesson),
    }


@router.post("/{course_id}/lessons/{lesson_id}/start")
def start_lesson(
    course_id: str, lesson_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")
):
    _, _, _, _, progress = _lesson_access(course_id, lesson_id, user, db)
    row = progress.get((course_id, lesson_id))
    if row is None:
        row = LessonProgress(user_id=user.id, course_id=course_id, lesson_id=lesson_id, attempts=0)
        db.add(row)
    return {"status": "completed" if row.completed_at else "in_progress"}


@router.post("/{course_id}/lessons/{lesson_id}/submit")
def submit_lesson(
    course_id: str,
    lesson_id: str,
    payload: SubmitIn,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db, scope="function"),
):
    """Grade the exercises. Progress is saved for signed-in learners; a lesson is completed at PASS_SCORE %."""
    _, lesson, _, _, progress = _lesson_access(course_id, lesson_id, user, db)
    missing = [ex["id"] for ex in lesson["exercises"] if ex["id"] not in payload.answers]
    if missing:
        raise HTTPException(status_code=422, detail="Répondez à toutes les questions avant de valider.")

    corrections = []
    for ex in lesson["exercises"]:
        choice = payload.answers[ex["id"]]
        texts = {c["id"]: c["text"] for c in ex["choices"]}
        corrections.append(
            {
                "id": ex["id"],
                "correct": choice == ex["answer"],
                "your_answer": texts.get(choice),
                "correct_choice": ex["answer"],
                "correct_answer": texts[ex["answer"]],
                "explanation": ex["explanation"],
            }
        )
    score = round(100 * sum(c["correct"] for c in corrections) / len(corrections))
    passed = score >= PASS_SCORE

    saved = False
    if user is not None:
        row = progress.get((course_id, lesson_id))
        if row is None:
            row = LessonProgress(user_id=user.id, course_id=course_id, lesson_id=lesson_id, attempts=0)
            db.add(row)
        row.attempts = (row.attempts or 0) + 1
        row.best_score = max(row.best_score or 0, score)
        if passed and row.completed_at is None:
            row.completed_at = datetime.now(timezone.utc)
        db.add(LessonAttempt(user_id=user.id, course_id=course_id, lesson_id=lesson_id, score=score, passed=passed))
        saved = True
        check_milestones(db, user)

    return {"score": score, "passed": passed, "pass_score": PASS_SCORE, "saved": saved, "corrections": corrections}
