"""Platform administration (users with is_admin): plans, seats, admins, overview."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import Membership, Message, Organization, User
from app.services.organizations import member_count
from app.services.plans import PLANS, day_window

router = APIRouter(prefix="/api/admin")

PAGE_SIZE = 50


def require_platform_admin(user: User = Depends(get_current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Réservé aux administrateurs de la plateforme.")
    return user


class UserUpdate(BaseModel):
    plan: str | None = None
    is_admin: bool | None = None


class OrgUpdate(BaseModel):
    plan: str | None = None
    seats: int | None = Field(default=None, ge=1, le=10000)


def _check_plan(plan: str | None) -> None:
    if plan is not None and plan not in PLANS:
        raise HTTPException(status_code=400, detail=f"Plan inconnu : '{plan}'.")


def _count(db: Session, stmt) -> int:
    return db.scalar(stmt) or 0


@router.get("/plans")
def plans(_: User = Depends(require_platform_admin)):
    return [{"id": key, **value} for key, value in PLANS.items()]


@router.get("/stats")
def stats(_: User = Depends(require_platform_admin), db: Session = Depends(get_db, scope="function")):
    start, _end = day_window()
    learner_messages = select(func.count()).select_from(Message).where(Message.role == "user")
    return {
        "users": _count(db, select(func.count()).select_from(User)),
        "verified_users": _count(db, select(func.count()).select_from(User).where(User.email_verified_at.is_not(None))),
        "organizations": _count(db, select(func.count()).select_from(Organization)),
        "messages_today": _count(db, learner_messages.where(Message.created_at >= start.replace(tzinfo=None))),
        "messages_total": _count(db, learner_messages),
    }


@router.get("/users")
def list_users(q: str = "", page: int = 1, _: User = Depends(require_platform_admin), db: Session = Depends(get_db, scope="function")):
    stmt = select(User).order_by(User.id.desc())
    if q.strip():
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(or_(func.lower(User.email).like(like), func.lower(User.display_name).like(like)))
    users = db.scalars(stmt.offset((max(page, 1) - 1) * PAGE_SIZE).limit(PAGE_SIZE)).all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "display_name": u.display_name,
            "plan": u.plan,
            "is_admin": u.is_admin,
            "email_verified": u.email_verified_at is not None,
            "organization": u.membership.organization.name if u.membership else None,
            "created_at": u.created_at,
        }
        for u in users
    ]


@router.patch("/users/{user_id}")
def update_user(
    user_id: int, payload: UserUpdate, admin: User = Depends(require_platform_admin), db: Session = Depends(get_db, scope="function")
):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")
    _check_plan(payload.plan)
    if payload.is_admin is False and target.id == admin.id:
        raise HTTPException(status_code=409, detail="Vous ne pouvez pas retirer vos propres droits d'administration.")
    if payload.plan is not None:
        target.plan = payload.plan
    if payload.is_admin is not None:
        target.is_admin = payload.is_admin
    return {"id": target.id, "plan": target.plan, "is_admin": target.is_admin}


@router.get("/organizations")
def list_organizations(_: User = Depends(require_platform_admin), db: Session = Depends(get_db, scope="function")):
    orgs = db.scalars(select(Organization).order_by(Organization.id.desc())).all()
    admins: dict[int, list[str]] = {}
    for membership in db.scalars(select(Membership).where(Membership.role == "admin")):
        admins.setdefault(membership.org_id, []).append(membership.user.email)
    return [
        {
            "id": o.id,
            "name": o.name,
            "plan": o.plan,
            "seats": o.seats,
            "members": member_count(db, o.id),
            "admins": admins.get(o.id, []),
            "created_at": o.created_at,
        }
        for o in orgs
    ]


@router.patch("/organizations/{org_id}")
def update_organization(
    org_id: int, payload: OrgUpdate, _: User = Depends(require_platform_admin), db: Session = Depends(get_db, scope="function")
):
    org = db.get(Organization, org_id)
    if org is None:
        raise HTTPException(status_code=404, detail="Établissement introuvable.")
    _check_plan(payload.plan)
    if payload.plan is not None:
        org.plan = payload.plan
    if payload.seats is not None:
        org.seats = payload.seats
    return {"id": org.id, "plan": org.plan, "seats": org.seats}
