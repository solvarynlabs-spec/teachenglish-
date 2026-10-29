from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_optional_user
from app.data.terminology import get_terms, resolve_domain, search_terms
from app.db import get_db
from app.models import User
from app.services.agents import DOMAINS
from app.services.organizations import terms_for_user

router = APIRouter(prefix="/api")


@router.get("/terms")
def list_terms(
    domain: str = "pedagogie",
    q: str | None = None,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db, scope="function"),
):
    """Built-in glossary of a discipline, plus the institution's own terms for members."""
    domain_key = resolve_domain(domain.strip().lower())
    if domain_key not in DOMAINS:
        raise HTTPException(status_code=400, detail="domain inconnu. Utilisez GET /api/domains.")
    extra = terms_for_user(db, user)
    if q and q.strip():
        items = search_terms(q.strip(), domain_key, extra)
    else:
        own = [t for t in extra if t["domain"] == domain_key]
        items = own + [{"domain": domain_key, **term} for term in get_terms(domain_key)]
    return {
        "domain": domain_key,
        "domain_label": DOMAINS[domain_key],
        "count": len(items),
        "terms": items,
    }


@router.get("/terms/all")
def list_all_terms(q: str | None = None, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db, scope="function")):
    items = search_terms(q or "", extra=terms_for_user(db, user))
    return {"count": len(items), "terms": items}
