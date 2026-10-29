"""Compatibilité : les agents sont définis dans app/services/agents.py."""
from app.services.agents import *  # noqa: F401,F403
from app.services.agents import AGENTS, AUDIENCES, DOMAINS, MISSION, build_system_prompt  # noqa: F401
