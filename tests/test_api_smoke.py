from __future__ import annotations

import pytest
import requests


@pytest.mark.api
def test_backend_health(backend_url: str, backend_available: bool) -> None:
    if not backend_available:
        pytest.skip(f"Backend is not reachable at {backend_url}")

    resp = requests.get(f"{backend_url}/api/v1/health", timeout=5)
    assert resp.status_code == 200
    body = resp.json()
    assert body.get("status") in {"ok", "healthy"}


@pytest.mark.api
def test_public_apartments_endpoint(backend_url: str, backend_available: bool) -> None:
    if not backend_available:
        pytest.skip(f"Backend is not reachable at {backend_url}")

    resp = requests.get(f"{backend_url}/api/v1/public/apartments", timeout=5)
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


@pytest.mark.api
def test_public_categories_endpoint(backend_url: str, backend_available: bool) -> None:
    if not backend_available:
        pytest.skip(f"Backend is not reachable at {backend_url}")

    resp = requests.get(f"{backend_url}/api/v1/public/categories", timeout=5)
    assert resp.status_code == 200
    categories = resp.json()
    assert isinstance(categories, list)
    assert len(categories) > 0


@pytest.mark.api
@pytest.mark.parametrize(
    "endpoint",
    [
        "/api/v1/me",
        "/api/v1/complaints/me",
        "/api/v1/complaints/apartment",
        "/api/v1/provider/available",
        "/api/v1/maintenance/schedules",
        "/api/v1/notifications",
        "/api/v1/manager/dashboard",
        "/api/v1/super-admin/dashboard",
    ],
)
def test_protected_endpoints_require_auth(
    backend_url: str, backend_available: bool, endpoint: str
) -> None:
    if not backend_available:
        pytest.skip(f"Backend is not reachable at {backend_url}")

    resp = requests.get(f"{backend_url}{endpoint}", timeout=5)
    assert resp.status_code in {401, 403}, f"Expected 401/403 for {endpoint}, got {resp.status_code}"


@pytest.mark.api
def test_openapi_schema_loads(backend_url: str, backend_available: bool) -> None:
    if not backend_available:
        pytest.skip(f"Backend is not reachable at {backend_url}")

    resp = requests.get(f"{backend_url}/openapi.json", timeout=5)
    assert resp.status_code == 200
    paths = resp.json().get("paths", {})
    assert "/api/v1/complaints/{complaint_id}/me-too" in paths
    assert "/api/v1/complaints/{complaint_id}/confirm" in paths
    assert "/api/v1/complaints/{complaint_id}/reopen" in paths
    assert "/api/v1/auth/provider-signup" in paths
