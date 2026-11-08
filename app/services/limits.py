"""AI usage limits configurable by administrators (SRS §5.5).

- AI text requests: daily quota per plan, for guests, per institution and per user (override);
- document correction: maximum text length and an optional daily cap;
- voice: maximum dictation duration (speech recognition and synthesis run in the browser: no audio reaches
  the server, so there is no server-side audio processing to limit).
"""
from __future__ import annotations

import copy

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import PlatformSetting, User

KEY = "ai_limits"


def defaults() -> dict:
    from app.services.plans import PLANS

    return {
        "plans": {plan: values["daily_messages"] for plan, values in PLANS.items()},
        "guest_daily": get_settings().guest_daily_messages,
        "organizations": {},  # {org_id (str): daily limit}
        "correction_max_chars": 5000,
        "corrections_daily": None,  # None: corrections only count in the general quota
        "voice_max_seconds": 120,
    }


def get_limits(db: Session | None) -> dict:
    limits = defaults()
    if db is None:
        return limits
    row = db.get(PlatformSetting, KEY)
    if row is not None and isinstance(row.value, dict):
        stored = row.value
        for key, value in stored.items():
            if key in ("plans", "organizations") and isinstance(value, dict):
                limits[key] = {**limits[key], **value}
            elif key in limits:
                limits[key] = value
    return limits


def validate(payload: dict) -> dict:
    """Keep only known keys with sensible values. Raises ValueError."""
    from app.services.plans import PLANS

    clean: dict = {}
    if "plans" in payload:
        plans = {}
        for plan, value in (payload["plans"] or {}).items():
            if plan not in PLANS:
                raise ValueError(f"Plan inconnu : {plan}")
            plans[plan] = _int(value, 0, 100000, f"quota du plan {plan}")
        clean["plans"] = plans
    if "organizations" in payload:
        clean["organizations"] = {
            str(int(org)): _int(value, 0, 100000, "quota de l’établissement") for org, value in (payload["organizations"] or {}).items()
        }
    if "guest_daily" in payload:
        clean["guest_daily"] = _int(payload["guest_daily"], 0, 10000, "quota des invités")
    if "correction_max_chars" in payload:
        clean["correction_max_chars"] = _int(payload["correction_max_chars"], 200, 20000, "longueur maximale des textes")
    if "corrections_daily" in payload:
        value = payload["corrections_daily"]
        clean["corrections_daily"] = None if value in (None, "") else _int(value, 0, 10000, "corrections par jour")
    if "voice_max_seconds" in payload:
        clean["voice_max_seconds"] = _int(payload["voice_max_seconds"], 10, 1800, "durée maximale de dictée")
    return clean


def _int(value, low: int, high: int, label: str) -> int:
    try:
        number = int(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Valeur invalide pour {label}.") from exc
    if not low <= number <= high:
        raise ValueError(f"La valeur de {label} doit être comprise entre {low} et {high}.")
    return number


def save_limits(db: Session, payload: dict, user: User) -> dict:
    clean = validate(payload)
    row = db.get(PlatformSetting, KEY)
    current = copy.deepcopy(row.value) if row is not None and isinstance(row.value, dict) else {}
    current.update(clean)
    if row is None:
        db.add(PlatformSetting(key=KEY, value=current, updated_by=user.id))
    else:
        row.value = current
        row.updated_by = user.id
    db.flush()
    return get_limits(db)
