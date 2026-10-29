"""Compatibilité : les glossaires sont définis dans app/data/terminology.py."""
from app.data.terminology import (  # noqa: F401
    DOMAIN_ALIASES,
    TERMINOLOGY,
    format_glossary_for_prompt,
    get_terms,
    resolve_domain,
    search_terms,
)
