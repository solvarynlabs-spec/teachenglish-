"""Platform administration (role "admin"): users, roles, suspensions, plans, seats, audit log, overview."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.data.profile_options import ACCOUNT_STATUSES, ROLES
from app.models import AuditLog, Membership, Message, Organization, User
from app.services.organizations import member_count
from app.services.plans import PLANS, day_window
from app.services.roles import audit, reactivate, set_role, suspend

router = APIRouter(prefix="/api/admin")

PAGE_SIZE = 50


def require_platform_admin(user: User = Depends(get_current_user)) -> User:
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Réservé aux administrateurs de la plateforme.")
    return user


class UserUpdate(BaseModel):
    plan: str | None = None
    is_admin: bool | None = None  # kept for older clients: True = role "admin", False = role "learner"
    role: str | None = None
    status: str | None = None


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
        "suspended_users": _count(db, select(func.count()).select_from(User).where(User.status == "suspended")),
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
            "role": u.role,
            "status": u.status,
            "requested_role": u.requested_role,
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
    role = payload.role
    if role is None and payload.is_admin is not None:
        role = "admin" if payload.is_admin else ("learner" if target.role == "admin" else target.role)
    if role is not None and role not in ROLES:
        raise HTTPException(status_code=400, detail=f"Rôle inconnu : '{role}'.")
    if payload.status is not None and payload.status not in ACCOUNT_STATUSES:
        raise HTTPException(status_code=400, detail=f"Statut inconnu : '{payload.status}'.")
    if target.id == admin.id and ((role is not None and role != "admin") or payload.status == "suspended"):
        raise HTTPException(status_code=409, detail="Vous ne pouvez pas retirer vos propres droits ni suspendre votre compte.")

    if payload.plan is not None and payload.plan != target.plan:
        audit(db, admin, "user.plan", "user", target.id, before=target.plan, after=payload.plan)
        target.plan = payload.plan
    if role is not None and role != target.role:
        audit(db, admin, "user.role", "user", target.id, before=target.role, after=role)
        set_role(target, role)
        target.requested_role = None
    if payload.status is not None and payload.status != target.status:
        audit(db, admin, "user.status", "user", target.id, before=target.status, after=payload.status)
        if payload.status == "suspended":
            suspend(db, target)
        else:
            reactivate(target)
    return {"id": target.id, "plan": target.plan, "is_admin": target.is_admin, "role": target.role, "status": target.status}


class RoleDecision(BaseModel):
    accept: bool


@router.post("/users/{user_id}/role-request")
def decide_role_request(
    user_id: int, payload: RoleDecision, admin: User = Depends(require_platform_admin), db: Session = Depends(get_db, scope="function")
):
    """Accepte ou refuse le rôle demandé à l'inscription (ex. administrateur)."""
    from app.services.notifications import notify

    target = db.get(User, user_id)
    if target is None or not target.requested_role:
        raise HTTPException(status_code=404, detail="Aucune demande de rôle pour ce compte.")
    requested = target.requested_role
    target.requested_role = None
    if payload.accept:
        audit(db, admin, "user.role", "user", target.id, before=target.role, after=requested, via="request")
        set_role(target, requested)
        notify(db, target, "announcement", "Votre demande de rôle est acceptée",
               "Vous êtes maintenant administrateur de la plateforme.", "/admin", dedup=f"role-ok:{target.id}:{requested}")
    else:
        audit(db, admin, "user.role_request_refused", "user", target.id, requested=requested)
        notify(db, target, "announcement", "Votre demande de rôle n’a pas été acceptée",
               "Contactez l’administration pour en savoir plus.", "", dedup=f"role-no:{target.id}:{requested}")
    return {"id": target.id, "role": target.role, "requested_role": target.requested_role}


@router.get("/audit")
def audit_log(page: int = 1, _: User = Depends(require_platform_admin), db: Session = Depends(get_db, scope="function")):
    """Sensitive administrative actions, most recent first."""
    entries = db.scalars(
        select(AuditLog).order_by(AuditLog.id.desc()).offset((max(page, 1) - 1) * PAGE_SIZE).limit(PAGE_SIZE)
    ).all()
    emails = {u.id: u.email for u in db.scalars(select(User).where(User.id.in_({e.actor_id for e in entries} | {e.target_id for e in entries if e.target_type == "user"})))}
    return [
        {
            "id": e.id,
            "action": e.action,
            "actor": emails.get(e.actor_id) if e.actor_id else None,
            "target_type": e.target_type,
            "target_id": e.target_id,
            "target": emails.get(e.target_id) if e.target_type == "user" else None,
            "details": e.details or {},
            "created_at": e.created_at,
        }
        for e in entries
    ]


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
    org_id: int, payload: OrgUpdate, admin: User = Depends(require_platform_admin), db: Session = Depends(get_db, scope="function")
):
    org = db.get(Organization, org_id)
    if org is None:
        raise HTTPException(status_code=404, detail="Établissement introuvable.")
    _check_plan(payload.plan)
    if payload.plan is not None and payload.plan != org.plan:
        audit(db, admin, "organization.plan", "organization", org.id, before=org.plan, after=payload.plan)
        org.plan = payload.plan
    if payload.seats is not None and payload.seats != org.seats:
        audit(db, admin, "organization.seats", "organization", org.id, before=org.seats, after=payload.seats)
        org.seats = payload.seats
    return {"id": org.id, "plan": org.plan, "seats": org.seats}
