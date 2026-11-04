"""Messaging between members of the same organization.

A user writes only to people of their own institution; leaving it ends the conversations
(history stays with each account until it is deleted).
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import DirectMessage, Membership, User

router = APIRouter(prefix="/api/messages")

THREAD_LIMIT = 200


class MessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=4000)

    @field_validator("body")
    @classmethod
    def _strip(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Le message est vide.")
        return value


def _org_id(user: User) -> int | None:
    return user.membership.org_id if user.membership else None


def _colleague(db: Session, user: User, other_id: int) -> User:
    """The other member, who must belong to the same organization."""
    org_id = _org_id(user)
    if org_id is None:
        raise HTTPException(status_code=403, detail="Rejoignez votre établissement pour échanger avec ses membres.")
    if other_id == user.id:
        raise HTTPException(status_code=422, detail="Vous ne pouvez pas vous écrire à vous-même.")
    other = db.get(User, other_id)
    if other is None or not other.membership or other.membership.org_id != org_id:
        raise HTTPException(status_code=404, detail="Ce membre ne fait pas partie de votre établissement.")
    return other


def _between(a: int, b: int):
    return or_(
        and_(DirectMessage.sender_id == a, DirectMessage.recipient_id == b),
        and_(DirectMessage.sender_id == b, DirectMessage.recipient_id == a),
    )


def _message_out(message: DirectMessage, me: int) -> dict:
    return {
        "id": message.id,
        "body": message.body,
        "created_at": message.created_at,
        "from_me": message.sender_id == me,
        "read": message.read_at is not None,
    }


@router.get("/contacts")
def contacts(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    """Members of my organization, with the last message exchanged and the unread count."""
    org_id = _org_id(user)
    if org_id is None:
        return {"organization": None, "contacts": []}
    members = db.execute(
        select(User, Membership.role)
        .join(Membership, Membership.user_id == User.id)
        .where(Membership.org_id == org_id, User.id != user.id)
    ).all()
    unread = dict(
        db.execute(
            select(DirectMessage.sender_id, func.count())
            .where(DirectMessage.recipient_id == user.id, DirectMessage.read_at.is_(None))
            .group_by(DirectMessage.sender_id)
        ).all()
    )
    out = []
    for member, role in members:
        last = db.scalars(select(DirectMessage).where(_between(user.id, member.id)).order_by(DirectMessage.id.desc()).limit(1)).first()
        out.append(
            {
                "user_id": member.id,
                "display_name": member.display_name or member.email.split("@")[0],
                "email": member.email,
                "role": role,
                "unread": unread.get(member.id, 0),
                "last_message": _message_out(last, user.id) if last else None,
            }
        )
    # Conversations récentes d'abord, puis ordre alphabétique.
    out.sort(key=lambda c: (c["last_message"] is None, -(c["last_message"]["id"] if c["last_message"] else 0), c["display_name"].lower()))
    return {"organization": user.membership.organization.name, "contacts": out}


@router.get("/unread")
def unread_count(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    count = db.scalar(
        select(func.count()).select_from(DirectMessage).where(DirectMessage.recipient_id == user.id, DirectMessage.read_at.is_(None))
    )
    return {"count": count or 0}


@router.get("/with/{user_id}")
def thread(user_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    """Conversation with a colleague (latest messages, oldest first); marks received messages as read."""
    other = _colleague(db, user, user_id)
    rows = db.scalars(
        select(DirectMessage).where(_between(user.id, other.id)).order_by(DirectMessage.id.desc()).limit(THREAD_LIMIT)
    ).all()
    db.execute(
        update(DirectMessage)
        .where(DirectMessage.sender_id == other.id, DirectMessage.recipient_id == user.id, DirectMessage.read_at.is_(None))
        .values(read_at=datetime.now(timezone.utc))
    )
    return {
        "contact": {"user_id": other.id, "display_name": other.display_name or other.email.split("@")[0], "email": other.email},
        "messages": [_message_out(m, user.id) for m in reversed(rows)],
    }


@router.post("/with/{user_id}", status_code=201)
def send(user_id: int, payload: MessageIn, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    other = _colleague(db, user, user_id)
    message = DirectMessage(sender_id=user.id, recipient_id=other.id, body=payload.body)
    db.add(message)
    db.flush()
    return _message_out(message, user.id)
