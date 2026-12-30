from __future__ import annotations

import asyncio
import contextlib
import sys
from contextlib import asynccontextmanager
from pathlib import Path

_BACKEND_DIR = str(Path(__file__).resolve().parent.parent)
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

from fastapi import FastAPI  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402

from app.core.config import Settings, get_settings  # noqa: E402
from app.core.errors import register_exception_handlers  # noqa: E402
from app.core.rate_limit import RateLimitMiddleware  # noqa: E402
from app.core.security import JWTVerifier  # noqa: E402
from app.core.store import DataStore, SupabaseDataStore  # noqa: E402
from app.routers import auth_public, complaints, health, manager, me, provider, super_admin  # noqa: E402
from app.services.automation import run_automation_loop  # noqa: E402


def create_app(
    settings: Settings | None = None,
    store: DataStore | None = None,
    jwt_verifier: JWTVerifier | None = None,
) -> FastAPI:
    cfg = settings or get_settings()
    resolved_store = store or SupabaseDataStore(cfg)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        task = asyncio.create_task(run_automation_loop(resolved_store, poll_seconds=cfg.automation_poll_seconds))
        try:
            yield
        finally:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task

    app = FastAPI(
        title="CivicSolu API",
        version="1.0.0",
        description="Centralized FastAPI backend for CivicSolu apartment maintenance platform.",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    app.state.settings = cfg
    app.state.jwt_verifier = jwt_verifier or JWTVerifier(cfg)
    app.state.store = resolved_store

    allow_origin_regex = (
        r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$|^https://civicsolu(-[a-z0-9-]+)?\.vercel\.app$"
        if cfg.app_env.lower() == "development"
        else r"^https://civicsolu(-[a-z0-9-]+)?\.vercel\.app$"
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list,
        allow_origin_regex=allow_origin_regex,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
        expose_headers=["Content-Disposition"],
    )
    app.add_middleware(
        RateLimitMiddleware,
        requests_per_minute=cfg.rate_limit_requests_per_minute,
    )

    register_exception_handlers(app)

    api_prefix = "/api/v1"
    app.include_router(health.router, prefix=api_prefix)
    app.include_router(auth_public.router, prefix=api_prefix)
    app.include_router(me.router, prefix=api_prefix)
    app.include_router(complaints.router, prefix=api_prefix)
    app.include_router(provider.router, prefix=api_prefix)
    app.include_router(manager.router, prefix=api_prefix)
    app.include_router(super_admin.router, prefix=api_prefix)

    return app


def get_default_app() -> FastAPI:
    return create_app()


def _init_asgi_app() -> FastAPI | None:
    cfg = get_settings()
    if cfg.supabase_url and cfg.supabase_secret_key:
        return create_app(settings=cfg)
    return None


app = _init_asgi_app()
