import json
import uuid
from dataclasses import dataclass

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.core.config import get_settings
from app.data.terminology import resolve_domain
from app.db import add_message, clear_conversation, conversation_owner, get_db, get_messages
from sqlalchemy import select

from app.models import IeltsResult, User
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.agents import (
    AGENTS,
    AUDIENCES,
    DOMAINS,
    IELTS_AGENTS,
    build_ielts_prompt,
    build_system_prompt,
    is_ielts_agent,
)

from app.services.llm import LLMClient, get_llm_client
from app.services.organizations import terms_for_user
from app.services.plans import guest_counter, guest_usage, quota_message, user_usage

router = APIRouter(prefix="/api")

AGENT_SKILL = {agent_id: skill for skill, agent_id in IELTS_AGENTS.items()}

HISTORY_LIMIT = 12


@dataclass
class ChatContext:
    agent_id: str
    domain: str
    audience: str
    conversation_id: str
    message: str
    model: str
    messages: list[dict]
    user_id: int | None = None
    guest_ip: str | None = None

    def response(self, reply: str) -> ChatResponse:
        return ChatResponse(
            agent_id=self.agent_id,
            agent_name=AGENTS[self.agent_id]["name"],
            conversation_id=self.conversation_id,
            domain=self.domain,
            audience=self.audience,
            model=self.model,
            reply=reply,
        )

    def save(self, reply: str) -> None:
        add_message(self.conversation_id, self.agent_id, "user", self.message, self.user_id)
        add_message(self.conversation_id, self.agent_id, "assistant", reply, self.user_id)
        if self.guest_ip is not None:
            guest_counter.record(self.guest_ip)


def llm_error_detail(model: str, exc: Exception) -> str:
    return (
        f"Impossible de joindre Ollama/modèle '{model}'. "
        f"Vérifiez qu'Ollama tourne et que le modèle est installé. Détails : {exc}"
    )


def client_ip(http_request: Request) -> str:
    # Behind a reverse proxy, run uvicorn with --proxy-headers so this is the visitor's address.
    return http_request.client.host if http_request.client else "unknown"


def ielts_system_prompt(agent_id: str, request: ChatRequest, user: User | None, db: Session | None) -> str:
    """Prompt of an IELTS skill agent, at the level measured by the learner's latest level check."""
    band, module, target = request.band, request.ielts_module, request.target_band
    if user is not None and db is not None:
        latest = db.scalars(
            select(IeltsResult).where(IeltsResult.user_id == user.id).order_by(IeltsResult.id.desc()).limit(1)
        ).first()
        skill = AGENT_SKILL[agent_id]
        if band is None and latest is not None:
            band = latest.bands.get(skill)
        if module is None:
            module = (user.profile.ielts_module if user.profile else None) or (latest.module if latest else None)
        if target is None and user.profile is not None:
            target = user.profile.target_band
    lang = "en" if request.lang == "en" else "fr"
    return build_ielts_prompt(agent_id, band, module, target, lang)


def prepare_chat(
    request: ChatRequest,
    llm: LLMClient,
    user: User | None = None,
    db: Session | None = None,
    guest_ip: str | None = None,
) -> ChatContext:
    """Validate the request, enforce the daily quota and build the message list sent to the LLM."""
    user_id = user.id if user else None
    agent_id = request.agent_id.strip().lower()
    if agent_id not in AGENTS:
        raise HTTPException(status_code=400, detail="agent_id inconnu. Utilisez GET /api/agents.")

    domain = resolve_domain(request.domain.strip().lower())
    if domain not in DOMAINS:
        raise HTTPException(status_code=400, detail="domain inconnu. Utilisez GET /api/domains.")

    audience = request.audience.strip().lower()
    if audience not in AUDIENCES:
        raise HTTPException(status_code=400, detail="audience inconnue. Utilisez GET /api/audiences.")

    conversation_id = request.conversation_id or str(uuid.uuid4())
    message = request.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Le message ne peut pas être vide.")

    if db is not None:
        usage = user_usage(db, user) if user else guest_usage(guest_ip or "unknown")
        if usage.remaining <= 0:
            raise HTTPException(status_code=429, detail=quota_message(usage))

    # A conversation belongs to whoever started it (an account, or guests when None):
    # anyone else gets a fresh conversation instead of reading or extending it.
    exists, owner_id = conversation_owner(conversation_id)
    if exists and owner_id != user_id:
        conversation_id = str(uuid.uuid4())

    previous = get_messages(conversation_id, limit=HISTORY_LIMIT)
    if previous and any(item["agent_id"] != agent_id for item in previous):
        clear_conversation(conversation_id, user_id)
        previous = []

    if is_ielts_agent(agent_id):
        system = ielts_system_prompt(agent_id, request, user, db)
    else:
        extra_terms = terms_for_user(db, user) if db is not None and user is not None else []
        system = build_system_prompt(agent_id, domain, audience, message, extra_terms)
    messages = [{"role": "system", "content": system}]
    messages.extend(
        {"role": item["role"], "content": item["content"]}
        for item in previous
        if item["role"] in ("user", "assistant")
    )
    messages.append({"role": "user", "content": message})

    model = (request.model or get_settings().default_model).strip()
    try:
        installed = llm.cached_models()
    except Exception:
        installed = []
    if installed and model not in installed:
        raise HTTPException(
            status_code=400,
            detail=f"Modèle inconnu '{model}'. Utilisez GET /api/models.",
        )

    return ChatContext(
        agent_id, domain, audience, conversation_id, message, model, messages, user_id,
        guest_ip=None if user else guest_ip,
    )


@router.post("/chat", response_model=ChatResponse)
def chat(
    request: ChatRequest,
    http_request: Request,
    llm: LLMClient = Depends(get_llm_client),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db, scope="function"),
):
    ctx = prepare_chat(request, llm, user, db, client_ip(http_request))
    try:
        reply = llm.chat(model=ctx.model, messages=ctx.messages)
    except Exception as exc:
        raise HTTPException(status_code=503, detail=llm_error_detail(ctx.model, exc)) from exc

    ctx.save(reply)
    return ctx.response(reply)


@router.post("/chat/stream")
def chat_stream(
    request: ChatRequest,
    http_request: Request,
    llm: LLMClient = Depends(get_llm_client),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db, scope="function"),
):
    """Same as /api/chat, streamed as NDJSON events: meta, delta*, then done or error."""
    ctx = prepare_chat(request, llm, user, db, client_ip(http_request))

    def events():
        meta = ctx.response("").model_dump(exclude={"reply"})
        yield json.dumps({"type": "meta", **meta}, ensure_ascii=False) + "\n"
        parts: list[str] = []
        try:
            for delta in llm.chat_stream(model=ctx.model, messages=ctx.messages):
                parts.append(delta)
                yield json.dumps({"type": "delta", "content": delta}, ensure_ascii=False) + "\n"
        except Exception as exc:
            yield json.dumps({"type": "error", "detail": llm_error_detail(ctx.model, exc)}, ensure_ascii=False) + "\n"
            return
        reply = "".join(parts)
        ctx.save(reply)
        yield json.dumps({"type": "done", **ctx.response(reply).model_dump()}, ensure_ascii=False) + "\n"

    return StreamingResponse(events(), media_type="application/x-ndjson")


@router.delete("/conversations/{conversation_id}")
def delete_conversation(conversation_id: str, user: User | None = Depends(get_optional_user)):
    clear_conversation(conversation_id, user.id if user else None)
    return {"status": "deleted", "conversation_id": conversation_id}
