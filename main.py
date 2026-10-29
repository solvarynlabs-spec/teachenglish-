"""Point d’entrée historique : `uvicorn main:app` reste valable.

Le code vit désormais dans le package `app/` (voir app/main.py).
"""
from app.main import app, create_app  # noqa: F401
