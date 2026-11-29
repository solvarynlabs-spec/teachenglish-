"""Cours en ligne : séances en direct (lien de visioconférence) planifiées par les formateurs.

- Formateurs et administrateurs : séances ouvertes à tous les comptes, ou réservées à leur établissement.
- Coordinateurs : séances réservées à leur établissement.
- Tous les comptes : liste des séances visibles, inscription (rappel la veille), lien « Rejoindre ».
"""
from datetime import datetime, timedelta, timezone
from typing import Literal
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.db import get_db
from app.models import LiveSession, LiveSessionAttendee, Membership, User
from app.services.notifications import notify
from app.services.roles import audit

router = APIRouter(prefix="/api/live-sessions")

HOSTS = ("instructor", "coordinator", "admin")
JOIN_EARLY = timedelta(minutes=15)  # le lien s’active 15 minutes avant le début
LEVELS = ("", "A2", "B1", "B2", "C1", "C2")


def _utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


class SessionIn(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    description: str = Field(default="", max_length=1000)
    starts_at: datetime
    duration_min: int = Field(default=60, ge=15, le=240)
    meeting_url: str = Field(min_length=10, max_length=500)
    level: str = Field(default="", max_length=8)
    scope: Literal["platform", "organization"] = "platform"

    @field_validator("title", "description", "meeting_url", "level")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def _check(self) -> "SessionIn":
        url = urlparse(self.meeting_url)
        if url.scheme != "https" or not url.netloc:
            raise ValueError("Le lien de la visioconférence doit commencer par https:// (Google Meet, Zoom, Jitsi…).")
        if self.level not in LEVELS:
            raise ValueError("Niveau inconnu.")
        self.starts_at = _utc(self.starts_at)
        return self


class SessionPatch(BaseModel):
    status: Literal["scheduled", "cancelled"]


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _visible(user: User):
    conditions = [LiveSession.org_id.is_(None)]
    if user.membership:
        conditions.append(LiveSession.org_id == user.membership.org_id)
    return or_(*conditions)


def _can_edit(session: LiveSession, user: User) -> bool:
    if user.role == "admin" or session.created_by == user.id:
        return True
    # Coordinateur de l’établissement concerné
    return bool(
        session.org_id is not None
        and user.role == "coordinator"
        and user.membership
        and user.membership.org_id == session.org_id
    )


def _out(session: LiveSession, user: User, db: Session, now: datetime) -> dict:
    start = _aware(session.starts_at)
    end = start + timedelta(minutes=session.duration_min)
    host = db.get(User, session.created_by) if session.created_by else None
    registered = db.scalar(
        select(LiveSessionAttendee.id).where(LiveSessionAttendee.session_id == session.id, LiveSessionAttendee.user_id == user.id)
    )
    attendees = db.scalar(select(func.count(LiveSessionAttendee.id)).where(LiveSessionAttendee.session_id == session.id)) or 0
    live = start - JOIN_EARLY <= now <= end
    return {
        "id": session.id,
        "title": session.title,
        "description": session.description,
        "starts_at": start,
        "ends_at": end,
        "duration_min": session.duration_min,
        "level": session.level,
        "scope": "organization" if session.org_id else "platform",
        "status": session.status,
        "host": (host.display_name or "Formateur") if host else "Formateur",
        "attendees": attendees,
        "registered": registered is not None,
        "can_edit": _can_edit(session, user),
        "state": "cancelled" if session.status == "cancelled" else "live" if live else "past" if now > end else "upcoming",
        # Le lien n’est donné qu’au moment de rejoindre (ou à l’organisateur).
        "meeting_url": session.meeting_url if (live and session.status == "scheduled") or _can_edit(session, user) else None,
    }


def _get(db: Session, session_id: int, user: User) -> LiveSession:
    session = db.scalar(select(LiveSession).where(LiveSession.id == session_id, _visible(user)))
    if session is None:
        raise HTTPException(status_code=404, detail="Séance introuvable.")
    return session


@router.get("")
def list_sessions(
    when: Literal["upcoming", "past"] = Query("upcoming"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db, scope="function"),
):
    now = datetime.now(timezone.utc)
    stmt = select(LiveSession).where(_visible(user))
    if when == "upcoming":
        # Encore à venir ou en cours (fin pas encore atteinte : séance de 4 h au plus)
        stmt = stmt.where(LiveSession.starts_at >= now - timedelta(hours=4)).order_by(LiveSession.starts_at)
    else:
        stmt = stmt.where(LiveSession.starts_at < now).order_by(LiveSession.starts_at.desc()).limit(30)
    rows = [_out(s, user, db, now) for s in db.scalars(stmt)]
    if when == "upcoming":
        rows = [r for r in rows if r["state"] != "past"]
    else:
        rows = [r for r in rows if r["state"] in ("past", "cancelled")]
    return {"sessions": rows, "can_host": user.role in HOSTS}


@router.post("", status_code=201)
def create_session(
    payload: SessionIn,
    user: User = Depends(require_roles(*HOSTS)),
    db: Session = Depends(get_db, scope="function"),
):
    if payload.starts_at < datetime.now(timezone.utc) - timedelta(minutes=5):
        raise HTTPException(status_code=422, detail="La séance doit commencer dans le futur.")
    org_id = None
    if payload.scope == "organization" or user.role == "coordinator":
        if not user.membership:
            raise HTTPException(status_code=422, detail="Rejoignez d’abord un établissement pour lui réserver une séance.")
        org_id = user.membership.org_id
    session = LiveSession(
        org_id=org_id,
        created_by=user.id,
        title=payload.title,
        description=payload.description,
        starts_at=payload.starts_at,
        duration_min=payload.duration_min,
        meeting_url=payload.meeting_url,
        level=payload.level,
    )
    db.add(session)
    db.flush()
    audit(db, user, "live_session.create", "live_session", session.id, scope=payload.scope, starts_at=payload.starts_at.isoformat())
    # Séance d’établissement : les membres sont prévenus.
    if org_id is not None:
        members = db.scalars(select(User).join(Membership, Membership.user_id == User.id).where(Membership.org_id == org_id, User.id != user.id))
        for member in members:
            notify(
                db,
                member,
                "live_session",
                f"Nouveau cours en ligne : {session.title}",
                f"Le {payload.starts_at.strftime('%d/%m/%Y à %H:%M')} (UTC). Inscrivez-vous pour recevoir un rappel.",
                "/cours-en-ligne",
                dedup=f"live-new:{session.id}",
            )
    return _out(session, user, db, datetime.now(timezone.utc))


@router.patch("/{session_id}")
def update_session(
    session_id: int,
    payload: SessionPatch,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db, scope="function"),
):
    session = _get(db, session_id, user)
    if not _can_edit(session, user):
        raise HTTPException(status_code=403, detail="Seul l’organisateur peut modifier cette séance.")
    if payload.status != session.status:
        session.status = payload.status
        audit(db, user, f"live_session.{'cancel' if payload.status == 'cancelled' else 'restore'}", "live_session", session.id)
        if payload.status == "cancelled":
            attendees = db.scalars(
                select(User).join(LiveSessionAttendee, LiveSessionAttendee.user_id == User.id).where(LiveSessionAttendee.session_id == session.id)
            )
            for attendee in attendees:
                notify(db, attendee, "live_session", f"Séance annulée : {session.title}", "", "/cours-en-ligne", dedup=f"live-cancel:{session.id}")
    return _out(session, user, db, datetime.now(timezone.utc))


@router.delete("/{session_id}", status_code=204)
def delete_session(session_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    session = _get(db, session_id, user)
    if not _can_edit(session, user):
        raise HTTPException(status_code=403, detail="Seul l’organisateur peut supprimer cette séance.")
    audit(db, user, "live_session.delete", "live_session", session.id, title=session.title)
    db.delete(session)


@router.post("/{session_id}/register")
def register(session_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    session = _get(db, session_id, user)
    if session.status == "cancelled":
        raise HTTPException(status_code=409, detail="Cette séance est annulée.")
    exists = db.scalar(
        select(LiveSessionAttendee.id).where(LiveSessionAttendee.session_id == session.id, LiveSessionAttendee.user_id == user.id)
    )
    if not exists:
        db.add(LiveSessionAttendee(session_id=session.id, user_id=user.id))
        db.flush()
    return _out(session, user, db, datetime.now(timezone.utc))


@router.delete("/{session_id}/register")
def unregister(session_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    session = _get(db, session_id, user)
    db.execute(delete(LiveSessionAttendee).where(LiveSessionAttendee.session_id == session.id, LiveSessionAttendee.user_id == user.id))
    db.flush()
    return _out(session, user, db, datetime.now(timezone.utc))
