"""Notifications and reminders (SRS §4.12)."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.db import get_db
from app.models import Profile, User
from app.services import notifications as service
from app.services.roles import audit

router = APIRouter(prefix="/api")


class AnnouncementIn(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    body: str = Field(default="", max_length=500)
    link: str = Field(default="", max_length=200)
    role: str | None = Field(default=None, max_length=16)


@router.get("/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    service.generate_reminders(db, user)
    return service.listing(db, user)


@router.post("/notifications/{notification_id}/read")
def read_one(notification_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    service.mark_read(db, user, notification_id)
    return service.listing(db, user)


@router.post("/notifications/read-all")
def read_all(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    service.mark_read(db, user)
    return service.listing(db, user)


@router.get("/me/notification-preferences")
def get_preferences(user: User = Depends(get_current_user)):
    return {
        "preferences": service.preferences(user),
        "kinds": [{"id": k, "label": service.KINDS[k], "optional": k in service.OPTIONAL} for k in service.KINDS],
    }


@router.put("/me/notification-preferences")
def set_preferences(payload: dict[str, bool], user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    unknown = [k for k in payload if k not in service.OPTIONAL]
    if unknown:
        raise HTTPException(status_code=400, detail=f"Type de notification inconnu : {unknown[0]}.")
    if user.profile is None:
        user.profile = Profile(user_id=user.id)
    user.profile.notification_prefs = {**service.preferences(user), **{k: bool(v) for k, v in payload.items()}}
    db.flush()
    return get_preferences(user)


@router.post("/admin/announcements", status_code=201)
def announce(payload: AnnouncementIn, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db, scope="function")):
    """Administrative announcement to every active account (or to one role)."""
    if payload.link and not payload.link.startswith("/"):
        raise HTTPException(status_code=400, detail="Le lien doit être une page de la plateforme (commençant par /).")
    sent = service.broadcast(db, "announcement", payload.title.strip(), payload.body.strip(), payload.link.strip(), role=payload.role)
    audit(db, admin, "announcement.send", "notification", None, title=payload.title.strip(), recipients=sent)
    return {"sent": sent}
