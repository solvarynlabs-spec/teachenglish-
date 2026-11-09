"""Institutional coordination (SRS §3.5): programmes, aggregated report, report export, e-mail enrolment."""
import csv
import io
import re
from datetime import date, datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.db import get_db
from app.models import Membership, OrgProgram, User
from app.services import coordination as service
from app.services.email import send_email
from app.services.notifications import notify
from app.services.organizations import create_invitation
from app.services.roles import audit

router = APIRouter(prefix="/api/org")

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MAX_INVITES = 100


def _coordinator(user: User = Depends(get_current_user)) -> Membership:
    if user.membership is None:
        raise HTTPException(status_code=404, detail="Vous ne faites partie d'aucun établissement.")
    if not service.is_coordinator(user):
        raise HTTPException(status_code=403, detail="Réservé aux coordinateurs et administrateurs de l'établissement.")
    return user.membership


class ProgramIn(BaseModel):
    title: str = Field(..., max_length=160)
    description: str = Field(default="", max_length=600)
    course_ids: list[str] = Field(..., max_length=20)
    due_date: date | None = None


class InviteIn(BaseModel):
    emails: list[str] = Field(..., min_length=1, max_length=MAX_INVITES)
    message: str = Field(default="", max_length=500)


def _fail(exc: service.CoordinationError):
    raise HTTPException(status_code=exc.status, detail=exc.message) from exc


# ---------- Programmes ----------

@router.get("/programs")
def list_programs(user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    """Programmes of the learner's institution, with the learner's own progress."""
    if user.membership is None:
        return {"programs": [], "can_manage": False}
    done = service._completed(db, [user.id])[user.id]
    return {
        "programs": [service.program_out(p, service.program_progress(p, done)) for p in service.programs_for(db, user.membership.org_id)],
        "can_manage": service.is_coordinator(user),
    }


@router.post("/programs", status_code=201)
def create_program(payload: ProgramIn, membership: Membership = Depends(_coordinator), db: Session = Depends(get_db, scope="function")):
    user = membership.user
    try:
        program = service.save_program(db, membership.org_id, user, payload.title, payload.description, payload.course_ids, payload.due_date)
    except service.CoordinationError as exc:
        _fail(exc)
    for member in db.scalars(select(Membership).where(Membership.org_id == membership.org_id)):
        if member.user_id != user.id:
            notify(
                db,
                member.user,
                "announcement",
                f"Nouveau programme : {program.title}",
                "Votre établissement vous propose un programme de formation.",
                "/tableau-de-bord",
                dedup=f"program:{program.id}",
            )
    audit(db, user, "program.create", "program", program.id, title=program.title, org=membership.org_id)
    return service.program_out(program)


@router.put("/programs/{program_id}")
def update_program(program_id: int, payload: ProgramIn, membership: Membership = Depends(_coordinator), db: Session = Depends(get_db, scope="function")):
    program = db.get(OrgProgram, program_id)
    if program is None or program.org_id != membership.org_id:
        raise HTTPException(status_code=404, detail="Programme introuvable.")
    try:
        service.save_program(db, membership.org_id, membership.user, payload.title, payload.description, payload.course_ids, payload.due_date, program)
    except service.CoordinationError as exc:
        _fail(exc)
    return service.program_out(program)


@router.delete("/programs/{program_id}", status_code=204)
def archive_program(program_id: int, membership: Membership = Depends(_coordinator), db: Session = Depends(get_db, scope="function")):
    program = db.get(OrgProgram, program_id)
    if program is None or program.org_id != membership.org_id:
        raise HTTPException(status_code=404, detail="Programme introuvable.")
    program.archived = True
    audit(db, membership.user, "program.archive", "program", program.id, title=program.title, org=membership.org_id)


# ---------- Rapport agrégé et export ----------

@router.get("/report")
def org_report(membership: Membership = Depends(_coordinator), db: Session = Depends(get_db, scope="function")):
    return service.report(db, membership.org_id)


@router.get("/report.csv")
def org_report_csv(membership: Membership = Depends(_coordinator), db: Session = Depends(get_db, scope="function")):
    data = service.report(db, membership.org_id)
    buffer = io.StringIO()
    writer = csv.writer(buffer, delimiter=";")
    writer.writerow(["Indicateur", "Valeur"])
    writer.writerow(["Établissement", membership.organization.name])
    writer.writerow(["Généré le", data["generated_at"].strftime("%Y-%m-%d %H:%M UTC")])
    writer.writerows(service.report_rows(data))
    audit(db, membership.user, "export.org_report", "organization", membership.org_id)
    filename = f"teachinenglish-rapport-etablissement-{datetime.now(timezone.utc):%Y-%m-%d}.csv"
    return StreamingResponse(
        iter(["﻿" + buffer.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"},
    )


# ---------- Inscription par e-mail ----------

@router.post("/invite-emails")
def invite_by_email(
    payload: InviteIn, background: BackgroundTasks, membership: Membership = Depends(_coordinator), db: Session = Depends(get_db, scope="function")
):
    """Send a personal single-use invitation link to each address (SRS §3.5 "enrol eligible users")."""
    emails = list(dict.fromkeys(e.strip().lower() for e in payload.emails if e.strip()))
    invalid = [e for e in emails if not EMAIL.match(e)]
    if invalid:
        raise HTTPException(status_code=422, detail=f"Adresse e-mail invalide : {invalid[0]}")
    members = {
        u.email
        for u in db.scalars(select(User).join(Membership, Membership.user_id == User.id).where(Membership.org_id == membership.org_id))
    }
    org = membership.organization
    sent, already = [], []
    for email in emails:
        if email in members:
            already.append(email)
            continue
        _, token = create_invitation(db, org, membership.user, "member", 1, 14)
        link = f"{get_settings().public_url}/rejoindre/{token}"
        body = (
            f"Bonjour,\n\n{org.name} vous invite à rejoindre son espace sur TeachInEnglish, la plateforme d'anglais académique.\n\n"
            + (f"{payload.message.strip()}\n\n" if payload.message.strip() else "")
            + f"Pour accepter l'invitation (lien personnel, valable 14 jours) :\n{link}\n\n— TeachInEnglish"
        )
        background.add_task(send_email, email, f"Invitation — {org.name} sur TeachInEnglish", body)
        sent.append(email)
    audit(db, membership.user, "org.invite_emails", "organization", membership.org_id, sent=len(sent))
    return {"sent": sent, "already_members": already}
