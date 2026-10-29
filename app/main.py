from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.routers import admin, auth, catalog, chat, diagnostic, health, me, organizations, terms
from app.core.config import get_settings
from app.db import init_db

# Paths never handled by the single-page app fallback.
RESERVED_PREFIXES = ("api/", "static/", "assets/", "docs", "redoc", "openapi.json", "legacy")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        description="Anglais pédagogique et académique (FR ↔ EN) pour l’enseignement supérieur, IA locale via Ollama.",
        version=settings.app_version,
        lifespan=lifespan,
    )

    app.mount("/static", StaticFiles(directory=settings.static_dir), name="static")

    for module in (health, catalog, terms, chat, auth, me, diagnostic, organizations, admin):
        app.include_router(module.router)

    legacy_index = settings.static_dir / "index.html"

    @app.get("/legacy", include_in_schema=False)
    def legacy_home():
        """Previous vanilla-JS frontend, kept for reference."""
        return FileResponse(legacy_index)

    dist = settings.frontend_dist
    if (dist / "index.html").is_file():
        # React build (frontend/dist): hashed assets + client-side routing fallback.
        if (dist / "assets").is_dir():
            app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

        @app.get("/{path:path}", include_in_schema=False)
        def spa(path: str):
            if path.startswith(RESERVED_PREFIXES):
                raise HTTPException(status_code=404)
            candidate = (dist / path).resolve()
            if path and candidate.is_file() and candidate.is_relative_to(dist.resolve()):
                return FileResponse(candidate)
            return FileResponse(dist / "index.html", headers={"Cache-Control": "no-cache"})
    else:
        @app.get("/", include_in_schema=False)
        def home():
            return FileResponse(legacy_index)

    return app


app = create_app()
