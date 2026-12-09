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


def test_find_terms_in_text_is_accent_insensitive_and_whole_word():
    from app.data.terminology import find_terms_in_text

    assert [t["en"] for t in find_terms_in_text("Explique le terme equation")] == ["equation"]
    assert find_terms_in_text("le champion du monde") == []
    found = find_terms_in_text("cahier des charges et unité")
    assert found[0]["fr"] == "cahier des charges"


def test_reply_language_follows_site_language():
    from app.services.agents import build_system_prompt

    en = build_system_prompt("expliquer", "pedagogie", "professeur", "hello", lang="en")
    fr = build_system_prompt("expliquer", "pedagogie", "professeur", "bonjour", lang="fr")
    assert en.rstrip().endswith("when it helps for a technical term.")
    assert "Rédigez les explications" in fr
    # Le coach d'oral reste en anglais même si le site est en français.
    assert "Rédigez les explications" not in build_system_prompt("speaking", "pedagogie", "professeur", "hi", lang="fr")


def test_alphabet_has_a_term_for_every_letter():
    letters = {t["en"][0].upper() for items in TERMINOLOGY.values() for t in items}
    assert letters == set("ABCDEFGHIJKLMNOPQRSTUVWXYZ")
