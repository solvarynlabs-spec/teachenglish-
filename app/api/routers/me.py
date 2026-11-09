from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import verify_password
from app.db import get_db
from app.data.profile_options import LEARNING_FORMATS, MAX_OBJECTIVES, OBJECTIVES, SELF_LEVELS
from app.models import DiagnosticResult, Message, Profile, User
from app.schemas.me import DiagnosticIn, DiagnosticOut, ProfileIn, ProfileOut, ProgressOut
from app.services.agents import AGENTS, AUDIENCES, DOMAINS, resolve_agent
from app.services.auth import SESSION_COOKIE
from app.services.dashboard import build_dashboard
from app.services.notifications import check_milestones
from app.services.plans import user_usage
from app.services.privacy import OrgError, delete_account, export_user_data

router = APIRouter(prefix="/api/me")


class DeleteAccountRequest(BaseModel):
    password: str = Field(..., min_length=1, max_length=128)


@router.get("/usage")
def usage(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    """Effective plan and today's message quota."""
    return user_usage(db, user).as_dict()


@router.get("/export")
def export(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    """Right of access / portability: every piece of personal data, as a JSON download."""
    filename = f"teachinenglish-mes-donnees-{datetime.now(timezone.utc):%Y-%m-%d}.json"
    return JSONResponse(
        jsonable_encoder(export_user_data(db, user)),
        headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"},
    )


@router.delete("", status_code=204)
def delete_me(
    payload: DeleteAccountRequest,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db, scope="function"),
):
    """Right to erasure: deletes the account and all associated data. Requires the password."""
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=400, detail="Mot de passe incorrect.")
    try:
        delete_account(db, user)
    except OrgError as error:
        raise HTTPException(status_code=error.status, detail=error.message) from error
    response.delete_cookie(SESSION_COOKIE, path="/")

JOURNEY_STEPS = {"landing", "onboarding", "diagnostic", "roadmap", "train"}
DIAGNOSTIC_HISTORY_LIMIT = 50


def profile_out(user: User) -> ProfileOut:
    profile = user.profile
    return ProfileOut(
        display_name=user.display_name,
        audience=profile.audience if profile else None,
        domain=profile.domain if profile else None,
        journey_step=profile.journey_step if profile else None,
        preferred_agent=resolve_agent(profile.preferred_agent) if profile else None,
        institution=profile.institution if profile else None,
        faculty=profile.faculty if profile else None,
        objectives=(profile.objectives or []) if profile else [],
        learning_format=profile.learning_format if profile else None,
        self_level=profile.self_level if profile else None,
        show_achievements=(profile.show_achievements is not False) if profile else True,
        updated_at=profile.updated_at if profile else None,
    )


def diagnostic_out(result: DiagnosticResult) -> DiagnosticOut:
    return DiagnosticOut(
        id=result.id,
        score=result.score,
        cefr=result.cefr,
        skill_scores=result.skill_scores,
        strengths=result.strengths,
        weaknesses=result.weaknesses,
        roadmap=result.roadmap,
        details=result.details,
        created_at=result.created_at,
    )


def _check(value: str | None, allowed, label: str) -> None:
    if value is not None and value not in allowed:
        raise HTTPException(status_code=400, detail=f"{label} inconnu : '{value}'.")


@router.get("/profile", response_model=ProfileOut)
def get_profile(user: User = Depends(get_current_user)):
    return profile_out(user)


@router.put("/profile", response_model=ProfileOut)
def update_profile(payload: ProfileIn, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    """Partial update: only the fields present in the request body are changed."""
    changes = payload.model_dump(exclude_unset=True)
    _check(changes.get("audience"), AUDIENCES, "Profil")
    _check(changes.get("domain"), DOMAINS, "Domaine")
    if changes.get("preferred_agent"):
        changes["preferred_agent"] = resolve_agent(changes["preferred_agent"])
    _check(changes.get("preferred_agent"), AGENTS, "Agent")
    _check(changes.get("journey_step"), JOURNEY_STEPS, "Étape")
    _check(changes.get("learning_format"), LEARNING_FORMATS, "Format")
    _check(changes.get("self_level"), SELF_LEVELS, "Niveau")
    if "objectives" in changes:
        objectives = list(dict.fromkeys(changes["objectives"] or []))
        for objective in objectives:
            _check(objective, OBJECTIVES, "Objectif")
        if len(objectives) > MAX_OBJECTIVES:
            raise HTTPException(status_code=400, detail=f"Choisissez au plus {MAX_OBJECTIVES} objectifs.")
        changes["objectives"] = objectives
    for field in ("institution", "faculty"):
        if field in changes:
            changes[field] = (changes[field] or "").strip() or None

    if "display_name" in changes:
        user.display_name = (changes.pop("display_name") or "").strip()
    if changes:
        if user.profile is None:
            user.profile = Profile(user_id=user.id)
        for field, value in changes.items():
            setattr(user.profile, field, value)
    db.flush()
    db.refresh(user)
    return profile_out(user)


@router.post("/diagnostics", response_model=DiagnosticOut, status_code=201)
def add_diagnostic(payload: DiagnosticIn, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    result = DiagnosticResult(user_id=user.id, **payload.model_dump())
    db.add(result)
    db.flush()
    check_milestones(db, user)
    db.flush()
    return diagnostic_out(result)


@router.get("/diagnostics", response_model=list[DiagnosticOut])
def list_diagnostics(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    results = db.scalars(
        select(DiagnosticResult)
        .where(DiagnosticResult.user_id == user.id)
        .order_by(DiagnosticResult.id.desc())
        .limit(DIAGNOSTIC_HISTORY_LIMIT)
    ).all()
    return [diagnostic_out(r) for r in results]


@router.get("/dashboard")
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    """Learner dashboard (SRS §4.11): path, lessons, assessments, skills, recent exercises, history, badges."""
    return build_dashboard(db, user)


@router.get("/progress", response_model=ProgressOut)
def progress(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    user_messages = select(Message).where(Message.user_id == user.id, Message.role == "user").subquery()

    total, conversations, active_days, last_activity = db.execute(
        select(
            func.count(),
            func.count(func.distinct(user_messages.c.conversation_id)),
            func.count(func.distinct(func.date(user_messages.c.created_at))),
            func.max(user_messages.c.created_at),
        ).select_from(user_messages)
    ).one()

    by_agent = dict(
        db.execute(
            select(user_messages.c.agent_id, func.count())
            .select_from(user_messages)
            .group_by(user_messages.c.agent_id)
        ).all()
    )

    diagnostics = db.scalars(
        select(DiagnosticResult).where(DiagnosticResult.user_id == user.id).order_by(DiagnosticResult.id)
    ).all()

    return ProgressOut(
        total_messages=total,
        conversations=conversations,
        active_days=active_days,
        last_activity=last_activity,
        messages_by_agent=by_agent,
        diagnostics_count=len(diagnostics),
        latest_diagnostic=diagnostic_out(diagnostics[-1]) if diagnostics else None,
        first_score=diagnostics[0].score if diagnostics else None,
        best_score=max(d.score for d in diagnostics) if diagnostics else None,
    )
