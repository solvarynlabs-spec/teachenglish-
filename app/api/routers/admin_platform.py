"""Platform administration (SRS §4.13, §5.4, §5.5): disciplines, AI usage limits and monitoring,
reports of incorrect AI output, error monitoring and report exports."""
import csv
import io
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user, require_roles
from app.api.routers.chat import client_ip
from app.core.observability import ERROR_COUNTS, RECENT_ERRORS
from app.db import get_db
from app.models import AIFeedbackReport, AIInteraction, DiagnosticResult, LessonAttempt, Message, User
from app.services import content, disciplines
from app.services.limits import get_limits, save_limits
from app.services.llm import provider_info
from app.services.plans import effective_plan
from app.services.roles import audit

router = APIRouter(prefix="/api")

admin_only = require_roles("admin")
reviewer = require_roles("admin", "instructor")

REPORT_SOURCES = {"chat", "correction", "diagnostic"}
REPORT_REASONS = {
    "incorrect": "Information ou correction incorrecte",
    "inappropriate": "Contenu inapproprié",
    "unclear": "Réponse peu claire",
    "other": "Autre",
}
REPORT_STATUSES = {"open", "resolved", "dismissed"}


# ---------- Disciplines ----------

class DisciplineIn(BaseModel):
    id: str = Field(..., max_length=32)
    label: str = Field(..., max_length=80)
    description: str = Field(default="", max_length=300)


class DisciplineUpdate(BaseModel):
    label: str | None = Field(default=None, max_length=80)
    description: str | None = Field(default=None, max_length=300)
    active: bool | None = None


@router.get("/admin/disciplines")
def list_disciplines(_: User = Depends(reviewer), db: Session = Depends(get_db, scope="function")):
    return disciplines.listing(db)


@router.post("/admin/disciplines", status_code=201)
def create_discipline(payload: DisciplineIn, user: User = Depends(admin_only), db: Session = Depends(get_db, scope="function")):
    try:
        row = disciplines.create(db, payload.id, payload.label, payload.description)
    except disciplines.DisciplineError as exc:
        raise HTTPException(status_code=exc.status, detail=exc.message) from exc
    content.bump_version(db)
    disciplines.refresh(db)
    audit(db, user, "discipline.create", "discipline", None, discipline=row.id, label=row.label)
    return {"id": row.id, "label": row.label, "description": row.description, "builtin": False, "active": row.active}


@router.patch("/admin/disciplines/{discipline_id}")
def update_discipline(
    discipline_id: str, payload: DisciplineUpdate, user: User = Depends(admin_only), db: Session = Depends(get_db, scope="function")
):
    try:
        row = disciplines.update(db, discipline_id, payload.label, payload.description, payload.active)
    except disciplines.DisciplineError as exc:
        raise HTTPException(status_code=exc.status, detail=exc.message) from exc
    content.bump_version(db)
    disciplines.refresh(db)
    audit(db, user, "discipline.update", "discipline", None, discipline=row.id, active=row.active)
    return {"id": row.id, "label": row.label, "description": row.description, "builtin": False, "active": row.active}


# ---------- Limites d'usage de l'IA ----------

class UserLimitIn(BaseModel):
    daily_limit: int | None = Field(default=None, ge=0, le=100000)


@router.get("/limits")
def public_limits(db: Session = Depends(get_db, scope="function")):
    """Limits the interface needs to know (no personal data)."""
    limits = get_limits(db)
    return {
        "voice_max_seconds": limits["voice_max_seconds"],
        "correction_max_chars": limits["correction_max_chars"],
        **provider_info(),
    }


@router.get("/admin/limits")
def read_limits(_: User = Depends(admin_only), db: Session = Depends(get_db, scope="function")):
    return get_limits(db)


@router.put("/admin/limits")
def update_limits(payload: dict, user: User = Depends(admin_only), db: Session = Depends(get_db, scope="function")):
    before = get_limits(db)
    try:
        after = save_limits(db, payload, user)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    changed = {k: {"before": before[k], "after": after[k]} for k in after if before.get(k) != after[k]}
    if changed:
        audit(db, user, "limits.update", "settings", None, **changed)
    return after


@router.put("/admin/users/{user_id}/limit")
def user_limit(user_id: int, payload: UserLimitIn, admin: User = Depends(admin_only), db: Session = Depends(get_db, scope="function")):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")
    audit(db, admin, "user.limit", "user", target.id, before=target.daily_limit_override, after=payload.daily_limit)
    target.daily_limit_override = payload.daily_limit
    return {"id": target.id, "daily_limit_override": target.daily_limit_override}


@router.get("/admin/ai-usage")
def ai_usage(days: int = 14, _: User = Depends(admin_only), db: Session = Depends(get_db, scope="function")):
    """AI usage monitoring: requests per day and per kind, and the heaviest users of the period."""
    days = max(1, min(days, 90))
    today = datetime.now(timezone.utc).date()
    since = today - timedelta(days=days - 1)
    since_naive = datetime.combine(since, datetime.min.time())

    messages = dict(
        db.execute(
            select(func.date(Message.created_at), func.count())
            .where(Message.role == "user", Message.created_at >= since_naive)
            .group_by(func.date(Message.created_at))
        ).all()
    )
    interactions: dict[tuple[str, str], int] = {}
    for created, kind in db.execute(
        select(AIInteraction.created_at, AIInteraction.kind).where(AIInteraction.created_at >= since_naive)
    ):
        key = (str(created)[:10], kind)
        interactions[key] = interactions.get(key, 0) + 1

    per_day = []
    for offset in range(days):
        day = (since + timedelta(days=offset)).isoformat()
        per_day.append(
            {
                "date": day,
                "chat": int(messages.get(day, 0) or 0),
                "corrections": interactions.get((day, "writing_correction"), 0),
                "gradings": interactions.get((day, "diagnostic_grading"), 0),
            }
        )

    top = db.execute(
        select(User.id, User.email, func.count(Message.id))
        .join(Message, Message.user_id == User.id)
        .where(Message.role == "user", Message.created_at >= since_naive)
        .group_by(User.id, User.email)
        .order_by(func.count(Message.id).desc())
        .limit(10)
    ).all()
    users = {u.id: u for u in db.scalars(select(User).where(User.id.in_([row[0] for row in top])))}
    return {
        "days": per_day,
        "totals": {
            "chat": sum(d["chat"] for d in per_day),
            "corrections": sum(d["corrections"] for d in per_day),
            "gradings": sum(d["gradings"] for d in per_day),
        },
        "top_users": [
            {
                "id": uid,
                "email": email,
                "requests": count,
                "plan": effective_plan(users[uid])[0] if uid in users else None,
                "daily_limit_override": users[uid].daily_limit_override if uid in users else None,
            }
            for uid, email, count in top
        ],
    }


# ---------- Signalements des réponses de l'IA ----------

class ReportIn(BaseModel):
    source: str = Field(..., max_length=24)
    agent_id: str | None = Field(default=None, max_length=32)
    excerpt: str = Field(..., min_length=1, max_length=8000)
    reason: str = Field(..., max_length=24)
    comment: str = Field(default="", max_length=1000)


class ReportUpdate(BaseModel):
    status: str
    resolution_note: str = Field(default="", max_length=500)


_guest_reports: dict[str, list[datetime]] = {}


@router.post("/ai-reports", status_code=201)
def report_ai_output(
    payload: ReportIn,
    http_request: Request,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db, scope="function"),
):
    """A learner flags an incorrect or inappropriate AI answer (SRS §5.4)."""
    if payload.source not in REPORT_SOURCES:
        raise HTTPException(status_code=400, detail="Source de signalement inconnue.")
    if payload.reason not in REPORT_REASONS:
        raise HTTPException(status_code=400, detail="Motif de signalement inconnu.")
    if user is None:  # anti-abus : 10 signalements par heure et par adresse pour les invités
        ip = client_ip(http_request)
        now = datetime.now(timezone.utc)
        recent = [t for t in _guest_reports.get(ip, []) if now - t < timedelta(hours=1)]
        if len(recent) >= 10:
            raise HTTPException(status_code=429, detail="Trop de signalements. Réessayez plus tard.")
        _guest_reports[ip] = [*recent, now]
    report = AIFeedbackReport(
        user_id=user.id if user else None,
        source=payload.source,
        agent_id=payload.agent_id,
        excerpt=payload.excerpt.strip()[:4000],
        reason=payload.reason,
        comment=payload.comment.strip(),
    )
    db.add(report)
    db.flush()
    return {"id": report.id, "status": report.status}


@router.get("/admin/reports")
def list_reports(status: str = "open", _: User = Depends(reviewer), db: Session = Depends(get_db, scope="function")):
    stmt = select(AIFeedbackReport).order_by(AIFeedbackReport.id.desc()).limit(200)
    if status in REPORT_STATUSES:
        stmt = stmt.where(AIFeedbackReport.status == status)
    reports = db.scalars(stmt).all()
    emails = {u.id: u.email for u in db.scalars(select(User).where(User.id.in_({r.user_id for r in reports if r.user_id})))}
    counts = dict(db.execute(select(AIFeedbackReport.status, func.count()).group_by(AIFeedbackReport.status)).all())
    return {
        "counts": {s: counts.get(s, 0) for s in REPORT_STATUSES},
        "reasons": [{"id": k, "label": v} for k, v in REPORT_REASONS.items()],
        "reports": [
            {
                "id": r.id,
                "source": r.source,
                "agent_id": r.agent_id,
                "excerpt": r.excerpt,
                "reason": r.reason,
                "reason_label": REPORT_REASONS.get(r.reason, r.reason),
                "comment": r.comment,
                "status": r.status,
                "resolution_note": r.resolution_note,
                "reporter": emails.get(r.user_id) if r.user_id else None,
                "created_at": r.created_at,
                "resolved_at": r.resolved_at,
            }
            for r in reports
        ],
    }


@router.patch("/admin/reports/{report_id}")
def review_report(report_id: int, payload: ReportUpdate, user: User = Depends(reviewer), db: Session = Depends(get_db, scope="function")):
    report = db.get(AIFeedbackReport, report_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Signalement introuvable.")
    if payload.status not in REPORT_STATUSES:
        raise HTTPException(status_code=400, detail="Statut inconnu.")
    report.status = payload.status
    report.resolution_note = payload.resolution_note.strip()
    report.resolved_at = datetime.now(timezone.utc) if payload.status != "open" else None
    report.resolved_by = user.id if payload.status != "open" else None
    audit(db, user, "report.review", "ai_report", report.id, after=payload.status)
    return {"id": report.id, "status": report.status}


# ---------- Supervision des erreurs ----------

@router.get("/admin/errors")
def recent_errors(_: User = Depends(admin_only)):
    return {"total_since_start": ERROR_COUNTS["total"], "recent": list(RECENT_ERRORS)}


# ---------- Exports autorisés ----------

def _csv(rows: list[list], header: list[str], filename: str) -> StreamingResponse:
    buffer = io.StringIO()
    writer = csv.writer(buffer, delimiter=";")
    writer.writerow(header)
    writer.writerows(rows)
    data = "﻿" + buffer.getvalue()  # BOM : ouverture correcte dans Excel
    return StreamingResponse(
        iter([data]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"},
    )


@router.get("/admin/export/users.csv")
def export_users(user: User = Depends(admin_only), db: Session = Depends(get_db, scope="function")):
    """Accounts report (no conversations, no texts): for authorised administrative use only."""
    users = db.scalars(select(User).order_by(User.id)).all()
    completed = dict(
        db.execute(select(LessonAttempt.user_id, func.count(func.distinct(LessonAttempt.lesson_id))).where(LessonAttempt.passed).group_by(LessonAttempt.user_id)).all()
    )
    last_level = {}
    for d in db.scalars(select(DiagnosticResult).order_by(DiagnosticResult.id)):
        last_level[d.user_id] = d.cefr
    rows = [
        [
            u.id,
            u.email,
            u.display_name,
            u.role,
            u.status,
            u.plan,
            u.profile.audience if u.profile else "",
            u.profile.domain if u.profile else "",
            u.profile.institution if u.profile else "",
            last_level.get(u.id, ""),
            completed.get(u.id, 0),
            u.created_at.date().isoformat() if u.created_at else "",
        ]
        for u in users
    ]
    audit(db, user, "export.users", "report", None, rows=len(rows))
    header = ["id", "email", "nom", "rôle", "statut", "plan", "catégorie", "discipline", "établissement", "niveau estimé", "leçons réussies", "inscription"]
    return _csv(rows, header, f"teachinenglish-comptes-{datetime.now(timezone.utc):%Y-%m-%d}.csv")


@router.get("/admin/export/activity.csv")
def export_activity(user: User = Depends(admin_only), db: Session = Depends(get_db, scope="function")):
    """Aggregated activity per day over 90 days (no personal data)."""
    usage = ai_usage(90, user, db)
    attempts: dict[str, int] = {}
    for (created,) in db.execute(select(LessonAttempt.created_at)):
        key = str(created)[:10]
        attempts[key] = attempts.get(key, 0) + 1
    rows = [[d["date"], d["chat"], d["corrections"], d["gradings"], attempts.get(d["date"], 0)] for d in usage["days"]]
    audit(db, user, "export.activity", "report", None, rows=len(rows))
    return _csv(rows, ["date", "messages IA", "corrections", "évaluations IA", "exercices"], f"teachinenglish-activite-{datetime.now(timezone.utc):%Y-%m-%d}.csv")
