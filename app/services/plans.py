"""Plans and daily message quotas (no online payment: plans are assigned by a platform admin).

A user's effective plan is the best of their own plan and their organization's plan.
Quotas count the learner's AI requests (chat messages and other AI tools such as writing correction)
since midnight UTC; visitors without an account
are limited per IP address (in memory, single process).
"""
from __future__ import annotations

import time
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import AIInteraction, Message, User

PLANS: dict[str, dict] = {
    "free": {"label": "Gratuit", "daily_messages": 30, "seats": 5},
    "pro": {"label": "Pro", "daily_messages": 300, "seats": 5},
    "etablissement": {"label": "Établissement", "daily_messages": 500, "seats": 200},
}
PLAN_ORDER = list(PLANS)


@dataclass
class Usage:
    plan: str
    plan_label: str
    limit: int
    used: int
    resets_at: datetime
    source: str  # "user" | "organization" | "guest"

    @property
    def remaining(self) -> int:
        return max(0, self.limit - self.used)

    def as_dict(self) -> dict:
        return {
            "plan": self.plan,
            "plan_label": self.plan_label,
            "limit": self.limit,
            "used": self.used,
            "remaining": self.remaining,
            "resets_at": self.resets_at,
            "source": self.source,
        }


def day_window(now: datetime | None = None) -> tuple[datetime, datetime]:
    now = now or datetime.now(timezone.utc)
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    return start, start + timedelta(days=1)


def effective_plan(user: User) -> tuple[str, str]:
    """(plan, source) — the better of the user's plan and their organization's plan."""
    plan, source = (user.plan if user.plan in PLANS else "free"), "user"
    expires = user.plan_expires_at
    if expires is not None:
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        if expires <= datetime.now(timezone.utc):
            plan = "free"
    membership = user.membership
    if membership is not None:
        org_plan = membership.organization.plan
        if org_plan in PLANS and PLAN_ORDER.index(org_plan) > PLAN_ORDER.index(plan):
            plan, source = org_plan, "organization"
    return plan, source


def daily_limit(db: Session, user: User) -> tuple[int, str, str]:
    """(limit, plan, source): user override > institution limit > plan limit (SRS §5.5)."""
    from app.services.limits import get_limits

    plan, source = effective_plan(user)
    limits = get_limits(db)
    if user.daily_limit_override is not None:
        return user.daily_limit_override, plan, "user_override"
    membership = user.membership
    if membership is not None and str(membership.org_id) in limits["organizations"]:
        return limits["organizations"][str(membership.org_id)], plan, "organization"
    return limits["plans"].get(plan, PLANS[plan]["daily_messages"]), plan, source


def user_usage(db: Session, user: User) -> Usage:
    limit, plan, source = daily_limit(db, user)
    start, end = day_window()
    # created_at is written by SQLite's CURRENT_TIMESTAMP (UTC, naive).
    used = db.scalar(
        select(func.count())
        .select_from(Message)
        .where(Message.user_id == user.id, Message.role == "user", Message.created_at >= start.replace(tzinfo=None))
    )
    other = db.scalar(
        select(func.count())
        .select_from(AIInteraction)
        .where(
            AIInteraction.user_id == user.id,
            AIInteraction.created_at >= start,
            AIInteraction.kind != "diagnostic_grading",  # the placement test never uses up the quota
        )
    )
    return Usage(plan, PLANS[plan]["label"], limit, (used or 0) + (other or 0), end, source)


class GuestCounter:
    """Messages sent today by visitors without an account, per IP (resets at midnight UTC)."""

    def __init__(self):
        self._day = None
        self._counts: dict[str, int] = defaultdict(int)

    def _roll(self):
        today = time.strftime("%Y-%m-%d", time.gmtime())
        if today != self._day:
            self._day = today
            self._counts.clear()

    def used(self, ip: str) -> int:
        self._roll()
        return self._counts[ip]

    def record(self, ip: str) -> None:
        self._roll()
        self._counts[ip] += 1

    def reset(self) -> None:
        self._counts.clear()


guest_counter = GuestCounter()


def guest_usage(ip: str, db: Session | None = None) -> Usage:
    from app.services.limits import get_limits

    _, end = day_window()
    limit = get_limits(db)["guest_daily"] if db is not None else get_settings().guest_daily_messages
    return Usage("guest", "Invité", limit, guest_counter.used(ip), end, "guest")


def quota_message(usage: Usage) -> str:
    if usage.source == "guest":
        return (
            f"Limite quotidienne atteinte pour les invités ({usage.limit} messages). "
            "Créez un compte gratuit pour continuer, ou revenez demain."
        )
    return (
        f"Limite quotidienne atteinte : {usage.limit} messages par jour avec le plan {usage.plan_label}. "
        "Le compteur repart à zéro à minuit (UTC)."
    )
