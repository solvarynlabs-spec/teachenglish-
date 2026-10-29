import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app


@pytest.fixture
def spa_client(tmp_path, monkeypatch):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><div id='root'>SPA</div>", encoding="utf-8")
    (dist / "assets" / "app-123.js").write_text("console.log('app')", encoding="utf-8")
    (dist / "favicon.svg").write_text("<svg/>", encoding="utf-8")
    monkeypatch.setenv("TIE_FRONTEND_DIST", str(dist))
    get_settings.cache_clear()
    with TestClient(create_app()) as client:
        yield client


def test_spa_routes_serve_index(spa_client):
    for path in ("/", "/formation", "/diagnostic/resultat"):
        response = spa_client.get(path)
        assert response.status_code == 200 and "SPA" in response.text, path


def test_spa_serves_built_files(spa_client):
    assert spa_client.get("/assets/app-123.js").text == "console.log('app')"
    assert spa_client.get("/favicon.svg").text == "<svg/>"


def test_spa_does_not_shadow_api_or_static(spa_client):
    assert spa_client.get("/api/agents").status_code == 200
    assert spa_client.get("/api/nope").status_code == 404
    assert spa_client.get("/static/app.js").status_code == 200
    assert spa_client.get("/openapi.json").status_code == 200
    assert spa_client.get("/assets/missing.js").status_code == 404


def test_spa_blocks_path_traversal(spa_client):
    response = spa_client.get("/..%2F..%2Fpyproject.toml")
    assert "SPA" in response.text or response.status_code == 404


def test_legacy_frontend_still_available(spa_client):
    response = spa_client.get("/legacy")
    assert response.status_code == 200 and "journey.js" in response.text


def test_without_build_root_serves_legacy(client):
    assert "journey.js" in client.get("/").text
