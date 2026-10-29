import uuid

from fastapi import APIRouter, Depends, HTTPException

from app.core.config import get_settings
from app.data.terminology import resolve_domain
from app.db import add_message, clear_conversation, get_messages
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.agents import AGENTS, AUDIENCES, DOMAINS, build_system_prompt
from app.services.llm import LLMClient, get_llm_client

router = APIRouter(prefix="/api")

HISTORY_LIMIT = 12


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest, llm: LLMClient = Depends(get_llm_client)):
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

    previous = get_messages(conversation_id, limit=HISTORY_LIMIT)
    if previous and any(item["agent_id"] != agent_id for item in previous):
        clear_conversation(conversation_id)
        previous = []

    messages = [{"role": "system", "content": build_system_prompt(agent_id, domain, audience)}]
    messages.extend(
        {"role": item["role"], "content": item["content"]}
        for item in previous
        if item["role"] in ("user", "assistant")
    )
    messages.append({"role": "user", "content": message})

    model = (request.model or get_settings().default_model).strip()
    try:
        installed = llm.list_models()
    except Exception:
        installed = []
    if installed and model not in installed:
        raise HTTPException(
            status_code=400,
            detail=f"Modèle inconnu '{model}'. Utilisez GET /api/models.",
        )

    try:
        reply = llm.chat(model=model, messages=messages)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                f"Impossible de joindre Ollama/modèle '{model}'. "
                f"Vérifiez qu'Ollama tourne et que le modèle est installé. Détails : {exc}"
            ),
        ) from exc

    add_message(conversation_id, agent_id, "user", message)
    add_message(conversation_id, agent_id, "assistant", reply)

    return ChatResponse(
        agent_id=agent_id,
        agent_name=AGENTS[agent_id]["name"],
        conversation_id=conversation_id,
        domain=domain,
        audience=audience,
        model=model,
        reply=reply,
    )


@router.delete("/conversations/{conversation_id}")
def delete_conversation(conversation_id: str):
    clear_conversation(conversation_id)
    return {"status": "deleted", "conversation_id": conversation_id}
