from fastapi import APIRouter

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
