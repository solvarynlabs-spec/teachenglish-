"""Public contact / quote request form (Premium, university contracts, individual sessions)."""
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from pydantic import BaseModel, Field, field_validator

from app.core.config import get_settings
from app.schemas.auth import _normalize_email
from app.services.auth import LoginRateLimiter
from app.services.email import send_email

router = APIRouter(prefix="/api")

contact_limiter = LoginRateLimiter(max_failures=5, window_seconds=60 * 60)

TOPICS = {
    "premium": "Abonnement Premium",
    "universite": "Contrat université (devis)",
    "certification": "Certification",
    "seance": "Séance individuelle avec un expert",
    "autre": "Autre demande",
}


class ContactRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., max_length=254)
    organization: str = Field(default="", max_length=160)
    topic: Literal["premium", "universite", "certification", "seance", "autre"] = "autre"
    message: str = Field(..., min_length=10, max_length=4000)

    _email = field_validator("email")(_normalize_email)

    @field_validator("name", "organization", "message")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()


@router.post("/contact", status_code=202)
def contact(payload: ContactRequest, request: Request, background: BackgroundTasks):
    ip = request.client.host if request.client else "unknown"
    if contact_limiter.blocked(ip):
        raise HTTPException(status_code=429, detail="Trop de messages envoyés. Réessayez dans une heure.")
    contact_limiter.record_failure(ip)

    settings = get_settings()
    recipient = settings.contact_email or settings.smtp_from
    body = (
        f"Nouvelle demande depuis le site — {TOPICS[payload.topic]}\n\n"
        f"Nom : {payload.name}\n"
        f"E-mail : {payload.email}\n"
        f"Établissement : {payload.organization or '—'}\n\n"
        f"{payload.message}\n"
    )
    background.add_task(send_email, recipient, f"[TeachInEnglish] {TOPICS[payload.topic]} — {payload.name}", body)
    return {"status": "sent", "detail": "Merci ! Votre message a bien été transmis ; nous vous répondrons par e-mail."}
