"""Institutional coordination (cahier des charges §3.5).

Coordinators — the institution's administrators and the accounts with the platform role "coordinator" who
belong to it — manage learning programmes, enrol users and see AGGREGATED participation and progress figures.
They never see private conversations, written texts, voice transcripts or individual answers.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.data.courses import COURSES_BY_ID
from app.models import AIInteraction, DiagnosticResult, LessonAttempt, LessonProgress, Membership, Message, OrgProgram, User

ACTIVE_DAYS = 30
LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]
# En dessous de ce nombre de membres, la répartition des niveaux n'est pas affichée (elle identifierait des personnes).
MIN_GROUP = 5


class CoordinationError(ValueError):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


def is_coordinator(user: User) -> bool:
    membership = user.membership
    return membership is not None and (membership.role == "admin" or user.role == "coordinator")


def _members(db: Session, org_id: int) -> list[int]:
    return list(db.scalars(select(Membership.user_id).where(Membership.org_id == org_id)))


def _completed(db: Session, user_ids: list[int]) -> dict[int, set[tuple[str, str]]]:
    done: dict[int, set[tuple[str, str]]] = {uid: set() for uid in user_ids}
    if not user_ids:
        return done
    for uid, course_id, lesson_id in db.execute(
        select(LessonProgress.user_id, LessonProgress.course_id, LessonProgress.lesson_id).where(
            LessonProgress.user_id.in_(user_ids), LessonProgress.completed_at.is_not(None)
        )
    ):
        done[uid].add((course_id, lesson_id))
    return done


def _started(db: Session, user_ids: list[int]) -> dict[int, set[str]]:
    started: dict[int, set[str]] = {uid: set() for uid in user_ids}
    if not user_ids:
        return started
    for uid, course_id in db.execute(
        select(LessonProgress.user_id, LessonProgress.course_id).where(LessonProgress.user_id.in_(user_ids))
    ):
        started[uid].add(course_id)
    return started


def _course_lessons(course_ids: list[str]) -> set[tuple[str, str]]:
    return {(cid, l["id"]) for cid in course_ids if cid in COURSES_BY_ID for l in COURSES_BY_ID[cid]["lessons"]}


def program_progress(program: OrgProgram, done: set[tuple[str, str]]) -> dict:
    lessons = _course_lessons(program.course_ids or [])
    completed = len(lessons & done)
    return {"completed": completed, "total": len(lessons), "done": bool(lessons) and completed == len(lessons)}


# ---------- Programmes ----------

def _clean_courses(course_ids: list[str]) -> list[str]:
    ids = list(dict.fromkeys(course_ids))
    unknown = [c for c in ids if c not in COURSES_BY_ID]
    if unknown:
        raise CoordinationError(f"Cours inconnu : {unknown[0]}.")
    if not ids:
        raise CoordinationError("Choisissez au moins un cours.")
    return ids


def save_program(
    db: Session, org_id: int, user: User, title: str, description: str, course_ids: list[str], due_date: date | None,
    program: OrgProgram | None = None,
) -> OrgProgram:
    title = title.strip()
    if len(title) < 3:
        raise CoordinationError("Le titre du programme doit compter au moins 3 caractères.")
    courses = _clean_courses(course_ids)
    if program is None:
        program = OrgProgram(org_id=org_id, created_by=user.id)
        db.add(program)
    program.title = title[:160]
    program.description = description.strip()[:600]
    program.course_ids = courses
    program.due_date = due_date
    db.flush()
    return program


def programs_for(db: Session, org_id: int, include_archived: bool = False) -> list[OrgProgram]:
    stmt = select(OrgProgram).where(OrgProgram.org_id == org_id).order_by(OrgProgram.id.desc())
    if not include_archived:
        stmt = stmt.where(OrgProgram.archived.is_(False))
    return list(db.scalars(stmt))


def program_out(program: OrgProgram, progress: dict | None = None) -> dict:
    data = {
        "id": program.id,
        "title": program.title,
        "description": program.description,
        "courses": [
            {"id": cid, "title": COURSES_BY_ID[cid]["title"], "lessons": len(COURSES_BY_ID[cid]["lessons"])}
            for cid in program.course_ids or []
            if cid in COURSES_BY_ID
        ],
        "due_date": program.due_date.isoformat() if program.due_date else None,
        "archived": program.archived,
        "created_at": program.created_at,
    }
    if progress is not None:
        data["progress"] = progress
    return data


# ---------- Rapport agrégé ----------

def report(db: Session, org_id: int, now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    members = _members(db, org_id)
    total = len(members)
    since = now - timedelta(days=ACTIVE_DAYS)
    since_naive = since.replace(tzinfo=None)

    active: set[int] = set()
    if members:
        active |= set(db.scalars(select(LessonAttempt.user_id).where(LessonAttempt.user_id.in_(members), LessonAttempt.created_at >= since)))
        active |= set(db.scalars(select(Message.user_id).where(Message.user_id.in_(members), Message.role == "user", Message.created_at >= since_naive)))
        active |= set(db.scalars(select(AIInteraction.user_id).where(AIInteraction.user_id.in_(members), AIInteraction.created_at >= since)))
        active |= set(db.scalars(select(DiagnosticResult.user_id).where(DiagnosticResult.user_id.in_(members), DiagnosticResult.created_at >= since)))

    latest: dict[int, str] = {}
    if members:
        for d in db.scalars(select(DiagnosticResult).where(DiagnosticResult.user_id.in_(members)).order_by(DiagnosticResult.id)):
            latest[d.user_id] = d.cefr
    distribution = {level: sum(1 for c in latest.values() if c == level) for level in LEVELS} if total >= MIN_GROUP else None

    done = _completed(db, members)
    started = _started(db, members)
    lessons_completed = sum(len(v) for v in done.values())

    courses = []
    for cid, course in COURSES_BY_ID.items():
        lessons = _course_lessons([cid])
        finished = sum(1 for uid in members if lessons <= done[uid])
        in_progress = sum(1 for uid in members if cid in started[uid]) - finished
        if finished or in_progress:
            courses.append({"id": cid, "title": course["title"], "completed": finished, "in_progress": max(0, in_progress)})
    courses.sort(key=lambda c: (-(c["completed"] + c["in_progress"]), c["title"]))

    programs = []
    for program in programs_for(db, org_id):
        states = [program_progress(program, done[uid]) for uid in members]
        completed = sum(1 for s in states if s["done"])
        in_progress = sum(1 for s in states if not s["done"] and s["completed"] > 0)
        programs.append(
            {
                **program_out(program),
                "members_completed": completed,
                "members_in_progress": in_progress,
                "members_not_started": total - completed - in_progress,
                "completion_rate": round(100 * completed / total) if total else 0,
            }
        )

    return {
        "members": total,
        "active_members": len(active),
        "active_days": ACTIVE_DAYS,
        "tested_members": len(latest),
        "level_distribution": distribution,
        "min_group": MIN_GROUP,
        "lessons_completed": lessons_completed,
        "lessons_per_member": round(lessons_completed / total, 1) if total else 0,
        "courses": courses,
        "programs": programs,
        "generated_at": now,
    }


def report_rows(data: dict) -> list[list]:
    """Flat rows for the CSV export (aggregated figures only)."""
    rows = [
        ["Membres", data["members"]],
        [f"Membres actifs ({data['active_days']} jours)", data["active_members"]],
        ["Membres ayant passé le test", data["tested_members"]],
        ["Leçons réussies (total)", data["lessons_completed"]],
        ["Leçons réussies par membre", data["lessons_per_member"]],
    ]
    if data["level_distribution"]:
        rows += [[f"Niveau estimé {level}", count] for level, count in data["level_distribution"].items()]
    rows += [[f"Cours « {c['title']} » — terminé / en cours", f"{c['completed']} / {c['in_progress']}"] for c in data["courses"]]
    rows += [
        [f"Programme « {p['title']} » — terminé / en cours / non commencé", f"{p['members_completed']} / {p['members_in_progress']} / {p['members_not_started']}"]
        for p in data["programs"]
    ]
    return rows
