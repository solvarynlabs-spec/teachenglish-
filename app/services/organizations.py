"""Organizations (universities): membership, invitation links and institution glossaries."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_token, new_session_token
from app.models import Invitation, Membership, Organization, OrgTerm, User
from app.services.auth import as_aware

ROLES = ("admin", "member")


class OrgError(Exception):
    """Business rule violation, reported to the client with `status` and a French message."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def org_term_dict(term: OrgTerm) -> dict:
    return {
        "id": term.id,
        "domain": term.domain,
        "fr": term.fr,
        "en": term.en,
        "definition_fr": term.definition_fr,
        "example_en": term.example_en,
        "source": "org",
    }


def terms_for_user(db: Session, user: User | None) -> list[dict]:
    """The institution glossary of the user's organization (empty for guests and individuals)."""
    if user is None or user.membership is None:
        return []
    terms = db.scalars(select(OrgTerm).where(OrgTerm.org_id == user.membership.org_id).order_by(OrgTerm.fr)).all()
    return [org_term_dict(t) for t in terms]


def member_count(db: Session, org_id: int) -> int:
    return db.scalar(select(func.count()).select_from(Membership).where(Membership.org_id == org_id)) or 0


def admin_count(db: Session, org_id: int) -> int:
    return (
        db.scalar(
            select(func.count()).select_from(Membership).where(Membership.org_id == org_id, Membership.role == "admin")
        )
        or 0
    )


def create_organization(db: Session, user: User, name: str) -> Organization:
    if user.membership is not None:
        raise OrgError(409, "Vous faites déjà partie d'un établissement.")
    org = Organization(name=name)
    db.add(org)
    db.flush()
    db.add(Membership(user_id=user.id, org_id=org.id, role="admin"))
    db.flush()
    db.refresh(user)
    return org


def create_invitation(db: Session, org: Organization, creator: User, role: str, max_uses: int, days: int) -> tuple[Invitation, str]:
    token = new_session_token()
    invitation = Invitation(
        token_hash=hash_token(token),
        org_id=org.id,
        role=role,
        max_uses=max_uses,
        uses=0,
        created_by=creator.id,
        expires_at=datetime.now(timezone.utc) + timedelta(days=days),
    )
    db.add(invitation)
    db.flush()
    return invitation, token


def invitation_status(invitation: Invitation | None) -> str:
    if invitation is None:
        return "invalid"
    if invitation.revoked_at is not None:
        return "revoked"
    if as_aware(invitation.expires_at) < datetime.now(timezone.utc):
        return "expired"
    if invitation.uses >= invitation.max_uses:
        return "used_up"
    return "valid"


def find_invitation(db: Session, token: str) -> Invitation | None:
    return db.scalar(select(Invitation).where(Invitation.token_hash == hash_token(token)))


INVITATION_ERRORS = {
    "invalid": "Lien d'invitation invalide.",
    "revoked": "Cette invitation a été révoquée.",
    "expired": "Cette invitation a expiré.",
    "used_up": "Cette invitation a atteint son nombre maximal d'utilisations.",
}


def accept_invitation(db: Session, user: User, token: str) -> Organization:
    invitation = find_invitation(db, token)
    status = invitation_status(invitation)
    if status != "valid":
        raise OrgError(410 if status != "invalid" else 404, INVITATION_ERRORS[status])
    if user.membership is not None:
        if user.membership.org_id == invitation.org_id:
            return invitation.organization
        raise OrgError(409, "Vous faites déjà partie d'un autre établissement. Quittez-le avant de rejoindre celui-ci.")
    org = invitation.organization
    if member_count(db, org.id) >= org.seats:
        raise OrgError(403, "L'établissement a atteint son nombre de places. Contactez son administrateur.")
    db.add(Membership(user_id=user.id, org_id=org.id, role=invitation.role))
    invitation.uses += 1
    db.flush()
    db.refresh(user)
    return org


def remove_member(db: Session, org: Organization, member: Membership) -> None:
    if member.role == "admin" and admin_count(db, org.id) <= 1 and member_count(db, org.id) > 1:
        raise OrgError(409, "Nommez un autre administrateur avant de retirer le dernier.")
    db.delete(member)
    db.flush()
    if member_count(db, org.id) == 0:
        db.delete(org)  # last person left: the workspace and its glossary go with it
