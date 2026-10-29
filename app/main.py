from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.routers import auth, catalog, chat, health, me, terms
from app.core.config import get_settings
from app.db import init_db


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

    @app.get("/")
    def home():
        return FileResponse(settings.static_dir / "index.html")

    for module in (health, catalog, terms, chat, auth, me):
        app.include_router(module.router)

    return app


app = create_app()
