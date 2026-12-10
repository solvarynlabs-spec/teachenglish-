"""Paiement en ligne par carte CIB / Edahabia via SofizPay (https://docs.sofizpay.com).

1. `start_checkout` crée la transaction chez SofizPay et renvoie l'adresse de la page de paiement SATIM.
2. Au retour du client (ou à la notification webhook), `confirm` interroge SofizPay
   (cib-transaction-check) : seul `orderStatus == 2`, sur notre compte marchand et pour le bon montant,
   active la formule. Le retour navigateur n'est jamais cru sur parole.
"""
from __future__ import annotations

import logging
import re
import secrets
from datetime import datetime, timedelta, timezone

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Payment, User
from app.services.email import send_email

logger = logging.getLogger("teachinenglish.payments")

# Offres payables en ligne (prix en dinars, identiques à la page Tarifs)
OFFERS: dict[str, dict] = {
    "premium": {"label": "Premium (1 mois)", "amount": 3500, "days": 30},
    "seance": {"label": "Séance individuelle avec un expert", "amount": 5000, "days": 0},
}
PAID_STATUS = 2  # orderStatus SofizPay / SATIM : paiement accepté


class PaymentError(Exception):
    pass


def _base() -> str:
    return "https://sofizpay.com/sandbox/" if get_settings().sofizpay_sandbox else "https://sofizpay.com/"


def enabled() -> bool:
    return bool(get_settings().sofizpay_account)


def _http_get(url: str, params: dict) -> dict:
    with httpx.Client(timeout=25, follow_redirects=True) as client:
        res = client.get(url, params=params)
    try:
        return res.json()
    except ValueError as exc:
        raise PaymentError("Réponse inattendue du service de paiement.") from exc


def clean_phone(phone: str) -> str:
    digits = re.sub(r"[^\d+]", "", phone or "")
    if digits.startswith("0") and len(digits) == 10:
        digits = "+213" + digits[1:]
    if not re.fullmatch(r"\+?\d{9,15}", digits):
        raise PaymentError("Numéro de téléphone invalide.")
    return digits


def start_checkout(db: Session, user: User, kind: str, full_name: str, phone: str) -> str:
    settings = get_settings()
    if not enabled():
        raise PaymentError("Le paiement en ligne n'est pas encore activé.")
    offer = OFFERS.get(kind)
    if offer is None:
        raise PaymentError("Offre inconnue.")
    payment = Payment(user_id=user.id, kind=kind, amount=offer["amount"], token=secrets.token_urlsafe(24))
    db.add(payment)
    db.flush()
    params = {
        "account": settings.sofizpay_account,
        "amount": offer["amount"],
        "full_name": full_name.strip()[:120],
        "phone": clean_phone(phone),
        "email": user.email,
        "return_url": f"{settings.public_url}/paiement/retour?ref={payment.token}",
        "webhook_url": f"{settings.public_url}/api/payments/webhook?token={payment.token}",
        "memo": f"TIE {kind} {payment.id}"[:28],
        "language": "fr",
        "redirect": "no",
    }
    try:
        data = _http_get(_base() + "make-cib-transaction/", params)
    except httpx.HTTPError as exc:
        logger.warning("SofizPay injoignable : %s", exc)
        raise PaymentError("Le service de paiement est injoignable, réessayez dans un instant.") from exc
    if not data.get("success") or not data.get("payment_url"):
        logger.warning("SofizPay a refusé la transaction : %s", data)
        raise PaymentError(data.get("message") or data.get("error") or "Le paiement n'a pas pu être créé.")
    payment.transaction_id = str(data.get("transaction_id") or "")[:64] or None
    payment.order_number = str(data.get("cib_transaction_id") or "")[:64] or None
    return data["payment_url"]


def _is_paid(payment: Payment) -> bool:
    if not payment.order_number:
        return False
    data = _http_get(_base() + "cib-transaction-check/", {"order_number": payment.order_number})
    try:
        status = int(data.get("orderStatus"))
        amount = float(data.get("Amount") or 0)
    except (TypeError, ValueError):
        return False
    account_ok = data.get("destination_account") in (None, get_settings().sofizpay_account)
    return status == PAID_STATUS and account_ok and amount + 0.01 >= payment.amount


def _activate(db: Session, payment: Payment) -> None:
    now = datetime.now(timezone.utc)
    payment.status, payment.paid_at = "paid", now
    user = db.get(User, payment.user_id)
    offer = OFFERS[payment.kind]
    if user is not None and offer["days"]:
        current = user.plan_expires_at
        if current is not None and current.tzinfo is None:
            current = current.replace(tzinfo=timezone.utc)
        if user.plan == "pro" and current is None:
            return  # déjà Premium sans échéance (attribué par un administrateur)
        start = current if (user.plan == "pro" and current and current > now) else now
        user.plan, user.plan_expires_at = "pro", start + timedelta(days=offer["days"])
    contact = get_settings().contact_email
    if contact and user is not None:
        send_email(
            contact,
            f"Paiement reçu : {offer['label']} — {payment.amount} DZD",
            f"{user.display_name or user.email} ({user.email}) a payé {payment.amount} DZD par carte "
            f"(SofizPay, commande {payment.order_number}).\nOffre : {offer['label']}.",
        )


def confirm(db: Session, payment: Payment) -> Payment:
    """Interroge SofizPay et active l'offre si le paiement est accepté (idempotent)."""
    if payment.status == "paid":
        return payment
    try:
        paid = _is_paid(payment)
    except (httpx.HTTPError, PaymentError) as exc:
        logger.warning("Vérification SofizPay impossible : %s", exc)
        return payment
    if paid:
        _activate(db, payment)
    return payment
