"""Personal data: export, account deletion and retention (RGPD / loi algérienne n° 18-07)."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import (
    AIFeedbackReport,
    AIInteraction,
    CalendarEvent,
    DiagnosticAttempt,
    DiagnosticResult,
    DirectMessage,
    EmailToken,
    LessonAttempt,
    Notification,
    LessonProgress,
    Message,
    User,
    UserSession,
)
from app.services.organizations import OrgError, remove_member


def export_user_data(db: Session, user: User) -> dict:
    """Everything stored about the user, in a portable JSON-friendly structure."""
    profile = user.profile
    membership = user.membership
    diagnostics = db.scalars(
        select(DiagnosticResult).where(DiagnosticResult.user_id == user.id).order_by(DiagnosticResult.id)
    ).all()
    messages = db.scalars(select(Message).where(Message.user_id == user.id).order_by(Message.id)).all()
    lessons = db.scalars(
        select(LessonProgress).where(LessonProgress.user_id == user.id).order_by(LessonProgress.id)
    ).all()
    direct = db.scalars(
        select(DirectMessage)
        .where(or_(DirectMessage.sender_id == user.id, DirectMessage.recipient_id == user.id))
        .order_by(DirectMessage.id)
    ).all()
    notes = db.scalars(select(Notification).where(Notification.user_id == user.id).order_by(Notification.id)).all()
    lesson_attempts = db.scalars(select(LessonAttempt).where(LessonAttempt.user_id == user.id).order_by(LessonAttempt.id)).all()
    interactions = db.scalars(select(AIInteraction).where(AIInteraction.user_id == user.id).order_by(AIInteraction.id)).all()
    events = db.scalars(select(CalendarEvent).where(CalendarEvent.user_id == user.id).order_by(CalendarEvent.starts_at)).all()
    return {
        "export_format": "teachinenglish-export-v1",
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "account": {
            "email": user.email,
            "display_name": user.display_name,
            "created_at": user.created_at,
            "email_verified_at": user.email_verified_at,
            "plan": user.plan,
            "is_platform_admin": bool(user.is_admin),
            "role": user.role,
            "status": user.status,
            "terms_accepted_at": user.terms_accepted_at,
        },
        "profile": None
        if profile is None
        else {
            "audience": profile.audience,
            "domain": profile.domain,
            "journey_step": profile.journey_step,
            "preferred_agent": profile.preferred_agent,
            "institution": profile.institution,
            "faculty": profile.faculty,
            "objectives": profile.objectives or [],
            "learning_format": profile.learning_format,
            "self_level": profile.self_level,
            "show_achievements": profile.show_achievements,
            "updated_at": profile.updated_at,
        },
        "organization": None
        if membership is None
        else {"name": membership.organization.name, "role": membership.role, "joined_at": membership.created_at},
        "diagnostics": [
            {
                "created_at": d.created_at,
                "score": d.score,
                "cefr": d.cefr,
                "skill_scores": d.skill_scores,
                "strengths": d.strengths,
                "weaknesses": d.weaknesses,
                "roadmap": d.roadmap,
            }
            for d in diagnostics
        ],
        "course_progress": [
            {
                "course_id": lp.course_id,
                "lesson_id": lp.lesson_id,
                "started_at": lp.started_at,
                "completed_at": lp.completed_at,
                "best_score": lp.best_score,
                "attempts": lp.attempts,
            }
            for lp in lessons
        ],
        "direct_messages": [
            {
                "direction": "sent" if m.sender_id == user.id else "received",
                "with_user_id": m.recipient_id if m.sender_id == user.id else m.sender_id,
                "body": m.body,
                "created_at": m.created_at,
                "read_at": m.read_at,
            }
            for m in direct
        ],
        "notifications": [
            {"kind": n.kind, "title": n.title, "body": n.body, "created_at": n.created_at, "read_at": n.read_at} for n in notes
        ],
        "notification_preferences": (profile.notification_prefs if profile else None) or {},
        "lesson_attempts": [
            {"course_id": a.course_id, "lesson_id": a.lesson_id, "score": a.score, "passed": a.passed, "created_at": a.created_at}
            for a in lesson_attempts
        ],
        "ai_interactions": [{"kind": i.kind, "created_at": i.created_at, "meta": i.meta} for i in interactions],
        "calendar_events": [
            {"title": e.title, "description": e.description, "kind": e.kind, "starts_at": e.starts_at, "ends_at": e.ends_at}
            for e in events
        ],
        "messages": [
            {
                "conversation_id": m.conversation_id,
                "agent_id": m.agent_id,
                "role": m.role,
                "content": m.content,
                "created_at": m.created_at,
            }
            for m in messages
        ],
    }


def delete_account(db: Session, user: User) -> None:
    """Delete the user and all their personal data (conversations, diagnostics, sessions…).

    Raises OrgError when the user is the last administrator of an institution that still has members.
    """
    if user.membership is not None:
        remove_member(db, user.membership.organization, user.membership)
        db.expire(user, ["membership"])  # already deleted: do not cascade it a second time
    # Explicit deletes so the result does not depend on the database enforcing ON DELETE CASCADE.
    for model in (Message, Notification, AIFeedbackReport, AIInteraction, LessonAttempt, DiagnosticResult, DiagnosticAttempt, EmailToken, UserSession, LessonProgress, CalendarEvent):
        db.execute(delete(model).where(model.user_id == user.id))
    db.execute(delete(DirectMessage).where(or_(DirectMessage.sender_id == user.id, DirectMessage.recipient_id == user.id)))
    db.delete(user)
    db.flush()


def purge_expired(db: Session, now: datetime | None = None) -> dict[str, int]:
    """Retention policy: drop data that is no longer needed. Safe to run repeatedly."""
    settings = get_settings()
    now = now or datetime.now(timezone.utc)
    naive_now = now.replace(tzinfo=None)  # messages.created_at is written by the database, in UTC, without zone

    guest_cutoff = naive_now - timedelta(days=settings.guest_retention_days)
    attempt_cutoff = now - timedelta(days=settings.attempt_retention_days)
    token_cutoff = now - timedelta(days=1)

    results = {
        "guest_messages": db.execute(
            delete(Message).where(Message.user_id.is_(None), Message.created_at < guest_cutoff)
        ).rowcount,
        "sessions": db.execute(delete(UserSession).where(UserSession.expires_at < now)).rowcount,
        "email_tokens": db.execute(
            delete(EmailToken).where(or_(EmailToken.expires_at < now, EmailToken.used_at < token_cutoff))
        ).rowcount,
        "read_notifications": db.execute(
            delete(Notification).where(Notification.read_at.is_not(None), Notification.created_at < attempt_cutoff)
        ).rowcount,
        "ai_interactions": db.execute(
            delete(AIInteraction).where(AIInteraction.created_at < attempt_cutoff)
        ).rowcount,
        "diagnostic_attempts": db.execute(
            delete(DiagnosticAttempt).where(DiagnosticAttempt.created_at < attempt_cutoff)
        ).rowcount,
    }
    return {key: value or 0 for key, value in results.items()}


__all__ = ["OrgError", "delete_account", "export_user_data", "purge_expired"]
