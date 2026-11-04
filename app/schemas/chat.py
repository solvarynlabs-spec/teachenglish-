from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    agent_id: str = Field(..., description="One of the supported agent IDs")
    message: str = Field(..., min_length=1, max_length=8000)
    conversation_id: str | None = None
    domain: str = Field(default="pedagogie", description="Discipline / focus id")
    audience: str = Field(default="professeur", description="Academic profile id")
    model: str | None = Field(default=None, description="Ollama model id")
    # IELTS skill agents: level and module of the learner (else taken from their latest level check).
    band: float | None = Field(default=None, ge=0, le=9)
    ielts_module: str | None = Field(default=None, max_length=16)
    target_band: float | None = Field(default=None, ge=0, le=9)
    lang: str = Field(default="fr", max_length=4, description="Interface language: fr | en")


class ChatResponse(BaseModel):
    agent_id: str
    agent_name: str
    conversation_id: str
    domain: str
    audience: str
    model: str
    reply: str
