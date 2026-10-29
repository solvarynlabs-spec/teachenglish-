"""Thin wrapper around the Ollama client, injected into routes as a dependency."""
import ollama

from app.core.config import get_settings


class LLMClient:
    def __init__(self, host: str | None = None):
        self._client = ollama.Client(host=host)

    def list_models(self) -> list[str]:
        info = self._client.list()
        models = []
        for item in getattr(info, "models", []):
            name = getattr(item, "model", None) or getattr(item, "name", None)
            if name:
                models.append(name)
        return models

    def chat(self, model: str, messages: list[dict]) -> str:
        response = self._client.chat(model=model, messages=messages)
        return response.message.content


_client: LLMClient | None = None


def get_llm_client() -> LLMClient:
    global _client
    if _client is None:
        _client = LLMClient(host=get_settings().ollama_host)
    return _client
