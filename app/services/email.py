"""Outgoing e-mail through any SMTP provider (Brevo, Mailgun, Gmail…).

Without TIE_SMTP_HOST, messages are written to the application log instead of being sent,
and kept in OUTBOX (useful in development and in tests).
"""
import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.core.config import get_settings

logger = logging.getLogger("teachinenglish.email")

OUTBOX: list[EmailMessage] = []
OUTBOX_LIMIT = 50


def build_message(to: str, subject: str, body: str) -> EmailMessage:
    message = EmailMessage()
    message["From"] = get_settings().smtp_from
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)
    return message


def send_email(to: str, subject: str, body: str) -> None:
    """Send now (call it from a BackgroundTask so requests do not wait on SMTP)."""
    settings = get_settings()
    message = build_message(to, subject, body)

    if not settings.smtp_host:
        OUTBOX.append(message)
        del OUTBOX[:-OUTBOX_LIMIT]
        logger.warning("E-mail non envoyé (TIE_SMTP_HOST absent) → %s | %s\n%s", to, subject, body)
        return

    try:
        if settings.smtp_ssl:
            server = smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, context=ssl.create_default_context(), timeout=20)
        else:
            server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20)
        with server:
            if settings.smtp_starttls and not settings.smtp_ssl:
                server.starttls(context=ssl.create_default_context())
            if settings.smtp_user:
                server.login(settings.smtp_user, settings.smtp_password or "")
            server.send_message(message)
    except Exception:  # an e-mail failure must never break the request that triggered it
        logger.exception("Échec d'envoi de l'e-mail à %s (%s)", to, subject)


def _signature() -> str:
    return "\n\n—\nTeachInEnglish · anglais pédagogique et académique\n(message automatique, merci de ne pas répondre)"


def verification_email(name: str, link: str) -> tuple[str, str]:
    return (
        "Confirmez votre adresse e-mail — TeachInEnglish",
        f"Bonjour {name},\n\n"
        "Merci d'avoir créé votre compte TeachInEnglish. Pour confirmer votre adresse e-mail, ouvrez ce lien :\n\n"
        f"{link}\n\n"
        "Le lien est valable 48 heures. Si vous n'êtes pas à l'origine de cette inscription, ignorez ce message."
        + _signature(),
    )


def reset_email(name: str, link: str) -> tuple[str, str]:
    return (
        "Réinitialisation de votre mot de passe — TeachInEnglish",
        f"Bonjour {name},\n\n"
        "Une réinitialisation du mot de passe a été demandée pour votre compte. Pour choisir un nouveau mot de passe :\n\n"
        f"{link}\n\n"
        "Le lien est valable 1 heure et ne fonctionne qu'une fois. "
        "Si vous n'avez rien demandé, ignorez ce message : votre mot de passe reste inchangé."
        + _signature(),
    )
