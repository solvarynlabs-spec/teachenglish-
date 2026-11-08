"""Educational content management (cahier des charges §3.3, §4.13).

The catalogue written in the code (app/data/courses*.py) is the base version. Instructors and administrators
edit courses in the database (table course_contents):
- `draft` is the working copy, never shown to learners;
- `published` is what learners see once an instructor or an administrator has validated and published it;
- an archived course is hidden from learners (progress is kept).
A course of the base catalogue can be reset to its original version; new courses can be created.

The live catalogue (COURSES, COURSES_BY_ID, CATEGORY_OF) is rebuilt in place, so every module that imported
those objects sees the change. A version number stored in platform_settings lets other processes notice an
edit and rebuild their own copy.
"""
from __future__ import annotations

import copy
import re
from datetime import datetime, timezone

from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.data import courses as catalogue
from app.models import CourseContent, PlatformSetting, User
from app.services.agents import AGENTS, DOMAINS

SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{1,62}$")
VERSION_KEY = "content_version"

BASE_COURSES = copy.deepcopy(catalogue.COURSES)
BASE_CATEGORY = dict(catalogue.CATEGORY_OF)
BASE_IDS = {c["id"] for c in BASE_COURSES}

_loaded_version: int | None = None


class ContentError(ValueError):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


# ---------- Schéma d'un cours ----------

class Choice(BaseModel):
    id: str = Field(..., min_length=1, max_length=4)
    text: str = Field(..., min_length=1, max_length=300)


class Exercise(BaseModel):
    id: str = Field(..., min_length=1, max_length=40)
    prompt: str = Field(..., min_length=1, max_length=400)
    choices: list[Choice] = Field(..., min_length=2, max_length=6)
    answer: str = Field(..., max_length=4)
    explanation: str = Field(..., min_length=1, max_length=600)

    @model_validator(mode="after")
    def answer_is_a_choice(self):
        ids = [c.id for c in self.choices]
        if len(ids) != len(set(ids)):
            raise ValueError("Deux choix ont le même identifiant.")
        if self.answer not in ids:
            raise ValueError("La bonne réponse doit être l’un des choix.")
        return self


class Vocabulary(BaseModel):
    en: str = Field(..., min_length=1, max_length=120)
    fr: str = Field(..., min_length=1, max_length=120)
    note: str = Field(default="", max_length=300)


class Phrase(BaseModel):
    en: str = Field(..., min_length=1, max_length=300)
    usage: str = Field(default="", max_length=200)


class Example(BaseModel):
    title: str = Field(default="", max_length=120)
    text: str = Field(..., min_length=1, max_length=3000)


class Practice(BaseModel):
    agent: str = Field(..., max_length=32)
    prompt: str = Field(..., min_length=1, max_length=600)

    @field_validator("agent")
    @classmethod
    def known_agent(cls, value: str) -> str:
        if value not in AGENTS:
            raise ValueError(f"Agent inconnu : {value}")
        return value


class Lesson(BaseModel):
    id: str = Field(..., max_length=64)
    title: str = Field(..., min_length=1, max_length=160)
    minutes: int = Field(..., ge=1, le=240)
    objectives: list[str] = Field(..., min_length=1, max_length=10)
    intro: str = Field(..., min_length=1, max_length=4000)
    vocabulary: list[Vocabulary] = Field(default_factory=list, max_length=30)
    phrases: list[Phrase] = Field(default_factory=list, max_length=30)
    example: Example
    pitfalls: list[str] = Field(default_factory=list, max_length=10)
    exercises: list[Exercise] = Field(..., min_length=1, max_length=20)
    practice: Practice

    @field_validator("id")
    @classmethod
    def slug(cls, value: str) -> str:
        if not SLUG.match(value):
            raise ValueError("Identifiant de leçon invalide (lettres minuscules, chiffres et tirets).")
        return value


class Course(BaseModel):
    id: str = Field(..., max_length=64)
    title: str = Field(..., min_length=1, max_length=160)
    title_fr: str = Field(..., min_length=1, max_length=160)
    group: str
    category: str
    domains: list[str] = Field(default_factory=list, max_length=20)
    level: str = Field(..., min_length=1, max_length=20)
    summary: str = Field(..., min_length=1, max_length=400)
    cover: int = Field(default=0, ge=0, le=20)
    lessons: list[Lesson] = Field(..., min_length=1, max_length=30)

    @field_validator("id")
    @classmethod
    def slug(cls, value: str) -> str:
        if not SLUG.match(value):
            raise ValueError("Identifiant de cours invalide (lettres minuscules, chiffres et tirets).")
        return value

    @model_validator(mode="after")
    def consistent(self):
        if self.group not in catalogue.GROUPS:
            raise ValueError(f"Groupe inconnu : {self.group}")
        if self.category not in catalogue.MODULES:
            raise ValueError(f"Module inconnu : {self.category}")
        unknown = [d for d in self.domains if d not in DOMAINS]
        if unknown:
            raise ValueError(f"Discipline inconnue : {', '.join(unknown)}")
        lesson_ids = [l.id for l in self.lessons]
        if len(lesson_ids) != len(set(lesson_ids)):
            raise ValueError("Deux leçons ont le même identifiant.")
        exercise_ids = [e.id for l in self.lessons for e in l.exercises]
        if len(exercise_ids) != len(set(exercise_ids)):
            raise ValueError("Deux exercices ont le même identifiant dans ce cours.")
        return self


def validate_course(data: dict) -> dict:
    return Course.model_validate(data).model_dump()


# ---------- Catalogue vivant ----------

def _version(db: Session) -> int:
    row = db.get(PlatformSetting, VERSION_KEY)
    return int(row.value) if row and isinstance(row.value, int) else 0


def _bump_version(db: Session) -> None:
    row = db.get(PlatformSetting, VERSION_KEY)
    if row is None:
        db.add(PlatformSetting(key=VERSION_KEY, value=1))
    else:
        row.value = int(row.value or 0) + 1


def _base_with_category(course: dict) -> dict:
    data = copy.deepcopy(course)
    data.setdefault("category", BASE_CATEGORY[course["id"]])
    return data


def reload_catalog(db: Session) -> None:
    """Rebuild COURSES / COURSES_BY_ID / CATEGORY_OF in place from the base catalogue and published edits."""
    global _loaded_version
    rows = {r.id: r for r in db.scalars(select(CourseContent)).all()}
    live: list[dict] = []
    for base in BASE_COURSES:
        row = rows.get(base["id"])
        if row is not None and row.archived:
            continue
        live.append(copy.deepcopy(row.published) if row is not None and row.published else _base_with_category(base))
    for row in sorted(rows.values(), key=lambda r: r.created_at or datetime.min.replace(tzinfo=timezone.utc)):
        if row.id not in BASE_IDS and row.published and not row.archived:
            live.append(copy.deepcopy(row.published))

    catalogue.COURSES[:] = live
    catalogue.COURSES_BY_ID.clear()
    catalogue.COURSES_BY_ID.update({c["id"]: c for c in live})
    catalogue.CATEGORY_OF.clear()
    catalogue.CATEGORY_OF.update({c["id"]: c.get("category") or BASE_CATEGORY.get(c["id"], "A") for c in live})
    _loaded_version = _version(db)


def ensure_fresh(db: Session) -> bool:
    """Rebuild the live catalogue when another process (or a test) changed the content. True when rebuilt."""
    if _loaded_version is None or _version(db) != _loaded_version:
        reload_catalog(db)
        return True
    return False


def bump_version(db: Session) -> None:
    """Tell every process to rebuild its catalogue and disciplines (e.g. after a discipline change)."""
    _bump_version(db)


def reset_to_code() -> None:
    """Restore the in-memory catalogue to the base version (tests)."""
    global _loaded_version
    catalogue.COURSES[:] = [_base_with_category(c) for c in BASE_COURSES]
    catalogue.COURSES_BY_ID.clear()
    catalogue.COURSES_BY_ID.update({c["id"]: c for c in catalogue.COURSES})
    catalogue.CATEGORY_OF.clear()
    catalogue.CATEGORY_OF.update(BASE_CATEGORY)
    _loaded_version = None


def reset_cache() -> None:
    global _loaded_version
    _loaded_version = None


# ---------- Édition ----------

def _row(db: Session, course_id: str) -> CourseContent | None:
    return db.get(CourseContent, course_id)


def _base(course_id: str) -> dict | None:
    return next((_base_with_category(c) for c in BASE_COURSES if c["id"] == course_id), None)


def summary(db: Session) -> list[dict]:
    rows = {r.id: r for r in db.scalars(select(CourseContent)).all()}
    items = []
    ids = [c["id"] for c in BASE_COURSES] + sorted(i for i in rows if i not in BASE_IDS)
    for course_id in ids:
        row = rows.get(course_id)
        current = (row.draft or row.published) if row else None
        data = current or _base(course_id)
        if data is None:
            continue
        status = "published" if (row is not None and row.published) or course_id in BASE_IDS else "draft"
        items.append(
            {
                "id": course_id,
                "title": data["title"],
                "category": data.get("category"),
                "lessons": len(data["lessons"]),
                "origin": "base" if course_id in BASE_IDS else "custom",
                "status": "archived" if row is not None and row.archived else status,
                "has_draft": bool(row and row.draft),
                "edited": row is not None,
                "updated_at": row.updated_at if row else None,
                "validated_at": row.validated_at if row else None,
            }
        )
    return items


def detail(db: Session, course_id: str) -> dict:
    row = _row(db, course_id)
    base = _base(course_id)
    if row is None and base is None:
        raise ContentError("Cours introuvable.", 404)
    return {
        "id": course_id,
        "origin": "base" if base else "custom",
        "archived": bool(row and row.archived),
        "has_draft": bool(row and row.draft),
        # A base course is live in its original version until an edit is published.
        "published": bool(row and row.published) or base is not None,
        "data": copy.deepcopy((row.draft or row.published) if row and (row.draft or row.published) else base),
        "validated_at": row.validated_at if row else None,
        "updated_at": row.updated_at if row else None,
    }


def save_draft(db: Session, course_id: str, data: dict, user: User, create: bool = False) -> CourseContent:
    if data.get("id") != course_id:
        raise ContentError("L’identifiant du cours ne correspond pas.")
    clean = validate_course(data)
    row = _row(db, course_id)
    if create and (row is not None or course_id in BASE_IDS):
        raise ContentError("Un cours existe déjà avec cet identifiant.", 409)
    if not create and row is None and course_id not in BASE_IDS:
        raise ContentError("Cours introuvable.", 404)
    now = datetime.now(timezone.utc)
    if row is None:
        row = CourseContent(id=course_id, created_at=now)
        db.add(row)
    row.draft = clean
    row.updated_at = now
    row.updated_by = user.id
    db.flush()
    return row


def publish(db: Session, course_id: str, user: User) -> CourseContent:
    """Validate and publish the working copy (SRS §3.3: content validated before learners see it)."""
    row = _row(db, course_id)
    if row is None or not row.draft:
        raise ContentError("Aucun brouillon à publier.", 409)
    now = datetime.now(timezone.utc)
    row.published = validate_course(row.draft)
    row.draft = None
    row.validated_by = user.id
    row.validated_at = now
    row.updated_at = now
    row.updated_by = user.id
    _bump_version(db)
    db.flush()
    reload_catalog(db)
    return row


def discard_draft(db: Session, course_id: str) -> None:
    row = _row(db, course_id)
    if row is None or not row.draft:
        raise ContentError("Aucun brouillon à abandonner.", 409)
    row.draft = None
    if not row.published and not row.archived:
        db.delete(row)
    db.flush()


def set_archived(db: Session, course_id: str, archived: bool, user: User) -> None:
    row = _row(db, course_id)
    if row is None:
        if course_id not in BASE_IDS:
            raise ContentError("Cours introuvable.", 404)
        row = CourseContent(id=course_id, created_at=datetime.now(timezone.utc))
        db.add(row)
    row.archived = archived
    row.updated_at = datetime.now(timezone.utc)
    row.updated_by = user.id
    _bump_version(db)
    db.flush()
    reload_catalog(db)


def reset_to_base(db: Session, course_id: str) -> None:
    if course_id not in BASE_IDS:
        raise ContentError("Seuls les cours d’origine peuvent être réinitialisés.", 409)
    row = _row(db, course_id)
    if row is not None:
        db.delete(row)
        _bump_version(db)
        db.flush()
        reload_catalog(db)
