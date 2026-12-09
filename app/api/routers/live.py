"""Cours en ligne : séances en direct (lien de visioconférence) planifiées par les formateurs.

- Formateurs et administrateurs : séances ouvertes à tous les comptes, réservées à leur établissement, ou aux
  personnes choisies (invitations). Réunion instantanée possible (commence tout de suite).
- Coordinateurs : séances réservées à leur établissement ou à des membres choisis.
- Sans lien fourni, la séance a lieu dans le site : salle de visioconférence intégrée (caméra, micro, écran).
- Tous les comptes : liste des séances visibles, inscription (rappel la veille), lien « Rejoindre ».
"""
from datetime import datetime, timedelta, timezone
from typing import Literal
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import and_, delete, func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.db import get_db
from app.models import LiveSession, LiveSessionAttendee, LiveSessionInvite, Membership, User
from app.services.notifications import notify
from app.services.rtc import MAX_PARTICIPANTS, ROOMS, RoomFull, ice_servers
from app.services.roles import audit

router = APIRouter(prefix="/api/live-sessions")

HOSTS = ("instructor", "coordinator", "admin")
NOT_HOST = (
    "Les appels vidéo sont créés par les professeurs (cours) et les organisateurs (conférences). "
    "Vous rejoignez les séances auxquelles vous êtes invité depuis « Cours en ligne »."
)
JOIN_EARLY = timedelta(minutes=15)  # le lien s’active 15 minutes avant le début
LEVELS = ("", "A2", "B1", "B2", "C1", "C2")
MAX_INVITEES = 100



def _utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


class SessionIn(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    description: str = Field(default="", max_length=1000)
    starts_at: datetime
    duration_min: int = Field(default=60, ge=15, le=240)
    meeting_url: str = Field(default="", max_length=500)  # vide : salle de visioconférence intégrée au site
    level: str = Field(default="", max_length=8)
    scope: Literal["platform", "organization", "invited"] = "platform"
    kind: Literal["cours", "conference"] = "cours"
    invitees: list[int] = Field(default_factory=list, max_length=MAX_INVITEES)
    # Personnes hors de l’établissement, désignées par leur adresse e-mail exacte
    invite_emails: list[str] = Field(default_factory=list, max_length=MAX_INVITEES)
    instant: bool = False  # réunion instantanée : commence maintenant

    @field_validator("title", "description", "meeting_url", "level")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def _check(self) -> "SessionIn":
        if self.meeting_url:
            url = urlparse(self.meeting_url)
            if url.scheme != "https" or not url.netloc:
                raise ValueError("Le lien de la visioconférence doit commencer par https:// (Google Meet, Zoom, Jitsi…).")
        self.invite_emails = [e.strip().lower() for e in self.invite_emails if e.strip()]
        if self.scope == "invited" and not self.invitees and not self.invite_emails:
            raise ValueError("Choisissez au moins une personne à inviter.")
        if self.level not in LEVELS:
            raise ValueError("Niveau inconnu.")
        self.starts_at = _utc(self.starts_at)
        return self


class SessionPatch(BaseModel):
    status: Literal["scheduled", "cancelled"]


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _visible(user: User):
    """Séances ouvertes à tous, celles de l’établissement, celles où l’on est invité, et les siennes."""
    invited = select(LiveSessionInvite.session_id).where(LiveSessionInvite.user_id == user.id)
    # Les conférences réunissent des professeurs : un étudiant n’en voit une que s’il y est invité.
    open_kind = LiveSession.kind.in_(("cours", "conference")) if user.role in HOSTS else LiveSession.kind == "cours"
    conditions = [
        and_(LiveSession.audience == "platform", open_kind),
        LiveSession.id.in_(invited),
        LiveSession.created_by == user.id,
    ]
    if user.membership:
        conditions.append(and_(LiveSession.audience == "organization", LiveSession.org_id == user.membership.org_id, open_kind))
    return or_(*conditions)


def _candidates(user: User):
    """Personnes qu’un organisateur peut inviter : tout compte actif pour un administrateur, sinon son établissement."""
    stmt = select(User).where(User.status == "active", User.id != user.id)
    if user.role != "admin":
        if not user.membership:
            return None
        stmt = stmt.join(Membership, Membership.user_id == User.id).where(Membership.org_id == user.membership.org_id)
    return stmt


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
        "scope": session.audience,
        "kind": session.kind,
        "invitees": (
            [
                u.display_name or u.email
                for u in db.scalars(
                    select(User)
                    .join(LiveSessionInvite, LiveSessionInvite.user_id == User.id)
                    .where(LiveSessionInvite.session_id == session.id)
                )
            ]
            if _can_edit(session, user)
            else []
        ),
        "status": session.status,
        "host": (host.display_name or "Formateur") if host else "Formateur",
        "attendees": attendees,
        "registered": registered is not None,
        "can_edit": _can_edit(session, user),
        "state": "cancelled" if session.status == "cancelled" else "live" if live else "past" if now > end else "upcoming",
        # Le lien externe n’est donné qu’au moment de rejoindre (ou à l’organisateur).
        "meeting_url": (
            session.meeting_url
            if session.meeting_url and ((live and session.status == "scheduled") or _can_edit(session, user))
            else None
        ),
        "in_app": not session.meeting_url,  # visioconférence dans le site
        "in_room": ROOMS.count(session.id) if not session.meeting_url else 0,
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
    # Les professeurs créent des cours pour leurs étudiants, et des conférences entre professeurs avec les
    # organisateurs (coordinateurs, administrateurs). Les étudiants rejoignent les séances où ils sont attendus.
    can_host = user.role in HOSTS
    return {"sessions": rows, "can_host": can_host, "can_broadcast": can_host}


@router.get("/people")
def people(
    q: str = Query("", max_length=80),
    kind: Literal["cours", "conference"] = "cours",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db, scope="function"),
):
    """Personnes à inviter (recherche par nom ou e-mail) ; pour une conférence, seulement des professeurs."""
    if user.role not in HOSTS:
        raise HTTPException(status_code=403, detail=NOT_HOST)
    stmt = _candidates(user)
    term = q.strip().lower()
    if stmt is not None and kind == "conference":
        stmt = stmt.where(User.role.in_(HOSTS))
    if stmt is None:
        # Sans établissement : on peut inviter quelqu’un dont on connaît l’adresse e-mail exacte.
        exact_stmt = select(User).where(func.lower(User.email) == term, User.status == "active", User.id != user.id)
        if kind == "conference":
            exact_stmt = exact_stmt.where(User.role.in_(HOSTS))
        exact = db.scalar(exact_stmt) if "@" in term else None
        people = [{"id": exact.id, "name": exact.display_name or exact.email.split("@")[0], "email": exact.email, "role": exact.role}] if exact else []
        return {"people": people, "scope": "email"}
    if term:
        like = f"%{term}%"
        stmt = stmt.where(or_(func.lower(User.display_name).like(like), func.lower(User.email).like(like)))
    rows = db.scalars(stmt.order_by(User.display_name, User.email).limit(30))
    return {
        "people": [
            {"id": u.id, "name": u.display_name or u.email.split("@")[0], "email": u.email, "role": u.role} for u in rows
        ],
        "scope": "platform" if user.role == "admin" else "organization",
    }


@router.post("", status_code=201)
def create_session(
    payload: SessionIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db, scope="function"),
):
    now = datetime.now(timezone.utc)
    starts_at = now if payload.instant else payload.starts_at
    if starts_at < now - timedelta(minutes=5):
        raise HTTPException(status_code=422, detail="La séance doit commencer dans le futur.")
    if user.role not in HOSTS:
        raise HTTPException(status_code=403, detail=NOT_HOST)
    audience = payload.scope
    if user.role == "coordinator" and audience == "platform":
        audience = "organization"  # un coordinateur organise pour son établissement
    org_id = None
    if audience == "organization":
        if not user.membership:
            raise HTTPException(status_code=422, detail="Rejoignez d’abord un établissement pour lui réserver une séance.")
        org_id = user.membership.org_id

    invitees: list[User] = []
    if audience == "invited":
        candidates = _candidates(user)
        allowed = (
            {u.id: u for u in db.scalars(candidates.where(User.id.in_(payload.invitees)))} if candidates is not None else {}
        )
        if set(payload.invitees) - set(allowed):
            raise HTTPException(status_code=422, detail="Certaines personnes ne peuvent pas être invitées (hors de votre établissement).")
        invitees = list(allowed.values())
        if payload.invite_emails:
            by_email = {
                u.email.lower(): u
                for u in db.scalars(select(User).where(func.lower(User.email).in_(payload.invite_emails), User.status == "active"))
            }
            unknown = [e for e in payload.invite_emails if e not in by_email]
            if unknown:
                raise HTTPException(status_code=422, detail="Aucun compte TeachInEnglish pour : " + ", ".join(unknown[:5]))
            known = {u.id for u in invitees}
            invitees += [u for u in by_email.values() if u.id not in known and u.id != user.id]
        if payload.kind == "conference":
            students = [u.display_name or u.email for u in invitees if u.role not in HOSTS]
            if students:
                raise HTTPException(
                    status_code=422,
                    detail="Une conférence réunit des professeurs : " + ", ".join(students[:5]) + " n’a pas un compte professeur.",
                )

    session = LiveSession(
        org_id=org_id,
        audience=audience,
        kind=payload.kind,
        created_by=user.id,
        title=payload.title,
        description=payload.description,
        starts_at=starts_at,
        duration_min=payload.duration_min,
        meeting_url=payload.meeting_url,
        level=payload.level,
    )
    db.add(session)
    db.flush()
    for person in invitees:
        db.add(LiveSessionInvite(session_id=session.id, user_id=person.id))
        db.add(LiveSessionAttendee(session_id=session.id, user_id=person.id))  # inscrit d’office : rappel, compteur
    audit(db, user, "live_session.create", "live_session", session.id, scope=audience, instant=payload.instant,
          invitees=len(invitees), starts_at=starts_at.isoformat())

    host = user.display_name or "Un professeur"
    label = "conférence" if payload.kind == "conference" else "cours en ligne"
    when = "maintenant" if payload.instant else "le " + starts_at.strftime("%d/%m/%Y à %H:%M") + " (UTC)"
    if audience == "invited":
        recipients = invitees
        title = f"{host} vous invite : {session.title}"
    elif audience == "organization":
        recipients = list(
            db.scalars(
                select(User).join(Membership, Membership.user_id == User.id).where(Membership.org_id == org_id, User.id != user.id)
            )
        )
        title = f"Nouvelle {label} : {session.title}" if payload.kind == "conference" else f"Nouveau {label} : {session.title}"
    else:
        recipients, title = [], ""
    follow = " Rejoignez-la depuis « Cours en ligne »." if payload.instant else " Inscrivez-vous pour recevoir un rappel."
    if payload.kind == "conference":
        recipients = [p for p in recipients if p.role in HOSTS]
    for person in recipients:
        notify(db, person, "live_session", title, f"Réunion en ligne {when}.{follow}", "/cours-en-ligne", dedup=f"live-new:{session.id}")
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


# ---------- Salle de visioconférence intégrée (signalisation WebRTC) ----------


class SignalIn(BaseModel):
    to: int
    type: Literal["offer", "answer", "ice", "bye"]
    data: dict | None = None


def _room_session(db: Session, session_id: int, user: User) -> LiveSession:
    session = _get(db, session_id, user)
    if session.meeting_url:
        raise HTTPException(status_code=409, detail="Cette séance a lieu sur un lien externe.")
    if session.status == "cancelled":
        raise HTTPException(status_code=409, detail="Cette séance est annulée.")
    now = datetime.now(timezone.utc)
    start = _aware(session.starts_at)
    end = start + timedelta(minutes=session.duration_min)
    # L’organisateur peut ouvrir la salle à tout moment ; les autres 15 min avant le début et jusqu’à la fin.
    if not _can_edit(session, user) and not (start - JOIN_EARLY <= now <= end + timedelta(minutes=30)):
        raise HTTPException(status_code=403, detail="La salle ouvre 15 minutes avant le début de la séance.")
    return session


@router.post("/{session_id}/room/join")
def room_join(session_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    session = _room_session(db, session_id, user)
    try:
        peers = ROOMS.join(session.id, user.id, user.display_name or user.email.split("@")[0])
    except RoomFull:
        raise HTTPException(status_code=409, detail=f"La salle est complète ({MAX_PARTICIPANTS} personnes au plus).")
    return {"me": user.id, "peers": peers, "ice_servers": ice_servers(), "title": session.title, "max": MAX_PARTICIPANTS}


@router.post("/{session_id}/room/signal", status_code=204)
def room_signal(
    session_id: int, payload: SignalIn, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")
):
    _get(db, session_id, user)
    if not ROOMS.signal(session_id, user.id, payload.to, {"type": payload.type, "data": payload.data}):
        raise HTTPException(status_code=410, detail="Cette personne a quitté la salle.")


@router.get("/{session_id}/room/poll")
def room_poll(session_id: int, user: User = Depends(get_current_user)):
    result = ROOMS.poll(session_id, user.id)
    if result is None:
        raise HTTPException(status_code=410, detail="Vous n’êtes plus dans la salle.")
    messages, peers = result
    return {"messages": messages, "peers": peers}


@router.post("/{session_id}/room/leave", status_code=204)
def room_leave(session_id: int, user: User = Depends(get_current_user)):
    ROOMS.leave(session_id, user.id)
