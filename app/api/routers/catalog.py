from fastapi import APIRouter

from app.data.profile_options import LEARNING_FORMATS, OBJECTIVES, ROLES, SELF_LEVELS
from app.services.agents import AGENTS, AUDIENCES, DOMAINS

router = APIRouter(prefix="/api")


@router.get("/agents")
def list_agents():
    return [
        {"id": agent_id, "name": config["name"], "description": config["description"]}
        for agent_id, config in AGENTS.items()
    ]


@router.get("/domains")
def list_domains():
    return [{"id": key, "label": label} for key, label in DOMAINS.items()]


@router.get("/audiences")
def list_audiences():
    return [{"id": key, "label": label} for key, label in AUDIENCES.items()]


@router.get("/profile-options")
def profile_options():
    """Choices of the onboarding form (SRS §4.3)."""

    def options(values: dict) -> list[dict]:
        return [{"id": key, "label": label} for key, label in values.items()]

    return {
        "objectives": options(OBJECTIVES),
        "formats": options(LEARNING_FORMATS),
        "levels": options(SELF_LEVELS),
        "roles": options(ROLES),
    }
