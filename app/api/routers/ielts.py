"""IELTS level check (placement agent) and the learner's IELTS profile."""
import copy
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_user
from app.core.config import get_settings
from app.data.ielts_bank import MODULES, SKILLS
from app.db import get_db
from app.models import IeltsAttempt, IeltsResult, Profile, User
from app.services import ielts as engine
from app.services.agents import IELTS_AGENTS
from app.services.llm import LLMClient, get_llm_client

router = APIRouter(prefix="/api/ielts")


class StartIn(BaseModel):
    module: str = Field(..., max_length=16)


class AnswerIn(BaseModel):
    question_id: str = Field(..., max_length=40)
    choice_id: str = Field(..., max_length=4)


class ProductionIn(BaseModel):
    skill: str = Field(..., max_length=16)
    text: str = Field(default="", max_length=engine.MAX_PRODUCTION_CHARS)


class ProfileIn(BaseModel):
    module: str | None = Field(default=None, max_length=16)
    target_band: float | None = Field(default=None, ge=4, le=9)


def result_out(result: IeltsResult) -> dict:
    return {
        "id": result.id,
        "module": result.module,
        "overall": result.overall,
        "bands": result.bands,
        "estimated": result.estimated,
        "feedback": result.feedback,
        "created_at": result.created_at,
    }


@router.get("/meta")
def meta():
    return {
        "modules": [{"id": k, "label": v} for k, v in MODULES.items()],
        "skills": [{"id": k, "label": v} for k, v in SKILLS.items()],
        "agents": [{"id": a, "skill": s} for s, a in IELTS_AGENTS.items()],
        "total_questions": engine.TOTAL_QUESTIONS,
    }


def _get_attempt(db: Session, attempt_id: str, user: User | None) -> IeltsAttempt:
    attempt = db.get(IeltsAttempt, attempt_id)
    if attempt is None or attempt.user_id != (user.id if user else None):
        raise HTTPException(status_code=404, detail="Test introuvable.")
    return attempt


def _payload(attempt: IeltsAttempt) -> dict:
    step = engine.public_step(attempt.state)
    result = engine.compute_result(attempt.state) if step["phase"] == "done" else None
    if result is not None and attempt.result_id:
        result["saved_id"] = attempt.result_id
    return {"attempt_id": attempt.id, "module": attempt.module, **step, "result": result}


def _finish(db: Session, attempt: IeltsAttempt, user: User | None) -> None:
    if engine.phase(attempt.state) != "done" or attempt.completed_at is not None:
        return
    attempt.completed_at = datetime.now(timezone.utc)
    if user is None:
        return
    result = engine.compute_result(attempt.state)
    saved = IeltsResult(
        user_id=user.id,
        module=result["module"],
        overall=result["overall"],
        bands=result["bands"],
        estimated=result["estimated"],
        feedback=result["feedback"],
    )
    db.add(saved)
    if user.profile is None:
        user.profile = Profile(user_id=user.id)
    user.profile.ielts_module = result["module"]
    db.flush()
    attempt.result_id = saved.id


@router.post("/attempts", status_code=201)
def start_attempt(
    payload: StartIn,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db, scope="function"),
):
    try:
        state = engine.new_state(payload.module)
    except engine.InvalidStep as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    attempt = IeltsAttempt(id=str(uuid.uuid4()), user_id=user.id if user else None, module=payload.module, state=state)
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
    except engine.InvalidStep as exc:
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
    attempt = _get_attempt(db, attempt_id, user)
    state = copy.deepcopy(attempt.state)
    model = get_settings().default_model

    def grade(messages: list[dict]) -> str:
        try:
            return llm.chat(model=model, messages=messages)
        except Exception as exc:
            raise HTTPException(
                status_code=503,
                detail="L'agent d'évaluation est indisponible pour le moment. Réessayez ou passez cette épreuve.",
            ) from exc

    try:
        engine.record_production(state, payload.skill, payload.text, grade)
    except engine.InvalidStep as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    attempt.state = state
    _finish(db, attempt, user)
    return _payload(attempt)


@router.get("/me")
def my_ielts(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    results = db.scalars(
        select(IeltsResult).where(IeltsResult.user_id == user.id).order_by(IeltsResult.id.desc()).limit(10)
    ).all()
    profile = user.profile
    return {
        "module": profile.ielts_module if profile else None,
        "target_band": profile.target_band if profile else None,
        "latest": result_out(results[0]) if results else None,
        "history": [
            {"id": r.id, "overall": r.overall, "bands": r.bands, "module": r.module, "created_at": r.created_at}
            for r in reversed(results)
        ],
    }


@router.put("/me")
def update_my_ielts(payload: ProfileIn, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    if payload.module is not None and payload.module not in MODULES:
        raise HTTPException(status_code=400, detail="Module IELTS inconnu.")
    if user.profile is None:
        user.profile = Profile(user_id=user.id)
    if payload.module is not None:
        user.profile.ielts_module = payload.module
    if "target_band" in payload.model_fields_set:
        user.profile.target_band = engine.round_band(payload.target_band) if payload.target_band is not None else None
    db.flush()
    return my_ielts(user, db)
