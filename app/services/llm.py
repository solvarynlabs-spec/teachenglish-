"""Thin wrapper around the Ollama client, injected into routes as a dependency."""
import time
from collections.abc import Iterator

import ollama

from app.core.config import get_settings

MODELS_CACHE_TTL = 30.0


class LLMClient:
    def __init__(self, host: str | None = None, api_key: str | None = None, timeout: float | None = None):
        # A remote GPU server is usually behind a reverse proxy that checks a bearer token.
        headers = {"Authorization": f"Bearer {api_key}"} if api_key else None
        self._client = ollama.Client(host=host, headers=headers, timeout=timeout)
        self._models_cache: tuple[float, list[str]] | None = None

    def list_models(self) -> list[str]:
        info = self._client.list()
        models = []
        for item in getattr(info, "models", []):
            name = getattr(item, "model", None) or getattr(item, "name", None)
            if name:
                models.append(name)
        self._models_cache = (time.monotonic(), models)
        return models

    def cached_models(self) -> list[str]:
        """Installed models, re-queried at most every MODELS_CACHE_TTL seconds."""
        if self._models_cache and time.monotonic() - self._models_cache[0] < MODELS_CACHE_TTL:
            return list(self._models_cache[1])
        return self.list_models()

    def chat(self, model: str, messages: list[dict]) -> str:
        response = self._client.chat(model=model, messages=messages)
        return response.message.content

    def chat_stream(self, model: str, messages: list[dict]) -> Iterator[str]:
        for chunk in self._client.chat(model=model, messages=messages, stream=True):
            content = chunk.message.content
            if content:
                yield content


_client: LLMClient | None = None


def get_llm_client() -> LLMClient:
    global _client
    if _client is None:
        settings = get_settings()
        _client = LLMClient(settings.ollama_host, settings.ollama_api_key, settings.ollama_timeout)
    return _client
