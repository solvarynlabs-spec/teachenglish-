import copy
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.db import get_db
from app.models import DiagnosticAttempt, DiagnosticResult, User
from app.services import diagnostic as engine

router = APIRouter(prefix="/api/diagnostic")


class AnswerIn(BaseModel):
    question_id: str = Field(..., max_length=40)
    choice_id: str = Field(..., max_length=4)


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
    return {"attempt_id": attempt.id, "question": engine.public_question(state), "result": None}


@router.get("/attempts/{attempt_id}")
def get_attempt(attempt_id: str, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db, scope="function")):
    attempt = _get_attempt(db, attempt_id, user)
    finished = attempt.state.get("current") is None
    return {
        "attempt_id": attempt.id,
        "question": None if finished else engine.public_question(attempt.state),
        "result": engine.compute_result(attempt.state) if finished else None,
    }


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

    if state["current"] is not None:
        return {"attempt_id": attempt.id, "question": engine.public_question(state), "result": None}

    result = engine.compute_result(state)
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
        )
        db.add(saved)
        db.flush()
        attempt.result_id = saved.id
        result["saved_id"] = saved.id
    return {"attempt_id": attempt.id, "question": None, "result": result}
