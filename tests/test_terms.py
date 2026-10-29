from app.data.terminology import TERMINOLOGY, resolve_domain


def test_terms_for_domain(client):
    data = client.get("/api/terms", params={"domain": "physique"}).json()
    assert data["domain"] == "physique"
    assert data["count"] == len(TERMINOLOGY["physique"])
    assert all(t["domain"] == "physique" for t in data["terms"])


def test_terms_search_within_domain(client):
    data = client.get("/api/terms", params={"domain": "physique", "q": "vector"}).json()
    assert data["count"] == 1
    assert data["terms"][0]["en"] == "vector"


def test_terms_alias_and_unknown_domain_fallback(client):
    assert client.get("/api/terms", params={"domain": "sante"}).json()["domain"] == "medecine"
    assert client.get("/api/terms", params={"domain": "inconnu"}).json()["domain"] == "pedagogie"


def test_all_terms_search(client):
    everything = client.get("/api/terms/all").json()
    assert everything["count"] == sum(len(v) for v in TERMINOLOGY.values())
    assert client.get("/api/terms/all", params={"q": "equation"}).json()["count"] >= 1


def test_every_domain_has_a_glossary():
    from app.services.agents import DOMAINS

    for domain in DOMAINS:
        assert resolve_domain(domain) == domain
        assert TERMINOLOGY[domain]
