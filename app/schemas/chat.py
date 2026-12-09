from typing import Literal

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    agent_id: str = Field(..., description="One of the supported agent IDs")
    message: str = Field(..., min_length=1, max_length=8000)
    conversation_id: str | None = None
    domain: str = Field(default="pedagogie", description="Discipline / focus id")
    audience: str = Field(default="professeur", description="Academic profile id")
    model: str | None = Field(default=None, description="Ollama model id")
    lang: Literal["fr", "en"] | None = Field(default=None, description="Langue des réponses (bouton FR / EN du site)")


class ChatResponse(BaseModel):
    agent_id: str
    agent_name: str
    conversation_id: str
    domain: str
    audience: str
    model: str
    reply: str
