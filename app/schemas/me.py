from datetime import datetime

from pydantic import BaseModel, Field


class ProfileIn(BaseModel):
    display_name: str | None = Field(default=None, max_length=80)
    audience: str | None = Field(default=None, max_length=32)
    domain: str | None = Field(default=None, max_length=32)
    journey_step: str | None = Field(default=None, max_length=32)
    preferred_agent: str | None = Field(default=None, max_length=32)
    institution: str | None = Field(default=None, max_length=160)
    faculty: str | None = Field(default=None, max_length=160)
    objectives: list[str] | None = Field(default=None, max_length=10)
    learning_format: str | None = Field(default=None, max_length=16)
    self_level: str | None = Field(default=None, max_length=8)
    show_achievements: bool | None = None


class ProfileOut(BaseModel):
    display_name: str
    audience: str | None
    domain: str | None
    journey_step: str | None
    preferred_agent: str | None
    institution: str | None = None
    faculty: str | None = None
    objectives: list[str] = Field(default_factory=list)
    learning_format: str | None = None
    self_level: str | None = None
    show_achievements: bool = True
    updated_at: datetime | None


class DiagnosticIn(BaseModel):
    score: int = Field(..., ge=0, le=100)
    cefr: str = Field(..., max_length=8)
    skill_scores: dict[str, int]
    strengths: list[str] = Field(default_factory=list, max_length=10)
    weaknesses: list[str] = Field(default_factory=list, max_length=10)
    roadmap: list[dict] = Field(default_factory=list, max_length=20)
    details: dict | None = None


class DiagnosticOut(DiagnosticIn):
    id: int
    created_at: datetime


class ProgressOut(BaseModel):
    total_messages: int
    conversations: int
    active_days: int
    last_activity: datetime | None
    messages_by_agent: dict[str, int]
    diagnostics_count: int
    latest_diagnostic: DiagnosticOut | None
    first_score: int | None
    best_score: int | None
