from datetime import datetime, timedelta, timezone

import pytest

from app.core.config import get_settings
from app.services import payments
from tests.conftest import register

ACCOUNT = "GDFA27CUGRTLQJLTYQNMS3E5QDTHGUOCHWO5JK34OVQKOHWPRM5ITDSA"


class FakeSofizPay:
    def __init__(self):
        self.calls = []
        self.order_status = 0
        self.amount = "3500.00"
        self.account = ACCOUNT

    def __call__(self, url, params):
        self.calls.append((url, dict(params)))
        if url.endswith("make-cib-transaction/"):
            return {"success": True, "transaction_id": "tx-1", "cib_transaction_id": "2517039448", "payment_url": "https://cib.satim.dz/pay?mdOrder=1"}
        return {"order_number": params["order_number"], "orderStatus": self.order_status, "destination_account": self.account, "Amount": self.amount}


@pytest.fixture
def sofizpay(monkeypatch):
    monkeypatch.setenv("TIE_SOFIZPAY_ACCOUNT", ACCOUNT)
    get_settings.cache_clear()
    fake = FakeSofizPay()
    monkeypatch.setattr(payments, "_http_get", fake)
    return fake


def _checkout(client, kind="premium"):
    res = client.post("/api/payments/checkout", json={"kind": kind, "full_name": "Dr. Benali", "phone": "0555 12 34 56"})
    assert res.status_code == 200, res.text
    return res.json()["payment_url"]


def _token(sofizpay):
    create = [p for u, p in sofizpay.calls if u.endswith("make-cib-transaction/")][-1]
    return create["return_url"].split("ref=")[1]


def test_disabled_without_account(client, monkeypatch):
    monkeypatch.delenv("TIE_SOFIZPAY_ACCOUNT", raising=False)
    get_settings.cache_clear()
    assert client.get("/api/payments/config").json()["enabled"] is False
    register(client)
    res = client.post("/api/payments/checkout", json={"kind": "premium", "full_name": "Dr. Benali", "phone": "0555123456"})
    assert res.status_code == 400


def test_checkout_requires_login(client, sofizpay):
    res = client.post("/api/payments/checkout", json={"kind": "premium", "full_name": "X Y", "phone": "0555123456"})
    assert res.status_code == 401


def test_checkout_sends_merchant_account_and_price(client, sofizpay):
    register(client)
    assert _checkout(client) == "https://cib.satim.dz/pay?mdOrder=1"
    url, params = sofizpay.calls[0]
    assert url == "https://sofizpay.com/make-cib-transaction/"
    assert params["account"] == ACCOUNT and params["amount"] == 3500
    assert params["phone"] == "+213555123456" and params["redirect"] == "no"
    assert params["email"] == "prof@univ.dz"


def test_unpaid_order_does_not_activate(client, sofizpay):
    register(client)
    _checkout(client)
    res = client.get(f"/api/payments/status/{_token(sofizpay)}")
    assert res.json()["status"] == "pending"
    assert client.get("/api/me/usage").json()["plan"] == "free"


def test_paid_order_activates_premium_for_30_days(client, sofizpay):
    register(client)
    _checkout(client)
    sofizpay.order_status = 2
    body = client.get(f"/api/payments/status/{_token(sofizpay)}").json()
    assert body["status"] == "paid"
    expires = datetime.fromisoformat(body["plan_expires_at"].replace("Z", "+00:00"))
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    assert timedelta(days=29) < expires - datetime.now(timezone.utc) <= timedelta(days=30)
    usage = client.get("/api/me/usage").json()
    assert usage["plan"] == "pro" and usage["limit"] == 300


def test_wrong_amount_or_account_is_rejected(client, sofizpay):
    register(client)
    _checkout(client)
    sofizpay.order_status = 2
    sofizpay.amount = "100.00"
    assert client.get(f"/api/payments/status/{_token(sofizpay)}").json()["status"] == "pending"
    sofizpay.amount, sofizpay.account = "3500.00", "GOTHERACCOUNT"
    assert client.get(f"/api/payments/status/{_token(sofizpay)}").json()["status"] == "pending"


def test_webhook_rechecks_with_sofizpay(client, other_client, sofizpay):
    register(client)
    _checkout(client)
    token = _token(sofizpay)
    sofizpay.order_status = 2
    assert other_client.post(f"/api/payments/webhook?token={token}", json={"payment_status": "success"}).status_code == 200
    assert client.get("/api/me/usage").json()["plan"] == "pro"


def test_other_user_cannot_read_payment(client, other_client, sofizpay):
    register(client)
    _checkout(client)
    register(other_client, email="autre@univ.dz")
    assert other_client.get(f"/api/payments/status/{_token(sofizpay)}").status_code == 404
