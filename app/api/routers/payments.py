from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import Payment, User
from app.services import payments
from app.services.payments import OFFERS, PaymentError

router = APIRouter(prefix="/api/payments")


class CheckoutIn(BaseModel):
    kind: str = Field(..., pattern="^(premium|seance)$")
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=9, max_length=20)


def _out(payment: Payment, user: User | None = None) -> dict:
    data = {"status": payment.status, "kind": payment.kind, "label": OFFERS[payment.kind]["label"], "amount": payment.amount}
    if user is not None:
        data["plan_expires_at"] = user.plan_expires_at
    return data


@router.get("/config")
def config():
    """Le paiement par carte est-il disponible, et à quels prix."""
    return {"enabled": payments.enabled(), "offers": {k: {"label": v["label"], "amount": v["amount"]} for k, v in OFFERS.items()}}


@router.post("/checkout")
def checkout(body: CheckoutIn, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    """Crée la transaction SofizPay et renvoie l'adresse de la page de paiement CIB / Edahabia."""
    try:
        url = payments.start_checkout(db, user, body.kind, body.full_name, body.phone)
    except PaymentError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"payment_url": url}


@router.get("/status/{ref}")
def status(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db, scope="function")):
    """Au retour de la page de paiement : vérifie auprès de SofizPay et active l'offre si elle est payée."""
    payment = db.scalar(select(Payment).where(Payment.token == ref, Payment.user_id == user.id))
    if payment is None:
        raise HTTPException(status_code=404, detail="Paiement introuvable.")
    payments.confirm(db, payment)
    return _out(payment, user)


@router.post("/webhook")
def webhook(token: str, db: Session = Depends(get_db, scope="function")):
    """Notification SofizPay : on ne croit pas le contenu, on revérifie la commande auprès de SofizPay."""
    payment = db.scalar(select(Payment).where(Payment.token == token))
    if payment is None:
        raise HTTPException(status_code=404, detail="Paiement introuvable.")
    payments.confirm(db, payment)
    return {"ok": True}
