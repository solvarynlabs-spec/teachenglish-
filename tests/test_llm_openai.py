"""Fournisseur d'IA compatible OpenAI (Groq…) : l'API est simulée avec httpx.MockTransport."""

import json

import httpx
import pytest

from app.core.config import get_settings
from app.services import llm


def make_client(handler) -> llm.OpenAICompatibleClient:
    client = llm.OpenAICompatibleClient("https://api.groq.test/openai/v1", "gsk_test")
    client._http = httpx.Client(
        base_url="https://api.groq.test/openai/v1",
        headers={"Authorization": "Bearer gsk_test"},
        transport=httpx.MockTransport(handler),
    )
    return client


def test_list_models_and_auth_header():
    def handler(request: httpx.Request):
        assert request.headers["authorization"] == "Bearer gsk_test"
        assert request.url.path == "/openai/v1/models"
        return httpx.Response(200, json={"data": [
            {"id": "llama-3.3-70b-versatile"}, {"id": "qwen/qwen3-32b"},
            {"id": "whisper-large-v3"}, {"id": "meta-llama/llama-prompt-guard-2-22m"},
        ]})

    client = make_client(handler)
    assert client.list_models() == ["llama-3.3-70b-versatile", "qwen/qwen3-32b"]
    assert client.cached_models() == ["llama-3.3-70b-versatile", "qwen/qwen3-32b"]


def test_chat_sends_messages_and_returns_text():
    seen = {}

    def handler(request: httpx.Request):
        seen.update(json.loads(request.content))
        return httpx.Response(200, json={"choices": [{"message": {"role": "assistant", "content": "Hello."}}]})

    client = make_client(handler)
    reply = client.chat("llama-3.3-70b-versatile", [{"role": "user", "content": "Hi"}])
    assert reply == "Hello."
    assert seen == {"model": "llama-3.3-70b-versatile", "messages": [{"role": "user", "content": "Hi"}]}


def test_chat_stream_reads_server_sent_events():
    events = [
        {"choices": [{"delta": {"role": "assistant"}}]},
        {"choices": [{"delta": {"content": "Sign"}}]},
        {"choices": [{"delta": {"content": "posting"}}]},
    ]
    body = "".join(f"data: {json.dumps(e)}\n\n" for e in events) + "data: [DONE]\n\n"

    def handler(request: httpx.Request):
        assert json.loads(request.content)["stream"] is True
        return httpx.Response(200, content=body.encode(), headers={"content-type": "text/event-stream"})

    assert list(make_client(handler).chat_stream("m", [])) == ["Sign", "posting"]


def test_errors_are_raised():
    client = make_client(lambda request: httpx.Response(429, json={"error": {"message": "rate limit"}}))
    with pytest.raises(httpx.HTTPStatusError):
        client.chat("m", [])


def test_provider_selected_from_environment(monkeypatch):
    monkeypatch.setenv("TIE_LLM_PROVIDER", "groq")
    monkeypatch.setenv("TIE_LLM_API_KEY", "gsk_test")
    get_settings.cache_clear()
    monkeypatch.setattr(llm, "_client", None)
    assert isinstance(llm.get_llm_client(), llm.OpenAICompatibleClient)
    monkeypatch.setenv("TIE_LLM_PROVIDER", "ollama")
    get_settings.cache_clear()
    monkeypatch.setattr(llm, "_client", None)
    assert isinstance(llm.get_llm_client(), llm.LLMClient)


def test_public_limits_tell_where_the_ai_runs(monkeypatch):
    from fastapi.testclient import TestClient

    from app.main import create_app

    with TestClient(create_app()) as client:
        assert client.get("/api/limits").json()["ai_provider"] == "self_hosted"
    monkeypatch.setenv("TIE_LLM_PROVIDER", "groq")
    get_settings.cache_clear()
    with TestClient(create_app()) as client:
        data = client.get("/api/limits").json()
    assert data["ai_provider"] == "external"
    assert data["ai_provider_name"] == "Groq"


@pytest.mark.parametrize(
    "given, expected",
    [
        ("postgresql://u:p@ep-x.eu-central-1.aws.neon.tech/neondb?sslmode=require",
         "postgresql+psycopg://u:p@ep-x.eu-central-1.aws.neon.tech/neondb?sslmode=require"),
        ("postgres://u:p@host/db", "postgresql+psycopg://u:p@host/db"),
        ("postgresql+psycopg://u:p@host/db", "postgresql+psycopg://u:p@host/db"),
        ("  postgresql://u:p@host/db \n", "postgresql+psycopg://u:p@host/db"),
        ("", None),
        (None, None),
    ],
)
def test_database_url_from_neon_is_accepted_as_given(given, expected):
    from app.core.config import normalize_database_url

    assert normalize_database_url(given) == expected
