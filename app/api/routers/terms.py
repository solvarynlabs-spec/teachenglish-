from fastapi import APIRouter, HTTPException

from app.data.terminology import get_terms, resolve_domain, search_terms
from app.services.agents import DOMAINS

router = APIRouter(prefix="/api")


@router.get("/terms")
def list_terms(domain: str = "pedagogie", q: str | None = None):
    domain_key = resolve_domain(domain.strip().lower())
    if domain_key not in DOMAINS:
        raise HTTPException(status_code=400, detail="domain inconnu. Utilisez GET /api/domains.")
    if q and q.strip():
        items = search_terms(q.strip(), domain_key)
    else:
        items = [{"domain": domain_key, **term} for term in get_terms(domain_key)]
    return {
        "domain": domain_key,
        "domain_label": DOMAINS[domain_key],
        "count": len(items),
        "terms": items,
    }


@router.get("/terms/all")
def list_all_terms(q: str | None = None):
    items = search_terms(q or "")
    return {"count": len(items), "terms": items}
