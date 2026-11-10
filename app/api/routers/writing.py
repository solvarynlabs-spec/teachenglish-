"""AI writing correction (SRS §4.8). The submitted text is not stored; only usage metadata is recorded."""
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.api.routers.chat import client_ip
from app.core.config import get_settings
from app.db import get_db
from app.models import AIInteraction, User
from app.services import writing as engine
from app.services.agents import DOMAINS
from app.services.llm import LLMClient, get_llm_client
from app.services.limits import get_limits
from app.services.plans import day_window, guest_counter, guest_usage, quota_message, user_usage
from sqlalchemy import func, select

router = APIRouter(prefix="/api/writing")


class CorrectIn(BaseModel):
    text: str = Field(..., max_length=20000)  # the configurable limit is checked in the route
    domain: str | None = Field(default=None, max_length=32)


@router.get("/categories")
def categories():
    return [{"id": key, "label": label} for key, label in engine.CATEGORIES.items()]


@router.post("/correct")
def correct(
    payload: CorrectIn,
    http_request: Request,
    llm: LLMClient = Depends(get_llm_client),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db, scope="function"),
):
    text = payload.text.strip()
    limits = get_limits(db)
    if len(text) > limits["correction_max_chars"]:
        raise HTTPException(status_code=422, detail=f"Texte trop long : {limits['correction_max_chars']} caractères au maximum.")
    words = engine.word_count(text)
    if words < engine.MIN_WORDS:
        raise HTTPException(status_code=422, detail=f"Texte trop court : au moins {engine.MIN_WORDS} mots en anglais.")
    domain = payload.domain if payload.domain in DOMAINS else None
    if domain is None and user is not None and user.profile is not None:
        domain = user.profile.domain

    ip = client_ip(http_request)
    usage = user_usage(db, user) if user else guest_usage(ip, db)
    if usage.remaining <= 0:
        raise HTTPException(status_code=429, detail=quota_message(usage))
    if user is not None and limits["corrections_daily"] is not None:
        start, _ = day_window()
        done = db.scalar(
            select(func.count()).select_from(AIInteraction).where(
                AIInteraction.user_id == user.id, AIInteraction.kind == "writing_correction", AIInteraction.created_at >= start
            )
        )
        if (done or 0) >= limits["corrections_daily"]:
            raise HTTPException(
                status_code=429,
                detail=f"Limite quotidienne de corrections atteinte ({limits['corrections_daily']} par jour).",
            )

    model = get_settings().default_model
    # Un modèle renvoie parfois une réponse vide ou un JSON tronqué : un second essai suffit le plus souvent.
    for attempt in range(2):
        try:
            raw = llm.chat(model=model, messages=engine.correction_messages(text, domain))
        except Exception as exc:
            raise HTTPException(
                status_code=503, detail="La correction par l’IA est indisponible pour le moment. Réessayez dans un instant."
            ) from exc
        try:
            result = engine.parse_correction(text, raw)
            break
        except engine.CorrectionError as exc:
            if attempt == 1:
                raise HTTPException(status_code=422, detail=str(exc)) from exc

    # Usage is counted against the daily quota; the text itself is not kept.
    if user is None:
        guest_counter.record(ip)
    else:
        db.add(
            AIInteraction(
                user_id=user.id,
                kind="writing_correction",
                meta={"words": words, "corrections": len(result["corrections"]), "domain": domain, "model": model},
            )
        )
    return {"text": text, "domain": domain, "words": words, **result}
