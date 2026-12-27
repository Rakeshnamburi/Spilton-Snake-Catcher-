import hmac
import json
import logging
import re
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.auth_social import router as auth_social_router
from app.api.messages import router as messages_router
from app.api.routes import router
from app.core.config import get_settings
from app.core.security import csrf_token_for
from app.db.session import SessionLocal
from app.services.request_limits import (
    MediaRequestSizeLimitMiddleware,
    RequestBodyTooLarge,
    media_request_too_large_response,
)

logger = logging.getLogger(__name__)
settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version="0.4.0",
    description=(
        "Shared DEMO-mode API for SPILTON web and mobile clients. "
        "No endpoint performs live rescue dispatch."
    ),
)


def _bootstrap_worker() -> None:
    """Load the directory and seed once, off the request path."""

    import logging

    from sqlalchemy import func, select

    from app.db.session import SessionLocal
    from app.models.entities import State, User

    logger = logging.getLogger(__name__)
    try:
        with SessionLocal() as db:
            states = db.scalar(select(func.count()).select_from(State)) or 0
            users = db.scalar(select(func.count()).select_from(User)) or 0
        if not states:
            logger.info("bootstrap: loading the bundled LGD directory")
            from app.db import load_lgd

            load_lgd.main()
        if not users:
            logger.info("bootstrap: seeding demo data and the owner account")
            from app.db import seed

            seed.seed()
        logger.info("bootstrap: finished")
    except Exception:  # pragma: no cover - startup must never crash the app
        logger.exception("bootstrap: failed")


@app.on_event("startup")
def _bootstrap_on_start() -> None:
    """Free hosts have no Shell, so the one-time load runs here.

    It runs in a background thread: binding the port immediately keeps the
    platform health check happy while the 662k villages import.
    """

    import threading

    if get_settings().bootstrap_on_start:
        threading.Thread(target=_bootstrap_worker, daemon=True).start()


CSRF_EXEMPT_PATHS = {
    "/api/v1/auth/login",
    "/api/v1/auth/register",
    "/api/v1/auth/otp/request",
    "/api/v1/auth/otp/verify",
    "/api/v1/auth/oauth/exchange",
    "/api/v1/auth/password/forgot",
    "/api/v1/auth/password/reset",
    "/api/v1/auth/email/verify",
    "/api/v1/auth/email/resend",
    "/api/v1/enquiries",
}
UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
REQUEST_ID_PATTERN = re.compile(r"^[A-Za-z0-9._-]{8,128}$")


@app.middleware("http")
async def request_context(request: Request, call_next):
    """Attach a safe correlation id, minimal security headers, and PII-free access logs."""

    supplied_id = request.headers.get("x-request-id", "")
    request_id = supplied_id if REQUEST_ID_PATTERN.fullmatch(supplied_id) else uuid.uuid4().hex
    request.state.request_id = request_id
    started = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(self)"
    logger.info(
        json.dumps(
            {
                "event": "request_completed",
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status": response.status_code,
                "duration_ms": round((time.perf_counter() - started) * 1000, 2),
            },
            separators=(",", ":"),
        )
    )
    return response


@app.middleware("http")
async def csrf_protection(request: Request, call_next):
    """Double-submit protection for cookie sessions; bearer clients are unaffected."""

    authorization = request.headers.get("authorization", "")
    uses_bearer = authorization.lower().startswith("bearer ")
    session_cookie = request.cookies.get("spilton_session")
    if (
        request.method in UNSAFE_METHODS
        and request.url.path not in CSRF_EXEMPT_PATHS
        and session_cookie
        and not uses_bearer
    ):
        cookie_token = request.cookies.get("spilton_csrf", "")
        header_token = request.headers.get("x-csrf-token", "")
        # Two accepted proofs of the same secret:
        #  * the cookie matches the header (same host, the browser reads it), or
        #  * the header matches the token derived from the session (the website
        #    is on another host, e.g. Vercel, so it cannot read the API cookie).
        cookie_ok = bool(cookie_token) and hmac.compare_digest(cookie_token, header_token)
        derived_ok = bool(header_token) and hmac.compare_digest(
            csrf_token_for(session_cookie), header_token
        )
        if not (cookie_ok or derived_ok):
            return JSONResponse(
                status_code=403,
                content={
                    "error": {
                        "code": "CSRF_VALIDATION_FAILED",
                        "message": "A valid CSRF token is required for this request",
                    }
                },
            )
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "X-CSRF-Token"],
)
app.add_middleware(MediaRequestSizeLimitMiddleware)
app.include_router(router)
app.include_router(auth_social_router)
app.include_router(messages_router)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/schema")
def health_schema():
    """Read-only diagnostic: does the database match the models?

    Useful on a host without a shell - open it in a browser to see whether a
    migration is missing instead of digging through logs.
    """

    from sqlalchemy import inspect

    from app.db.session import engine
    from app.models.entities import User

    try:
        inspector = inspect(engine)
        tables = set(inspector.get_table_names())
        user_columns = (
            {column["name"] for column in inspector.get_columns("users")}
            if "users" in tables
            else set()
        )
        expected = {column.name for column in User.__table__.columns}
        return {
            "tables": len(tables),
            "users_columns": sorted(user_columns),
            "missing_users_columns": sorted(expected - user_columns),
            "has_email_verified_at": "email_verified_at" in user_columns,
        }
    except Exception as error:  # noqa: BLE001 - diagnostic endpoint
        return {"error": f"{type(error).__name__}: {error}"}


@app.get("/ready")
def readiness():
    """Readiness verifies the source-of-truth database without leaking configuration."""

    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception:
        logger.exception("Readiness database check failed")
        return JSONResponse(status_code=503, content={"status": "not_ready"})
    return {"status": "ready", "database": "ok", "mode": "DEMO"}


@app.exception_handler(StarletteHTTPException)
async def http_error(request: Request, exc: StarletteHTTPException):
    if isinstance(exc.detail, dict) and {"code", "message"} <= exc.detail.keys():
        error = exc.detail
    else:
        error = {"code": "HTTP_ERROR", "message": str(exc.detail)}
    error["request_id"] = getattr(request.state, "request_id", None)
    return JSONResponse(status_code=exc.status_code, content={"error": error}, headers=exc.headers)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    details = [
        {
            "field": ".".join(str(part) for part in item["loc"] if part != "body"),
            "message": item["msg"],
            "type": item["type"],
        }
        for item in exc.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "The request contains invalid data",
                "details": details,
                "request_id": getattr(request.state, "request_id", None),
            }
        },
    )


@app.exception_handler(RequestBodyTooLarge)
async def request_body_too_large(request: Request, _: RequestBodyTooLarge):
    del request
    return media_request_too_large_response()


@app.exception_handler(Exception)
async def unexpected_error(request: Request, error: Exception):
    request_id = getattr(request.state, "request_id", None)
    logger.exception("Unhandled API error request_id=%s", request_id, exc_info=error)
    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "INTERNAL_ERROR",
                "message": "An unexpected error occurred",
                "request_id": request_id,
            }
        },
    )
