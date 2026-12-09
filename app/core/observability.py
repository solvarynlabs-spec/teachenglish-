"""Logging, request tracing and security headers."""
from __future__ import annotations

import json
import logging
import sys
import time
import uuid
from collections import deque
from datetime import datetime, timezone
from contextvars import ContextVar

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from app.core.config import Settings

request_id_var: ContextVar[str] = ContextVar("request_id", default="-")

# Recent server errors (5xx), shown to administrators (SRS §4.13 "Error monitoring"). Per process, in memory.
RECENT_ERRORS: deque = deque(maxlen=100)
ERROR_COUNTS = {"total": 0}
access_logger = logging.getLogger("teachinenglish.access")

# The React app, the legacy page and the Sketchfab avatar; /docs keeps FastAPI's own CDN assets.
CONTENT_SECURITY_POLICY = "; ".join(
    [
        "default-src 'self'",
        "script-src 'self' https://static.sketchfab.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data:",
        "frame-src https://sketchfab.com",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
    ]
)
NO_CSP_PREFIXES = ("/docs", "/redoc")


class JsonFormatter(logging.Formatter):
    """One JSON object per line (for Loki, CloudWatch, Datadog…)."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "time": self.formatTime(record, "%Y-%m-%dT%H:%M:%S%z"),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": request_id_var.get(),
        }
        for key in ("method", "path", "status", "duration_ms", "client"):
            if hasattr(record, key):
                payload[key] = getattr(record, key)
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


class TextFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        record.request_id = request_id_var.get()
        return super().format(record)


def configure_logging(settings: Settings) -> None:
    handler = logging.StreamHandler(sys.stdout)
    if settings.log_format == "json":
        handler.setFormatter(JsonFormatter())
    else:
        handler.setFormatter(TextFormatter("%(asctime)s %(levelname)-7s [%(request_id)s] %(name)s: %(message)s"))
    app_logger = logging.getLogger("teachinenglish")
    app_logger.handlers[:] = [handler]
    app_logger.setLevel(settings.log_level)
    app_logger.propagate = False


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Request id (X-Request-ID), one access-log line per API request, security headers."""

    async def dispatch(self, request: Request, call_next):
        incoming = request.headers.get("x-request-id", "")
        request_id = incoming if 0 < len(incoming) <= 64 and incoming.isprintable() else uuid.uuid4().hex[:16]
        token = request_id_var.set(request_id)
        started = time.perf_counter()
        status = 500
        error_type = None
        try:
            response = await call_next(request)
            status = response.status_code
        except Exception as exc:
            error_type = type(exc).__name__
            raise
        finally:
            if status >= 500:
                ERROR_COUNTS["total"] += 1
                RECENT_ERRORS.appendleft(
                    {
                        "at": datetime.now(timezone.utc).isoformat(),
                        "method": request.method,
                        "path": request.url.path,
                        "status": status,
                        "request_id": request_id,
                        "error": error_type,
                    }
                )
            duration_ms = round((time.perf_counter() - started) * 1000, 1)
            path = request.url.path
            # Static files would drown the log; the query string is left out (it can carry tokens).
            if path.startswith("/api/") or status >= 500:
                access_logger.info(
                    "%s %s %s %.1fms",
                    request.method,
                    path,
                    status,
                    duration_ms,
                    extra={"method": request.method, "path": path, "status": status, "duration_ms": duration_ms},
                )
            request_id_var.reset(token)

        response.headers["X-Request-ID"] = request_id
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(self), display-capture=(self), geolocation=(), microphone=(self)")
        if not path.startswith(NO_CSP_PREFIXES):
            response.headers.setdefault("Content-Security-Policy", CONTENT_SECURITY_POLICY)
            response.headers.setdefault("X-Frame-Options", "DENY")
        return response
