from app.services.agents import AGENTS, AUDIENCES, DOMAINS


def test_home_serves_index(client):
    response = client.get("/")
    assert response.status_code == 200
    assert "TeachInEnglish" in response.text


def test_static_files_are_served(client):
    for path in ("/static/app.js", "/static/journey.js", "/static/avatar3d.js", "/static/styles.css"):
        assert client.get(path).status_code == 200, path


def test_list_agents(client):
    data = client.get("/api/agents").json()
    assert [a["id"] for a in data] == list(AGENTS)
    assert all({"id", "name", "description"} <= a.keys() for a in data)


def test_list_domains_and_audiences(client):
    assert [d["id"] for d in client.get("/api/domains").json()] == list(DOMAINS)
    assert [a["id"] for a in client.get("/api/audiences").json()] == list(AUDIENCES)
