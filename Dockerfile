# syntax=docker/dockerfile:1

# ---------- 1. Frontend React (build statique) ----------
FROM node:22-alpine AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---------- 2. Application Python ----------
FROM python:3.13-slim AS app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    TIE_LOG_FORMAT=json \
    TIE_DB_PATH=/data/teachinenglish.db

WORKDIR /app

COPY requirements.txt ./
RUN pip install -r requirements.txt

COPY app/ app/
COPY migrations/ migrations/
COPY static/ static/
COPY alembic.ini main.py agents.py database.py terminology.py ./
COPY --from=frontend /build/dist frontend/dist

# Utilisateur sans privilèges ; /data sert à SQLite si aucune base PostgreSQL n'est configurée.
RUN useradd --create-home --uid 10001 teachinenglish \
    && mkdir -p /data && chown teachinenglish:teachinenglish /data
USER teachinenglish

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/healthz', timeout=4).status == 200 else 1)"

# Un seul processus : les limites en mémoire (tentatives de connexion, quota invité) restent cohérentes.
# --proxy-headers : l'adresse IP du visiteur vient du reverse proxy (Caddy), seul à pouvoir joindre ce port.
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers", "--forwarded-allow-ips", "*"]
