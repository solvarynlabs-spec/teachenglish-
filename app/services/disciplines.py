"""Disciplines: the built-in ones plus those added by administrators (SRS §4.6 "configurable by administrators").

The shared DOMAINS dict (app.services.agents) is updated in place so that every module validating or labelling
a discipline sees the custom ones.
"""
from __future__ import annotations

import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Discipline
from app.services import agents

BUILTIN = dict(agents.DOMAINS)
SLUG = re.compile(r"^[a-z][a-z0-9-]{1,31}$")


class DisciplineError(ValueError):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


def refresh(db: Session) -> None:
    custom = {d.id: d.label for d in db.scalars(select(Discipline).where(Discipline.active.is_(True)))}
    agents.DOMAINS.clear()
    agents.DOMAINS.update(BUILTIN)
    agents.DOMAINS.update({k: v for k, v in custom.items() if k not in BUILTIN})


def reset() -> None:
    agents.DOMAINS.clear()
    agents.DOMAINS.update(BUILTIN)


def all_domains(db: Session) -> dict[str, str]:
    refresh(db)
    return dict(agents.DOMAINS)


def listing(db: Session) -> list[dict]:
    rows = db.scalars(select(Discipline).order_by(Discipline.created_at)).all()
    items = [{"id": k, "label": v, "description": "", "builtin": True, "active": True} for k, v in BUILTIN.items()]
    items += [{"id": d.id, "label": d.label, "description": d.description, "builtin": False, "active": d.active} for d in rows]
    return items


def create(db: Session, discipline_id: str, label: str, description: str = "") -> Discipline:
    discipline_id = discipline_id.strip().lower()
    if not SLUG.match(discipline_id):
        raise DisciplineError("Identifiant invalide : lettres minuscules, chiffres et tirets (2 à 32 caractères).")
    if discipline_id in BUILTIN or db.get(Discipline, discipline_id) is not None:
        raise DisciplineError("Cette discipline existe déjà.", 409)
    if not label.strip():
        raise DisciplineError("Le nom de la discipline est obligatoire.")
    row = Discipline(id=discipline_id, label=label.strip()[:80], description=description.strip()[:300])
    db.add(row)
    db.flush()
    return row


def update(db: Session, discipline_id: str, label: str | None, description: str | None, active: bool | None) -> Discipline:
    if discipline_id in BUILTIN:
        raise DisciplineError("Les disciplines intégrées ne peuvent pas être modifiées.", 409)
    row = db.get(Discipline, discipline_id)
    if row is None:
        raise DisciplineError("Discipline introuvable.", 404)
    if label is not None:
        if not label.strip():
            raise DisciplineError("Le nom de la discipline est obligatoire.")
        row.label = label.strip()[:80]
    if description is not None:
        row.description = description.strip()[:300]
    if active is not None:
        row.active = active
    db.flush()
    return row
