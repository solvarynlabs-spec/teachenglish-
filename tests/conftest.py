import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app
from app.services.llm import get_llm_client


class FakeLLM:
    def __init__(self, models=None, reply="Fake reply.", fail_list=False, fail_chat=False):
        self.models = ["qwen2.5:7b", "llama3.2:3b"] if models is None else models
        self.reply = reply
        self.fail_list = fail_list
        self.fail_chat = fail_chat
        self.calls = []

    def list_models(self):
        if self.fail_list:
            raise ConnectionError("ollama down")
        return list(self.models)

    def chat(self, model, messages):
        if self.fail_chat:
            raise ConnectionError("ollama down")
        self.calls.append({"model": model, "messages": messages})
        return self.reply


@pytest.fixture(autouse=True)
def isolated_db(tmp_path, monkeypatch):
    monkeypatch.setenv("TIE_DB_PATH", str(tmp_path / "test.db"))
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def fake_llm():
    return FakeLLM()


@pytest.fixture
def client(fake_llm):
    app = create_app()
    app.dependency_overrides[get_llm_client] = lambda: fake_llm
    with TestClient(app) as test_client:
        yield test_client
