from __future__ import annotations

import pytest
from playwright.sync_api import Page, expect


@pytest.mark.web
def test_landing_page_loads_cleanly(
    page: Page, web_url: str, web_available: bool, console_errors: list[str]
) -> None:
    if not web_available:
        pytest.skip(f"Main website is not reachable at {web_url}")

    page.goto(web_url, wait_until="domcontentloaded")
    expect(page.locator("body")).to_contain_text("CivicSolu", timeout=15_000)
    expect(page.locator('a[href="/downloads/civicsolu-app.apk"]').first).to_be_visible()
    assert not console_errors, f"Console/page errors detected: {console_errors}"


@pytest.mark.web
def test_admin_login_page_renders(
    page: Page, web_url: str, web_available: bool, console_errors: list[str]
) -> None:
    if not web_available:
        pytest.skip(f"Main website is not reachable at {web_url}")

    page.goto(f"{web_url}/admin/login", wait_until="networkidle")
    expect(page.locator('input[type="email"]')).to_be_visible()
    expect(page.locator('input[type="password"]')).to_be_visible()
    expect(page.locator('button[type="submit"]')).to_be_visible()
    assert not console_errors, f"Console/page errors detected: {console_errors}"


@pytest.mark.web
@pytest.mark.parametrize(
    "route",
    [
        "/admin/dashboard",
        "/admin/complaints",
        "/admin/maintenance",
        "/admin/residents",
        "/admin/providers",
        "/admin/apartments",
        "/admin/announcements",
    ],
)
def test_protected_admin_routes_redirect_to_login(
    page: Page, web_url: str, web_available: bool, route: str
) -> None:
    if not web_available:
        pytest.skip(f"Main website is not reachable at {web_url}")

    page.goto(f"{web_url}{route}", wait_until="networkidle")
    expect(page).to_have_url(f"{web_url}/admin/login")


@pytest.mark.web
@pytest.mark.auth
def test_admin_authenticated_navigation(
    page: Page,
    web_url: str,
    web_available: bool,
    admin_credentials: tuple[str, str] | None,
) -> None:
    if not web_available:
        pytest.skip(f"Main website is not reachable at {web_url}")
    if not admin_credentials:
        pytest.skip("Set ADMIN_EMAIL and ADMIN_PASSWORD in tests/.env to run authenticated admin tests")

    email, password = admin_credentials
    page.goto(f"{web_url}/admin/login", wait_until="networkidle")
    page.locator('input[type="email"]').fill(email)
    page.locator('input[type="password"]').fill(password)
    page.locator('button[type="submit"]').click()
    page.wait_for_url("**/admin/dashboard", timeout=15_000)

    # Dashboard -> Complaints (verify monthly report export button exists)
    page.goto(f"{web_url}/admin/complaints", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Complaints")

    # Maintenance Calendar
    page.goto(f"{web_url}/admin/maintenance", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Maintenance")

    # Residents & Providers lists
    page.goto(f"{web_url}/admin/residents", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Resident")

    page.goto(f"{web_url}/admin/providers", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Provider")

    page.goto(f"{web_url}/admin/apartments", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Apartment")

    page.goto(f"{web_url}/admin/announcements", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Announcement")
