import copy
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.core.config import get_settings
from app.db import get_db
from app.models import AIInteraction, DiagnosticAttempt, DiagnosticResult, User
from app.services import diagnostic as engine
from app.services.notifications import check_milestones
from app.services.llm import LLMClient, get_llm_client

router = APIRouter(prefix="/api/diagnostic")


class AnswerIn(BaseModel):
    question_id: str = Field(..., max_length=40)
    choice_id: str = Field(..., max_length=4)


class ProductionIn(BaseModel):
    skill: str = Field(..., max_length=16)
    text: str = Field(default="", max_length=engine.MAX_PRODUCTION_CHARS)


def _payload(attempt: DiagnosticAttempt, result: dict | None = None) -> dict:
    """Current step of an attempt: a question, a production task, or the final report."""
    state = attempt.state
    current = engine.phase(state)
    if current == "done" and result is None:
        result = engine.compute_result(state)
        if attempt.result_id:
            result["saved_id"] = attempt.result_id
    return {
        "attempt_id": attempt.id,
        "phase": current,
        "question": engine.public_question(state),
        "task": engine.public_task(state),
        "result": result if current == "done" else None,
    }


def _finish(db: Session, attempt: DiagnosticAttempt, user: User | None) -> dict | None:
    """Store the report once every step is done (accounts only). Returns the report."""
    if engine.phase(attempt.state) != "done":
        return None
    result = engine.compute_result(attempt.state)
    if attempt.completed_at is None:
        attempt.completed_at = datetime.now(timezone.utc)
        if user is not None:
            saved = DiagnosticResult(
                user_id=user.id,
                score=result["score"],
                cefr=result["cefr"],
                skill_scores=result["skill_scores"],
                strengths=result["strengths"],
                weaknesses=result["weaknesses"],
                roadmap=result["roadmap"],
                details=result["details"],
            )
            db.add(saved)
            db.flush()
            check_milestones(db, user)
            attempt.result_id = saved.id
    if attempt.result_id:
        result["saved_id"] = attempt.result_id
    return result


def _get_attempt(db: Session, attempt_id: str, user: User | None) -> DiagnosticAttempt:
    attempt = db.get(DiagnosticAttempt, attempt_id)
    # Someone else's attempt is reported as missing, not as forbidden.
    if attempt is None or attempt.user_id != (user.id if user else None):
        raise HTTPException(status_code=404, detail="Test introuvable.")
    return attempt


@router.post("/attempts", status_code=201)
def start_attempt(user: User | None = Depends(get_optional_user), db: Session = Depends(get_db, scope="function")):
    state = engine.new_state()
    attempt = DiagnosticAttempt(id=str(uuid.uuid4()), user_id=user.id if user else None, state=state)
    db.add(attempt)
    return _payload(attempt)


@router.get("/attempts/{attempt_id}")
def get_attempt(attempt_id: str, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db, scope="function")):
    return _payload(_get_attempt(db, attempt_id, user))


@router.post("/attempts/{attempt_id}/answer")
def answer_question(
    attempt_id: str,
    payload: AnswerIn,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db, scope="function"),
):
    attempt = _get_attempt(db, attempt_id, user)
    state = copy.deepcopy(attempt.state)
    try:
        engine.answer(state, payload.question_id, payload.choice_id)
    except engine.InvalidAnswer as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    attempt.state = state  # reassign so the JSON column is flagged as modified
    return _payload(attempt)


@router.post("/attempts/{attempt_id}/production")
def submit_production(
    attempt_id: str,
    payload: ProductionIn,
    user: User | None = Depends(get_optional_user),
    llm: LLMClient = Depends(get_llm_client),
    db: Session = Depends(get_db, scope="function"),
):
    """Written or spoken answer graded by the AI (an empty text skips the task)."""
    attempt = _get_attempt(db, attempt_id, user)
    state = copy.deepcopy(attempt.state)
    model = get_settings().default_model

    def grade(messages: list[dict]) -> str:
        try:
            return llm.chat(model=model, messages=messages)
        except Exception as exc:
            raise HTTPException(
                status_code=503,
                detail="L'évaluation par l'IA est indisponible pour le moment. Réessayez ou passez cette épreuve.",
            ) from exc

    try:
        engine.record_production(state, payload.skill, payload.text, grade)
    except engine.InvalidAnswer as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    attempt.state = state
    if user is not None and payload.text.strip():
        # AI usage monitoring (SRS §4.13); not counted in the daily quota.
        db.add(AIInteraction(user_id=user.id, kind="diagnostic_grading", meta={"skill": payload.skill, "model": model}))
    return _payload(attempt, _finish(db, attempt, user))
