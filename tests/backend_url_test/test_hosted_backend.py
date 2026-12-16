from __future__ import annotations

import pytest
import requests

HOST = "https://civicsolu.onrender.com"
API_BASE = f"{HOST}/api/v1"
TIMEOUT = 45


def test_health_endpoint() -> None:
    resp = requests.get(f"{API_BASE}/health", timeout=TIMEOUT)
    print(f"\n[HEALTH] {resp.status_code} ({resp.elapsed.total_seconds():.2f}s): {resp.text}")
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("status") == "ok"


def test_openapi_schema_and_routes() -> None:
    resp = requests.get(f"{HOST}/openapi.json", timeout=TIMEOUT)
    print(f"\n[OPENAPI] {resp.status_code} ({resp.elapsed.total_seconds():.2f}s)")
    assert resp.status_code == 200
    paths = resp.json().get("paths", {})
    expected_routes = [
        "/api/v1/health",
        "/api/v1/public/apartments",
        "/api/v1/public/categories",
        "/api/v1/auth/provider-signup",
        "/api/v1/me",
        "/api/v1/complaints",
        "/api/v1/complaints/me",
        "/api/v1/complaints/apartment",
        "/api/v1/complaints/{complaint_id}/me-too",
        "/api/v1/complaints/{complaint_id}/confirm",
        "/api/v1/complaints/{complaint_id}/reopen",
        "/api/v1/maintenance/schedules",
        "/api/v1/me/push-tokens",
    ]
    missing = [r for r in expected_routes if r not in paths]
    print(f"[OPENAPI] total_paths={len(paths)}, missing={missing}")
    assert not missing, f"Missing routes on hosted backend: {missing}"


def test_swagger_docs_reachable() -> None:
    resp = requests.get(f"{HOST}/docs", timeout=TIMEOUT)
    print(f"\n[DOCS] {resp.status_code} ({resp.elapsed.total_seconds():.2f}s)")
    assert resp.status_code == 200


def test_public_apartments() -> None:
    resp = requests.get(f"{API_BASE}/public/apartments", timeout=TIMEOUT)
    print(f"\n[APARTMENTS] {resp.status_code}: {resp.text[:300]}")
    assert resp.status_code == 200
    items = resp.json()
    assert isinstance(items, list)


def test_public_categories() -> None:
    resp = requests.get(f"{API_BASE}/public/categories", timeout=TIMEOUT)
    assert resp.status_code == 200
    items = resp.json()
    assert isinstance(items, list)
    names = [c.get("name") for c in items]
    print(f"\n[CATEGORIES] count={len(items)}, names={names}")
    assert len(items) > 0


@pytest.mark.parametrize(
    "endpoint",
    [
        "/me",
        "/complaints/me",
        "/complaints/apartment",
        "/provider/available",
        "/maintenance/schedules",
        "/notifications",
        "/admin/dashboard",
    ],
)
def test_protected_endpoints_reject_unauthenticated(endpoint: str) -> None:
    resp = requests.get(f"{API_BASE}{endpoint}", timeout=TIMEOUT)
    print(f"\n[AUTH_GUARD] GET {endpoint} -> {resp.status_code}")
    assert resp.status_code in {401, 403}


@pytest.mark.parametrize(
    "origin",
    [
        "http://localhost:5174",
        "http://localhost:5173",
        "http://localhost:60406",
    ],
)
def test_cors_preflight(origin: str) -> None:
    resp = requests.options(
        f"{API_BASE}/me",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
        timeout=TIMEOUT,
    )
    acao = resp.headers.get("Access-Control-Allow-Origin")
    print(f"\n[CORS] Origin={origin} -> status={resp.status_code}, ACAO={acao}")
    assert resp.status_code == 200
    assert acao == origin, f"CORS rejected Origin={origin} (ACAO={acao})"
