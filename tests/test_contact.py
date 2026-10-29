from app.services.email import OUTBOX

FORM = {
    "name": "Pr. Amina K.",
    "email": "Amina@Univ.dz",
    "organization": "Université de Béjaïa",
    "topic": "universite",
    "message": "Nous souhaitons un devis pour 200 enseignants.",
}


def test_contact_form_sends_email(client, monkeypatch):
    monkeypatch.setenv("TIE_CONTACT_EMAIL", "commercial@teachinenglish.test")
    from app.core.config import get_settings

    get_settings.cache_clear()
    response = client.post("/api/contact", json=FORM)
    assert response.status_code == 202
    message = OUTBOX[-1]
    assert message["To"] == "commercial@teachinenglish.test"
    assert "Contrat université" in message["Subject"]
    body = message.get_content()
    assert "amina@univ.dz" in body and "200 enseignants" in body


def test_contact_validation_and_rate_limit(client):
    assert client.post("/api/contact", json={**FORM, "email": "invalide"}).status_code == 422
    assert client.post("/api/contact", json={**FORM, "message": "court"}).status_code == 422
    assert client.post("/api/contact", json={**FORM, "topic": "spam"}).status_code == 422
    for _ in range(5):
        assert client.post("/api/contact", json=FORM).status_code == 202
    assert client.post("/api/contact", json=FORM).status_code == 429
