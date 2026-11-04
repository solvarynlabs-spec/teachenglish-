"""Calendar: personal events, plus institution-wide events published by organization admins."""
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import CalendarEvent, User

router = APIRouter(prefix="/api/calendar")

Kind = Literal["cours", "examen", "seance", "echeance", "autre"]
MAX_RANGE = timedelta(days=120)


def _utc(value: datetime) -> datetime:
    """Heure ramenée en UTC (sans fuseau indiqué, elle est supposée déjà en UTC)."""
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


class EventIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)
    kind: Kind = "autre"
    starts_at: datetime
    ends_at: datetime | None = None
    scope: Literal["personal", "organization"] = "personal"

    @field_validator("title", "description")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def _check(self) -> "EventIn":
        if not self.title:
            raise ValueError("Le titre est obligatoire.")
        # Stockées en UTC : SQLite ne garde pas le fuseau, une heure « +01:00 » serait sinon relue comme UTC.
        self.starts_at = _utc(self.starts_at)
        if self.ends_at is not None:
            self.ends_at = _utc(self.ends_at)
            if self.ends_at < self.starts_at:
                raise ValueError("La fin doit être après le début.")
        return self


def _aware(value: datetime) -> datetime:
    # SQLite renvoie des dates sans fuseau : elles sont en UTC.
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _org_admin(user: User) -> bool:
    return bool(user.membership and user.membership.role == "admin")


def _visible(user: User):
    """Personal events of the user and events of their organization."""
    conditions = [CalendarEvent.user_id == user.id]
    if user.membership:
        conditions.append(CalendarEvent.org_id == user.membership.org_id)
    return or_(*conditions)


def _event_out(event: CalendarEvent, user: User) -> dict:
    organization = event.org_id is not None
    return {
        "id": event.id,
        "title": event.title,
        "description": event.description,
        "kind": event.kind,
        "starts_at": _aware(event.starts_at),
        "ends_at": _aware(event.ends_at) if event.ends_at else None,
        "scope": "organization" if organization else "personal",
        "can_edit": (event.user_id == user.id) or (organization and _org_admin(user)),
    }


@router.get("/events")
def list_events(
    start: datetime = Query(...),
    end: datetime = Query(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db, scope="function"),
):
    start, end = _utc(start), _utc(end)
    if end <= start or end - start > MAX_RANGE:
        raise HTTPException(status_code=422, detail="Période invalide (120 jours au maximum).")
    rows = db.scalars(
        select(CalendarEvent)
        .where(_visible(user), CalendarEvent.starts_at < end, or_(CalendarEvent.starts_at >= start, CalendarEvent.ends_at >= start))
        .order_by(CalendarEvent.starts_at)
    ).all()
    return [_event_out(e, user) for e in rows]


@router.get("/upcoming")
def upcoming(
    limit: int = Query(5, ge=1, le=20),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db, scope="function"),
):
    now = datetime.now(timezone.utc)
    rows = db.scalars(
        select(CalendarEvent)
        .where(_visible(user), or_(CalendarEvent.starts_at >= now, CalendarEvent.ends_at >= now))
        .order_by(CalendarEvent.starts_at)
        .limit(limit)
    ).all()
    return [_event_out(e, user) for e in rows]


@router.post("/events", status_code=201)
def create_event(payload: EventIn, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    if payload.scope == "organization":
        if not _org_admin(user):
            raise HTTPException(status_code=403, detail="Seuls les administrateurs de l’établissement publient des événements communs.")
        owner = {"org_id": user.membership.org_id}
    else:
        owner = {"user_id": user.id}
    event = CalendarEvent(
        **owner,
        created_by=user.id,
        title=payload.title,
        description=payload.description,
        kind=payload.kind,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
    )
    db.add(event)
    db.flush()
    return _event_out(event, user)


@router.delete("/events/{event_id}", status_code=204)
def delete_event(event_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    event = db.get(CalendarEvent, event_id)
    if event is None or not _event_out(event, user)["can_edit"]:
        # Même réponse pour « inexistant » et « pas à vous » : on ne révèle pas les événements des autres.
        raise HTTPException(status_code=404, detail="Événement introuvable.")
    db.delete(event)
