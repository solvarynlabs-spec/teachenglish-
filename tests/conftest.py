import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app
from app.services.auth import email_limiter, login_limiter
from app.api.routers.contact import contact_limiter
from app.services.email import OUTBOX
from app.services.plans import guest_counter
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

    def cached_models(self):
        return self.list_models()

    def chat(self, model, messages):
        if self.fail_chat:
            raise ConnectionError("ollama down")
        self.calls.append({"model": model, "messages": messages})
        return self.reply

    def chat_stream(self, model, messages):
        if self.fail_chat:
            raise ConnectionError("ollama down")
        self.calls.append({"model": model, "messages": messages})
        words = self.reply.split(" ")
        for index, word in enumerate(words):
            yield word if index == len(words) - 1 else word + " "


@pytest.fixture(autouse=True)
def isolated_db(tmp_path, monkeypatch):
    monkeypatch.setenv("TIE_DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.setenv("TIE_FRONTEND_DIST", str(tmp_path / "no-build"))  # tests never depend on a local build
    monkeypatch.setenv("TIE_GUEST_DAILY_MESSAGES", "1000")  # quota tests lower it explicitly
    monkeypatch.setenv("TIE_PURGE_INTERVAL_HOURS", "0")  # tests call the purge explicitly
    # The developer's .env (Google credentials, AI provider…) must not leak into the tests.
    for name in (
        "TIE_GOOGLE_CLIENT_ID",
        "TIE_GOOGLE_CLIENT_SECRET",
        "TIE_LLM_PROVIDER",
        "TIE_LLM_BASE_URL",
        "TIE_LLM_API_KEY",
        "TIE_DEFAULT_MODEL",
        "TIE_PUBLIC_URL",
        "TIE_SOFIZPAY_ACCOUNT",
        "TIE_SOFIZPAY_SANDBOX",
    ):
        monkeypatch.delenv(name, raising=False)
    guest_counter.reset()
    email_limiter._failures.clear()
    contact_limiter._failures.clear()
    OUTBOX.clear()
    get_settings.cache_clear()
    login_limiter._failures.clear()
    yield
    get_settings.cache_clear()
    from app.services import content, disciplines

    content.reset_to_code()
    disciplines.reset()


@pytest.fixture
def fake_llm():
    return FakeLLM()


@pytest.fixture
def app(fake_llm):
    application = create_app()
    application.dependency_overrides[get_llm_client] = lambda: fake_llm
    return application


@pytest.fixture
def client(app):
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def other_client(app, client):
    """A second browser (separate cookie jar) on the same app and database."""
    with TestClient(app) as test_client:
        yield test_client


def register(test_client, email="prof@univ.dz", password="motdepasse123", display_name="Dr. Benali", signup_role="etudiant"):
    response = test_client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "display_name": display_name, "accept_terms": True, "signup_role": signup_role},
    )
    assert response.status_code == 201, response.text
    return response.json()
