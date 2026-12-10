import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.services import content, disciplines
from app.api.deps import fresh_state
from app.api.routers import admin, admin_content, admin_platform, auth, calendar, catalog, chat, contact, coordination, courses, diagnostic, health, live, me, messages, notifications, organizations, path, payments, terms, writing
from app.core.config import get_settings
from app.core.observability import RequestContextMiddleware, configure_logging
from app.db import init_db, session_scope
from app.services.privacy import purge_expired

# Paths never handled by the single-page app fallback.
RESERVED_PREFIXES = ("api/", "static/", "assets/", "docs", "redoc", "openapi.json", "legacy", "healthz", "readyz")

logger = logging.getLogger("teachinenglish.app")


def run_purge() -> None:
    with session_scope() as session:
        counts = purge_expired(session)
    if any(counts.values()):
        logger.info("Purge de conservation : %s", counts)


async def purge_periodically(interval_hours: float) -> None:
    """Retention policy, applied at start-up and then every `interval_hours`."""
    while True:
        try:
            await asyncio.to_thread(run_purge)
        except Exception:
            logger.exception("Échec de la purge de conservation")
        await asyncio.sleep(interval_hours * 3600)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    configure_logging(settings)
    init_db()
    content.reset_cache()
    with session_scope() as session:
        content.reload_catalog(session)
        disciplines.refresh(session)
    task = asyncio.create_task(purge_periodically(settings.purge_interval_hours)) if settings.purge_interval_hours > 0 else None
    logger.info("TeachInEnglish %s démarré", settings.app_version)
    yield
    if task:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        description="Anglais pédagogique et académique (FR ↔ EN) pour l’enseignement supérieur, IA locale via Ollama.",
        version=settings.app_version,
        lifespan=lifespan,
    )

    app.add_middleware(RequestContextMiddleware)
    app.mount("/static", StaticFiles(directory=settings.static_dir), name="static")

    app.include_router(health.probes)
    for module in (health, catalog, terms, chat, auth, me, diagnostic, organizations, admin, contact, courses, messages, calendar, path, writing, admin_content, admin_platform, notifications, coordination, live, payments):
        app.include_router(module.router, dependencies=[Depends(fresh_state)])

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
