def test_health_ok(client):
    data = client.get("/api/health").json()
    assert data["status"] == "ok"
    assert data["model_available"] is True


def test_health_when_ollama_down(client, fake_llm):
    fake_llm.fail_list = True
    data = client.get("/api/health").json()
    assert data["status"] == "error"
    assert data["ollama"] == "unreachable"


def test_models(client):
    data = client.get("/api/models").json()
    assert data["default"] == "qwen2.5:7b"
    assert [m["id"] for m in data["models"]] == ["qwen2.5:7b", "llama3.2:3b"]


def test_models_when_ollama_down(client, fake_llm):
    fake_llm.fail_list = True
    assert client.get("/api/models").status_code == 503


def test_default_model_from_env(client, monkeypatch):
    from app.core.config import get_settings

    monkeypatch.setenv("TIE_DEFAULT_MODEL", "llama3.2:3b")
    get_settings.cache_clear()
    assert client.get("/api/models").json()["default"] == "llama3.2:3b"
