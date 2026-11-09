"""Course, module and lesson management for instructors and administrators (SRS §3.3, §4.13)."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ValidationError
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.data.courses import GROUPS, MODULES
from app.db import get_db
from app.models import CourseContent, User
from app.services import content
from app.services.agents import AGENTS
from app.services.disciplines import all_domains
from app.services.notifications import broadcast
from app.services.roles import audit

router = APIRouter(prefix="/api/admin/content")

editor = require_roles("admin", "instructor")


class CourseIn(BaseModel):
    data: dict


class ArchiveIn(BaseModel):
    archived: bool


def _fail(exc: Exception):
    if isinstance(exc, content.ContentError):
        raise HTTPException(status_code=exc.status, detail=exc.message) from exc
    if isinstance(exc, ValidationError):
        first = exc.errors()[0]
        where = " › ".join(str(part) for part in first.get("loc", ()))
        message = str(first.get("msg", "Données invalides.")).removeprefix("Value error, ")
        raise HTTPException(status_code=422, detail=f"{message} ({where})" if where else message) from exc
    raise exc


@router.get("/meta")
def meta(_: User = Depends(editor), db: Session = Depends(get_db, scope="function")):
    return {
        "groups": [{"id": k, "label": v} for k, v in GROUPS.items()],
        "modules": [{"id": k, "label": v} for k, v in MODULES.items()],
        "domains": [{"id": k, "label": v} for k, v in all_domains(db).items()],
        "agents": [{"id": k, "name": v["name"]} for k, v in AGENTS.items()],
    }


@router.get("/courses")
def list_courses(_: User = Depends(editor), db: Session = Depends(get_db, scope="function")):
    return content.summary(db)


@router.get("/courses/{course_id}")
def get_course(course_id: str, _: User = Depends(editor), db: Session = Depends(get_db, scope="function")):
    try:
        return content.detail(db, course_id)
    except Exception as exc:  # noqa: BLE001 - mapped to HTTP errors
        _fail(exc)


@router.post("/courses", status_code=201)
def create_course(payload: CourseIn, user: User = Depends(editor), db: Session = Depends(get_db, scope="function")):
    try:
        content.save_draft(db, str(payload.data.get("id", "")), payload.data, user, create=True)
    except Exception as exc:  # noqa: BLE001
        _fail(exc)
    audit(db, user, "content.create", "course", None, course=payload.data.get("id"))
    return content.detail(db, payload.data["id"])


@router.put("/courses/{course_id}")
def save_course(course_id: str, payload: CourseIn, user: User = Depends(editor), db: Session = Depends(get_db, scope="function")):
    try:
        content.save_draft(db, course_id, payload.data, user)
    except Exception as exc:  # noqa: BLE001
        _fail(exc)
    return content.detail(db, course_id)


@router.post("/courses/{course_id}/publish")
def publish_course(course_id: str, user: User = Depends(editor), db: Session = Depends(get_db, scope="function")):
    before = content.detail(db, course_id) if db.get(CourseContent, course_id) else None
    first_publication = before is not None and before["origin"] == "custom" and not (db.get(CourseContent, course_id).published)
    try:
        content.publish(db, course_id, user)
    except Exception as exc:  # noqa: BLE001
        _fail(exc)
    audit(db, user, "content.publish", "course", None, course=course_id)
    if first_publication:
        title = content.detail(db, course_id)["data"]["title"]
        broadcast(db, "new_course", f"Nouveau cours : {title}", "Un nouveau cours vient d’être publié.", f"/cours/{course_id}", dedup=f"course:{course_id}")
    return content.detail(db, course_id)


@router.delete("/courses/{course_id}/draft")
def discard_draft(course_id: str, _: User = Depends(editor), db: Session = Depends(get_db, scope="function")):
    try:
        content.discard_draft(db, course_id)
    except Exception as exc:  # noqa: BLE001
        _fail(exc)
    return {"status": "discarded"}


@router.post("/courses/{course_id}/archive")
def archive_course(course_id: str, payload: ArchiveIn, user: User = Depends(editor), db: Session = Depends(get_db, scope="function")):
    try:
        content.set_archived(db, course_id, payload.archived, user)
    except Exception as exc:  # noqa: BLE001
        _fail(exc)
    audit(db, user, "content.archive" if payload.archived else "content.unarchive", "course", None, course=course_id)
    return content.detail(db, course_id)


@router.post("/courses/{course_id}/reset")
def reset_course(course_id: str, user: User = Depends(editor), db: Session = Depends(get_db, scope="function")):
    try:
        content.reset_to_base(db, course_id)
    except Exception as exc:  # noqa: BLE001
        _fail(exc)
    audit(db, user, "content.reset", "course", None, course=course_id)
    return content.detail(db, course_id)
