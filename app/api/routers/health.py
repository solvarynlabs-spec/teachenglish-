from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.core.config import get_settings
from app.db import get_engine
from app.services.llm import LLMClient, get_llm_client

router = APIRouter(prefix="/api")
probes = APIRouter(include_in_schema=False)


@probes.get("/healthz")
def liveness():
    """The process answers (Docker / orchestrator liveness probe)."""
    return {"status": "ok"}


@probes.get("/readyz")
def readiness(llm: LLMClient = Depends(get_llm_client)):
    """Ready to serve: the database must answer; Ollama is reported but does not fail the probe
    (the app stays usable for accounts, diagnostics and glossaries while the GPU server restarts)."""
    checks = {}
    try:
        with get_engine().connect() as connection:
            connection.execute(text("SELECT 1"))
        checks["database"] = "ok"
    except Exception as exc:
        checks["database"] = f"error: {type(exc).__name__}"
    try:
        llm.cached_models()
        checks["ollama"] = "ok"
    except Exception as exc:
        checks["ollama"] = f"unreachable: {type(exc).__name__}"
    ready = checks["database"] == "ok"
    return JSONResponse({"status": "ready" if ready else "not_ready", "checks": checks}, status_code=200 if ready else 503)


@router.get("/health")
def health(llm: LLMClient = Depends(get_llm_client)):
    default_model = get_settings().default_model
    try:
        models = llm.list_models()
        return {
            "status": "ok",
            "ollama": "reachable",
            "configured_model": default_model,
            "model_available": default_model in models,
            "installed_models": models,
        }
    except Exception as exc:
        return {
            "status": "error",
            "ollama": "unreachable",
            "detail": str(exc),
            "configured_model": default_model,
        }


@router.get("/models")
def list_models(llm: LLMClient = Depends(get_llm_client)):
    try:
        models = llm.list_models()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Ollama inaccessible : {exc}") from exc
    return {
        "default": get_settings().default_model,
        "models": [{"id": name, "label": name} for name in models],
    }
