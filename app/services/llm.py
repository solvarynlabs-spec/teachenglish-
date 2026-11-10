"""LLM clients injected into routes as a dependency: Ollama (local / GPU server) or an OpenAI-compatible API
(Groq, OpenRouter…). Both expose the same methods: list_models, cached_models, chat, chat_stream."""
import json
import time
from collections.abc import Iterator

import httpx
import ollama

from app.core.config import get_settings

MODELS_CACHE_TTL = 30.0
NON_CHAT_MODELS = ("whisper", "orpheus", "guard", "tts", "embed", "playai")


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


class OpenAICompatibleClient:
    """Chat Completions API (Groq, OpenRouter, OpenAI…): the texts go to that provider."""

    def __init__(self, base_url: str, api_key: str | None, timeout: float | None = None):
        headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
        self._http = httpx.Client(base_url=base_url, headers=headers, timeout=timeout or 120)
        self._models_cache: tuple[float, list[str]] | None = None

    def list_models(self) -> list[str]:
        response = self._http.get("/models")
        response.raise_for_status()
        # Only chat models: the provider also lists speech (whisper, orpheus…), moderation (guard) and embedding models.
        models = sorted(
            item["id"]
            for item in response.json().get("data", [])
            if item.get("id") and not any(word in item["id"].lower() for word in NON_CHAT_MODELS)
        )
        self._models_cache = (time.monotonic(), models)
        return models

    def cached_models(self) -> list[str]:
        if self._models_cache and time.monotonic() - self._models_cache[0] < MODELS_CACHE_TTL:
            return list(self._models_cache[1])
        return self.list_models()

    def chat(self, model: str, messages: list[dict]) -> str:
        response = self._http.post("/chat/completions", json={"model": model, "messages": messages})
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"] or ""

    def chat_stream(self, model: str, messages: list[dict]) -> Iterator[str]:
        body = {"model": model, "messages": messages, "stream": True}
        with self._http.stream("POST", "/chat/completions", json=body) as response:
            response.raise_for_status()
            for line in response.iter_lines():
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                choices = json.loads(data).get("choices") or [{}]
                content = (choices[0].get("delta") or {}).get("content")
                if content:
                    yield content


def provider_info() -> dict:
    """Où tourne l’IA, pour l’informer honnêtement aux utilisateurs (politique de confidentialité)."""
    settings = get_settings()
    if settings.llm_provider in ("openai", "groq"):
        host = httpx.URL(settings.llm_base_url).host
        name = {"api.groq.com": "Groq", "openrouter.ai": "OpenRouter", "api.openai.com": "OpenAI"}.get(host, host)
        return {"ai_provider": "external", "ai_provider_name": name}
    return {"ai_provider": "self_hosted", "ai_provider_name": "Ollama"}


_client: LLMClient | OpenAICompatibleClient | None = None


def get_llm_client() -> LLMClient | OpenAICompatibleClient:
    global _client
    if _client is None:
        settings = get_settings()
        if settings.llm_provider in ("openai", "groq"):
            _client = OpenAICompatibleClient(settings.llm_base_url, settings.llm_api_key, settings.ollama_timeout)
        else:
            _client = LLMClient(settings.ollama_host, settings.ollama_api_key, settings.ollama_timeout)
    return _client
