from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_optional_user
from app.core.config import get_settings
from app.db import get_db
from app.models import DiagnosticResult, Invitation, Membership, Message, Organization, OrgTerm, User
from app.services.agents import DOMAINS
from app.services.organizations import (
    OrgError,
    accept_invitation,
    admin_count,
    create_invitation,
    create_organization,
    find_invitation,
    invitation_status,
    member_count,
    org_term_dict,
    remove_member,
)
from app.services.plans import PLANS

router = APIRouter(prefix="/api")


# ---------- Schémas ----------

class OrgCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)

    @field_validator("name")
    @classmethod
    def _strip(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Nom trop court.")
        return value


class RoleUpdate(BaseModel):
    role: Literal["admin", "member"]


class InvitationCreate(BaseModel):
    role: Literal["admin", "member"] = "member"
    max_uses: int = Field(default=50, ge=1, le=500)
    days: int = Field(default=14, ge=1, le=90)


class TermIn(BaseModel):
    domain: str = Field(..., max_length=32)
    fr: str = Field(..., min_length=1, max_length=120)
    en: str = Field(..., min_length=1, max_length=120)
    definition_fr: str = Field(..., min_length=1, max_length=400)
    example_en: str = Field(default="", max_length=400)

    @field_validator("fr", "en", "definition_fr", "example_en")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()


# ---------- Utilitaires ----------

def _raise(error: OrgError):
    raise HTTPException(status_code=error.status, detail=error.message) from error


def _membership(user: User) -> Membership:
    if user.membership is None:
        raise HTTPException(status_code=404, detail="Vous ne faites partie d'aucun établissement.")
    return user.membership


def _admin_membership(user: User = Depends(get_current_user)) -> Membership:
    membership = _membership(user)
    if membership.role != "admin":
        raise HTTPException(status_code=403, detail="Réservé aux administrateurs de l'établissement.")
    return membership


def _org_out(db: Session, org: Organization, role: str) -> dict:
    plan = PLANS.get(org.plan, PLANS["free"])
    return {
        "id": org.id,
        "name": org.name,
        "plan": org.plan,
        "plan_label": plan["label"],
        "seats": org.seats,
        "members": member_count(db, org.id),
        "role": role,
        "created_at": org.created_at,
    }


def _invitation_out(invitation: Invitation, token: str | None = None) -> dict:
    data = {
        "id": invitation.id,
        "role": invitation.role,
        "uses": invitation.uses,
        "max_uses": invitation.max_uses,
        "expires_at": invitation.expires_at,
        "status": invitation_status(invitation),
    }
    if token:
        # The token is shown once, at creation: only its hash is stored.
        data["link"] = f"{get_settings().public_url}/rejoindre/{token}"
    return data


# ---------- Mon établissement ----------

@router.get("/org")
def my_org(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    if user.membership is None:
        return None
    return _org_out(db, user.membership.organization, user.membership.role)


@router.post("/org", status_code=201)
def create_org(payload: OrgCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    try:
        org = create_organization(db, user, payload.name)
    except OrgError as error:
        _raise(error)
    return _org_out(db, org, "admin")


@router.patch("/org")
def rename_org(payload: OrgCreate, membership: Membership = Depends(_admin_membership), db: Session = Depends(get_db, scope="function")):
    membership.organization.name = payload.name
    return _org_out(db, membership.organization, membership.role)


@router.post("/org/leave", status_code=204)
def leave_org(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    membership = _membership(user)
    try:
        remove_member(db, membership.organization, membership)
    except OrgError as error:
        _raise(error)


# ---------- Membres ----------

@router.get("/org/members")
def list_members(membership: Membership = Depends(_admin_membership), db: Session = Depends(get_db, scope="function")):
    org_id = membership.org_id
    rows = db.execute(
        select(User, Membership.role, Membership.created_at)
        .join(Membership, Membership.user_id == User.id)
        .where(Membership.org_id == org_id)
        .order_by(Membership.created_at)
    ).all()
    user_ids = [u.id for u, _, _ in rows]
    messages = dict(
        db.execute(
            select(Message.user_id, func.count())
            .where(Message.user_id.in_(user_ids), Message.role == "user")
            .group_by(Message.user_id)
        ).all()
    )
    last_activity = dict(
        db.execute(
            select(Message.user_id, func.max(Message.created_at)).where(Message.user_id.in_(user_ids)).group_by(Message.user_id)
        ).all()
    )
    latest_diag: dict[int, DiagnosticResult] = {}
    for result in db.scalars(
        select(DiagnosticResult).where(DiagnosticResult.user_id.in_(user_ids)).order_by(DiagnosticResult.id)
    ):
        latest_diag[result.user_id] = result
    return [
        {
            "user_id": u.id,
            "email": u.email,
            "display_name": u.display_name,
            "role": role,
            "joined_at": joined,
            "messages": messages.get(u.id, 0),
            "last_activity": last_activity.get(u.id),
            "cefr": latest_diag[u.id].cefr if u.id in latest_diag else None,
            "score": latest_diag[u.id].score if u.id in latest_diag else None,
        }
        for u, role, joined in rows
    ]


def _target(db: Session, org_id: int, user_id: int) -> Membership:
    target = db.get(Membership, user_id)
    if target is None or target.org_id != org_id:
        raise HTTPException(status_code=404, detail="Membre introuvable.")
    return target


@router.patch("/org/members/{user_id}")
def change_role(
    user_id: int, payload: RoleUpdate, membership: Membership = Depends(_admin_membership), db: Session = Depends(get_db, scope="function")
):
    target = _target(db, membership.org_id, user_id)
    if target.role == "admin" and payload.role == "member" and admin_count(db, membership.org_id) <= 1:
        raise HTTPException(status_code=409, detail="L'établissement doit garder au moins un administrateur.")
    target.role = payload.role
    return {"user_id": user_id, "role": target.role}


@router.delete("/org/members/{user_id}", status_code=204)
def remove(user_id: int, membership: Membership = Depends(_admin_membership), db: Session = Depends(get_db, scope="function")):
    target = _target(db, membership.org_id, user_id)
    try:
        remove_member(db, membership.organization, target)
    except OrgError as error:
        _raise(error)


# ---------- Invitations ----------

@router.get("/org/invitations")
def list_invitations(membership: Membership = Depends(_admin_membership), db: Session = Depends(get_db, scope="function")):
    invitations = db.scalars(
        select(Invitation).where(Invitation.org_id == membership.org_id).order_by(Invitation.id.desc())
    ).all()
    return [_invitation_out(i) for i in invitations]


@router.post("/org/invitations", status_code=201)
def new_invitation(
    payload: InvitationCreate,
    membership: Membership = Depends(_admin_membership),
    db: Session = Depends(get_db, scope="function"),
):
    invitation, token = create_invitation(
        db, membership.organization, membership.user, payload.role, payload.max_uses, payload.days
    )
    return _invitation_out(invitation, token)


@router.delete("/org/invitations/{invitation_id}", status_code=204)
def revoke_invitation(invitation_id: int, membership: Membership = Depends(_admin_membership), db: Session = Depends(get_db, scope="function")):
    invitation = db.get(Invitation, invitation_id)
    if invitation is None or invitation.org_id != membership.org_id:
        raise HTTPException(status_code=404, detail="Invitation introuvable.")
    invitation.revoked_at = invitation.revoked_at or datetime.now(timezone.utc)


@router.get("/invitations/{invite_token}")
def invitation_info(invite_token: str, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db, scope="function")):
    """Public preview for the join page (no member data)."""
    invitation = find_invitation(db, invite_token)
    status = invitation_status(invitation)
    if invitation is None:
        return {"status": status}
    return {
        "status": status,
        "organization": invitation.organization.name,
        "role": invitation.role,
        "already_member": bool(user and user.membership and user.membership.org_id == invitation.org_id),
    }


@router.post("/invitations/{invite_token}/accept")
def accept(invite_token: str, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    try:
        org = accept_invitation(db, user, invite_token)
    except OrgError as error:
        _raise(error)
    return _org_out(db, org, user.membership.role)


# ---------- Glossaire de l'établissement ----------

def _check_domain(domain: str) -> str:
    key = domain.strip().lower()
    if key not in DOMAINS:
        raise HTTPException(status_code=400, detail="Discipline inconnue.")
    return key


@router.get("/org/terms")
def list_org_terms(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    membership = _membership(user)
    terms = db.scalars(select(OrgTerm).where(OrgTerm.org_id == membership.org_id).order_by(OrgTerm.domain, OrgTerm.fr))
    return [org_term_dict(t) for t in terms]


@router.post("/org/terms", status_code=201)
def add_org_term(payload: TermIn, membership: Membership = Depends(_admin_membership), db: Session = Depends(get_db, scope="function")):
    term = OrgTerm(org_id=membership.org_id, **{**payload.model_dump(), "domain": _check_domain(payload.domain)})
    db.add(term)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Ce terme existe déjà dans cette discipline.")
    return org_term_dict(term)


def _org_term(db: Session, org_id: int, term_id: int) -> OrgTerm:
    term = db.get(OrgTerm, term_id)
    if term is None or term.org_id != org_id:
        raise HTTPException(status_code=404, detail="Terme introuvable.")
    return term


@router.put("/org/terms/{term_id}")
def update_org_term(
    term_id: int, payload: TermIn, membership: Membership = Depends(_admin_membership), db: Session = Depends(get_db, scope="function")
):
    term = _org_term(db, membership.org_id, term_id)
    for field, value in {**payload.model_dump(), "domain": _check_domain(payload.domain)}.items():
        setattr(term, field, value)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Ce terme existe déjà dans cette discipline.")
    return org_term_dict(term)


@router.delete("/org/terms/{term_id}", status_code=204)
def delete_org_term(term_id: int, membership: Membership = Depends(_admin_membership), db: Session = Depends(get_db, scope="function")):
    db.delete(_org_term(db, membership.org_id, term_id))
