from fastapi import APIRouter, Depends, HTTPException

from app.core.config import get_settings
from app.services.llm import LLMClient, get_llm_client

router = APIRouter(prefix="/api")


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
