from typing import Literal
import re
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _normalize_email(value: str) -> str:
    value = value.strip().lower()
    if not EMAIL_RE.match(value):
        raise ValueError("Adresse e-mail invalide.")
    return value


class RegisterRequest(BaseModel):
    email: str = Field(..., max_length=254)
    password: str = Field(..., min_length=8, max_length=128)
    display_name: str = Field(default="", max_length=80)
    accept_terms: bool = Field(..., description="Acceptation des conditions d'utilisation et de la politique de confidentialité")
    signup_role: Literal["etudiant", "professeur", "administrateur"] = "etudiant"

    _email = field_validator("email")(_normalize_email)

    @field_validator("display_name")
    @classmethod
    def _strip_name(cls, value: str) -> str:
        return value.strip()


class LoginRequest(BaseModel):
    email: str = Field(..., max_length=254)
    password: str = Field(..., min_length=1, max_length=128)

    _email = field_validator("email")(_normalize_email)


class EmailRequest(BaseModel):
    email: str = Field(..., max_length=254)

    _email = field_validator("email")(_normalize_email)


class TokenRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=200)


class ResetPasswordRequest(TokenRequest):
    password: str = Field(..., min_length=8, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserOut(BaseModel):
    id: int
    email: str
    display_name: str
    created_at: datetime
    email_verified: bool
    is_admin: bool
    role: str
    plan: str
