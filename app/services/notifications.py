"""In-app notifications and reminders (cahier des charges §4.12).

- Reminders (lesson started but left aside, placement test not taken or not finished) are generated when the
  learner opens the application, at most once per period thanks to a deduplication key: no scheduler is needed.
- Milestones (first lesson, five lessons, module completed, first test, perfect score) are created when earned.
- New course announcements are sent when a new course is published; administrative announcements by admins.
Learners can turn off the optional kinds; administrative announcements are always delivered.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.data.courses import COURSES, COURSES_BY_ID
from app.models import (
    DiagnosticAttempt,
    DiagnosticResult,
    LessonAttempt,
    LessonProgress,
    LiveSession,
    LiveSessionAttendee,
    Notification,
    User,
)

KINDS = {
    "lesson_reminder": "Rappels de leçons",
    "assessment_reminder": "Rappels du test de positionnement",
    "milestone": "Étapes franchies",
    "new_course": "Nouveaux cours",
    "live_session": "Cours en ligne",
    "announcement": "Annonces de l’administration",
}
OPTIONAL = ["lesson_reminder", "assessment_reminder", "milestone", "new_course", "live_session"]

LESSON_IDLE_DAYS = 3
TEST_AFTER_DAYS = 2
LIST_LIMIT = 30


def _aware(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def preferences(user: User) -> dict[str, bool]:
    stored = (user.profile.notification_prefs if user.profile else None) or {}
    return {kind: bool(stored.get(kind, True)) for kind in OPTIONAL}


def wants(user: User, kind: str) -> bool:
    return kind not in OPTIONAL or preferences(user)[kind]


def notify(db: Session, user: User, kind: str, title: str, body: str = "", link: str = "", dedup: str | None = None) -> Notification | None:
    """Create a notification unless the user turned this kind off or it was already sent (same dedup key)."""
    if not wants(user, kind):
        return None
    if dedup is not None and db.scalar(
        select(Notification.id).where(Notification.user_id == user.id, Notification.dedup_key == dedup)
    ):
        return None
    note = Notification(user_id=user.id, kind=kind, title=title[:160], body=body[:500], link=link[:200], dedup_key=dedup)
    try:
        with db.begin_nested():
            db.add(note)
    except IntegrityError:  # sent concurrently by another request
        return None
    return note


# ---------- Rappels ----------

def generate_reminders(db: Session, user: User, now: datetime | None = None) -> None:
    now = now or datetime.now(timezone.utc)
    week = now.strftime("%G-W%V")

    # Cours en ligne auquel l’apprenant est inscrit, dans les prochaines 24 heures
    upcoming = db.scalars(
        select(LiveSession)
        .join(LiveSessionAttendee, LiveSessionAttendee.session_id == LiveSession.id)
        .where(
            LiveSessionAttendee.user_id == user.id,
            LiveSession.status == "scheduled",
            LiveSession.starts_at > now,
            LiveSession.starts_at <= now + timedelta(hours=24),
        )
    )
    for live in upcoming:
        start = _aware(live.starts_at)
        notify(
            db,
            user,
            "live_session",
            f"Bientôt : {live.title}",
            f"Votre cours en ligne commence le {start.strftime('%d/%m à %H:%M')} (UTC). Le lien s’active 15 minutes avant.",
            "/cours-en-ligne",
            dedup=f"live-reminder:{live.id}",
        )

    # Leçon commencée puis laissée de côté
    idle = [
        r
        for r in db.scalars(
            select(LessonProgress).where(LessonProgress.user_id == user.id, LessonProgress.completed_at.is_(None))
        )
        if r.course_id in COURSES_BY_ID and now - _aware(r.updated_at or r.started_at) > timedelta(days=LESSON_IDLE_DAYS)
    ]
    if idle:
        row = max(idle, key=lambda r: _aware(r.updated_at or r.started_at))
        course = COURSES_BY_ID[row.course_id]
        lesson = next((l for l in course["lessons"] if l["id"] == row.lesson_id), None)
        if lesson is not None:
            notify(
                db,
                user,
                "lesson_reminder",
                f"Reprenez « {lesson['title']} »",
                f"Vous avez commencé cette leçon de {course['title']} il y a quelques jours. Quelques minutes suffisent pour la terminer.",
                f"/cours/{row.course_id}/{row.lesson_id}",
                dedup=f"lesson:{row.course_id}:{row.lesson_id}:{week}",
            )

    # Test de positionnement jamais passé, ou commencé sans être terminé
    has_result = db.scalar(select(DiagnosticResult.id).where(DiagnosticResult.user_id == user.id).limit(1)) is not None
    if not has_result:
        unfinished = db.scalar(
            select(DiagnosticAttempt.id).where(DiagnosticAttempt.user_id == user.id, DiagnosticAttempt.completed_at.is_(None)).limit(1)
        )
        if unfinished:
            notify(
                db,
                user,
                "assessment_reminder",
                "Terminez votre test de positionnement",
                "Votre test est commencé : terminez-le pour obtenir votre niveau estimé et votre parcours personnalisé.",
                "/diagnostic",
                dedup=f"test-unfinished:{week}",
            )
        elif now - _aware(user.created_at) > timedelta(days=TEST_AFTER_DAYS):
            notify(
                db,
                user,
                "assessment_reminder",
                "Passez votre test de positionnement",
                "En 10 à 15 minutes, le test estime votre niveau et construit votre parcours.",
                "/diagnostic",
                dedup=f"test-missing:{week}",
            )


# ---------- Étapes franchies ----------

def check_milestones(db: Session, user: User) -> None:
    """Create a notification for each milestone newly reached (called after a lesson or a test)."""
    db.flush()
    completed = {
        (r.course_id, r.lesson_id)
        for r in db.scalars(select(LessonProgress).where(LessonProgress.user_id == user.id, LessonProgress.completed_at.is_not(None)))
    }
    if completed:
        notify(db, user, "milestone", "Première leçon réussie 🎉", "Bravo ! Continuez sur votre lancée.", "/tableau-de-bord", dedup="milestone:first_lesson")
    if len(completed) >= 5:
        notify(db, user, "milestone", "Cinq leçons réussies", "Votre régularité paie : cinq leçons terminées.", "/tableau-de-bord", dedup="milestone:five_lessons")
    for course in COURSES:
        if all((course["id"], l["id"]) in completed for l in course["lessons"]):
            notify(
                db,
                user,
                "milestone",
                f"Module terminé : {course['title']}",
                "Toutes les leçons de ce cours sont réussies.",
                f"/cours/{course['id']}",
                dedup=f"milestone:course:{course['id']}",
            )
    if db.scalar(select(LessonAttempt.id).where(LessonAttempt.user_id == user.id, LessonAttempt.score == 100).limit(1)):
        notify(db, user, "milestone", "Sans faute !", "100 % aux exercices d’une leçon.", "/tableau-de-bord", dedup="milestone:perfect")
    if db.scalar(select(DiagnosticResult.id).where(DiagnosticResult.user_id == user.id).limit(1)):
        notify(
            db,
            user,
            "milestone",
            "Votre parcours personnalisé est prêt",
            "Le test de positionnement est terminé : découvrez votre rapport et vos modules recommandés.",
            "/feuille-de-route",
            dedup="milestone:first_test",
        )


# ---------- Diffusion ----------

def broadcast(db: Session, kind: str, title: str, body: str = "", link: str = "", role: str | None = None, dedup: str | None = None) -> int:
    """Send a notification to every active account (optionally of one role). Returns the number sent."""
    stmt = select(User).where(User.status == "active")
    if role:
        stmt = stmt.where(User.role == role)
    sent = 0
    for user in db.scalars(stmt):
        if notify(db, user, kind, title, body, link, dedup=dedup) is not None:
            sent += 1
    return sent


# ---------- Lecture ----------

def listing(db: Session, user: User) -> dict:
    items = db.scalars(
        select(Notification).where(Notification.user_id == user.id).order_by(Notification.id.desc()).limit(LIST_LIMIT)
    ).all()
    unread = db.scalar(
        select(func.count()).select_from(Notification).where(Notification.user_id == user.id, Notification.read_at.is_(None))
    )
    return {
        "unread": unread or 0,
        "items": [
            {
                "id": n.id,
                "kind": n.kind,
                "kind_label": KINDS.get(n.kind, n.kind),
                "title": n.title,
                "body": n.body,
                "link": n.link,
                "created_at": n.created_at,
                "read": n.read_at is not None,
            }
            for n in items
        ],
    }


def mark_read(db: Session, user: User, notification_id: int | None = None) -> None:
    stmt = update(Notification).where(Notification.user_id == user.id, Notification.read_at.is_(None))
    if notification_id is not None:
        stmt = stmt.where(Notification.id == notification_id)
    db.execute(stmt.values(read_at=datetime.now(timezone.utc)))
