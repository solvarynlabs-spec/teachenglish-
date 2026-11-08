"""Personalised learning path (SRS §4.5)."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.db import get_db
from app.models import DiagnosticResult, LessonProgress, User
from app.services.learning_path import build_path

router = APIRouter(prefix="/api")


def _split(value: str | None) -> list[str]:
    return [item for item in (value or "").split(",") if item][:10]


@router.get("/path")
def learning_path(
    audience: str | None = Query(default=None, max_length=32),
    domain: str | None = Query(default=None, max_length=32),
    objectives: str | None = Query(default=None, max_length=200),
    weaknesses: str | None = Query(default=None, max_length=200),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db, scope="function"),
):
    """Signed-in learners: built from their stored profile, latest diagnostic and lesson progress.
    Guests: built from the profile kept in their browser (query parameters), without progress."""
    if user is None:
        return build_path(
            audience=audience, domain=domain, objectives=_split(objectives), weaknesses=_split(weaknesses)
        )

    profile = user.profile
    latest = db.scalars(
        select(DiagnosticResult).where(DiagnosticResult.user_id == user.id).order_by(DiagnosticResult.id.desc()).limit(1)
    ).first()
    rows = db.scalars(select(LessonProgress).where(LessonProgress.user_id == user.id)).all()
    progress = {
        (r.course_id, r.lesson_id): {"completed": r.completed_at is not None, "best_score": r.best_score, "attempts": r.attempts}
        for r in rows
    }
    return build_path(
        audience=profile.audience if profile else None,
        domain=profile.domain if profile else None,
        objectives=(profile.objectives or []) if profile else [],
        weaknesses=latest.weaknesses if latest else [],
        progress=progress,
        signed_in=True,
    )
