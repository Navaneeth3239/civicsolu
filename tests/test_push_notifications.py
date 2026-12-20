from __future__ import annotations

import os
from pathlib import Path

import pytest
import requests
from dotenv import dotenv_values


def _get_supabase_config() -> tuple[str, str]:
    env_path = Path(__file__).resolve().parent.parent / "mobile-app" / ".env"
    vals = dotenv_values(env_path) if env_path.exists() else {}
    url = (vals.get("SUPABASE_URL") or os.getenv("SUPABASE_URL") or "").rstrip("/")
    key = vals.get("SUPABASE_ANON_KEY") or os.getenv("SUPABASE_ANON_KEY") or ""
    return url, key


@pytest.mark.api
def test_push_token_endpoint_requires_auth(
    backend_url: str, backend_available: bool
) -> None:
    if not backend_available:
        pytest.skip(f"Backend is not reachable at {backend_url}")

    resp = requests.post(
        f"{backend_url}/api/v1/me/push-tokens",
        json={"token": "unauth-test", "platform": "android", "device_label": "Test"},
        timeout=5,
    )
    assert resp.status_code in {401, 403}


@pytest.mark.api
@pytest.mark.auth
def test_provider_can_register_push_token_and_fetch_notifications(
    backend_url: str,
    backend_available: bool,
    provider_credentials: tuple[str, str] | None,
) -> None:
    if not backend_available:
        pytest.skip(f"Backend is not reachable at {backend_url}")
    if not provider_credentials:
        pytest.skip("Set PROVIDER_EMAIL and PROVIDER_PASSWORD in tests/.env")

    supabase_url, anon_key = _get_supabase_config()
    if not supabase_url or not anon_key:
        pytest.skip("Supabase config missing in mobile-app/.env")

    email, password = provider_credentials
    auth_resp = requests.post(
        f"{supabase_url}/auth/v1/token?grant_type=password",
        headers={"apikey": anon_key, "Content-Type": "application/json"},
        json={"email": email, "password": password},
        timeout=10,
    )
    assert auth_resp.status_code == 200, f"Supabase auth failed: {auth_resp.text}"
    access_token = auth_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {access_token}"}

    reg_resp = requests.post(
        f"{backend_url}/api/v1/me/push-tokens",
        headers=headers,
        json={
            "token": "pytest-fcm-token-provider-001",
            "platform": "android",
            "device_label": "Pytest Android Device",
        },
        timeout=10,
    )
    assert reg_resp.status_code in {200, 201}, f"Register failed: {reg_resp.text}"
    body = reg_resp.json()
    assert body["platform"] == "android"
    assert body["device_label"] == "Pytest Android Device"
    assert body["is_active"] is True

    notif_resp = requests.get(
        f"{backend_url}/api/v1/notifications?page=1&page_size=10",
        headers=headers,
        timeout=10,
    )
    assert notif_resp.status_code == 200
    assert "items" in notif_resp.json()
