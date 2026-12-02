from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import Settings, get_settings
from app.core.errors import register_exception_handlers
from app.core.rate_limit import RateLimitMiddleware
from app.core.security import JWTVerifier
from app.core.store import DataStore, SupabaseDataStore
from app.routers import admin, complaints, health, me, provider


def create_app(
    settings: Settings | None = None,
    store: DataStore | None = None,
    jwt_verifier: JWTVerifier | None = None,
) -> FastAPI:
    cfg = settings or get_settings()

    app = FastAPI(
        title="CivicSolu API",
        version="1.0.0",
        description="Centralized FastAPI backend for CivicSolu apartment maintenance platform.",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    app.state.settings = cfg
    app.state.jwt_verifier = jwt_verifier or JWTVerifier(cfg)
    app.state.store = store or SupabaseDataStore(cfg)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )
    app.add_middleware(
        RateLimitMiddleware,
        requests_per_minute=cfg.rate_limit_requests_per_minute,
    )

    register_exception_handlers(app)

    api_prefix = "/api/v1"
    app.include_router(health.router, prefix=api_prefix)
    app.include_router(me.router, prefix=api_prefix)
    app.include_router(complaints.router, prefix=api_prefix)
    app.include_router(provider.router, prefix=api_prefix)
    app.include_router(admin.router, prefix=api_prefix)

    return app


def get_default_app() -> FastAPI:
    return create_app()
