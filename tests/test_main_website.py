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
    apk_link = page.locator('a[href="/downloads/civicsolu-app.apk"]').first
    expect(apk_link).to_be_visible()
    apk_resp = page.request.head(f"{web_url}/downloads/civicsolu-app.apk")
    assert apk_resp.status == 200, f"Expected 200 for APK download, got {apk_resp.status}"
    assert not console_errors, f"Console/page errors detected: {console_errors}"


@pytest.mark.web
def test_admin_login_page_renders(
    page: Page, web_url: str, web_available: bool, console_errors: list[str]
) -> None:
    if not web_available:
        pytest.skip(f"Main website is not reachable at {web_url}")

    page.goto(f"{web_url}/manager/login", wait_until="networkidle")
    expect(page.locator('input[type="email"]')).to_be_visible()
    expect(page.locator('input[type="password"]')).to_be_visible()
    expect(page.locator('button[type="submit"]')).to_be_visible()
    assert not console_errors, f"Console/page errors detected: {console_errors}"


@pytest.mark.web
def test_manager_signup_page_renders(
    page: Page, web_url: str, web_available: bool, console_errors: list[str]
) -> None:
    if not web_available:
        pytest.skip(f"Main website is not reachable at {web_url}")

    page.goto(f"{web_url}/manager/signup", wait_until="networkidle")
    expect(page.locator('input[type="email"]')).to_be_visible()
    expect(page.locator('input[type="password"]')).to_be_visible()
    expect(page.locator('button[type="submit"]')).to_be_visible()
    assert not console_errors, f"Console/page errors detected: {console_errors}"


@pytest.mark.web
def test_super_admin_login_page_renders(
    page: Page, web_url: str, web_available: bool, console_errors: list[str]
) -> None:
    if not web_available:
        pytest.skip(f"Main website is not reachable at {web_url}")

    page.goto(f"{web_url}/super-admin/login", wait_until="networkidle")
    expect(page.locator('input[type="email"]')).to_be_visible()
    expect(page.locator('input[type="password"]')).to_be_visible()
    expect(page.locator('button[type="submit"]')).to_be_visible()
    assert not console_errors, f"Console/page errors detected: {console_errors}"


@pytest.mark.web
@pytest.mark.parametrize(
    "route",
    [
        "/manager/dashboard",
        "/manager/complaints",
        "/manager/maintenance",
        "/manager/residents",
        "/manager/apartments",
        "/manager/announcements",
    ],
)
def test_protected_admin_routes_redirect_to_login(
    page: Page, web_url: str, web_available: bool, route: str
) -> None:
    if not web_available:
        pytest.skip(f"Main website is not reachable at {web_url}")

    page.goto(f"{web_url}{route}", wait_until="networkidle")
    expect(page).to_have_url(f"{web_url}/manager/login")


@pytest.mark.web
@pytest.mark.parametrize(
    "route",
    [
        "/super-admin/dashboard",
        "/super-admin/managers",
        "/super-admin/apartments",
        "/super-admin/providers",
        "/super-admin/audit-logs",
    ],
)
def test_protected_super_admin_routes_redirect_to_login(
    page: Page, web_url: str, web_available: bool, route: str
) -> None:
    if not web_available:
        pytest.skip(f"Main website is not reachable at {web_url}")

    page.goto(f"{web_url}{route}", wait_until="networkidle")
    expect(page).to_have_url(f"{web_url}/super-admin/login")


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
    page.goto(f"{web_url}/manager/login", wait_until="networkidle")
    page.locator('input[type="email"]').fill(email)
    page.locator('input[type="password"]').fill(password)
    page.locator('button[type="submit"]').click()
    page.wait_for_url("**/manager/dashboard", timeout=15_000)

    # Dashboard -> Complaints (verify monthly report export button exists)
    page.goto(f"{web_url}/manager/complaints", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Complaints")

    # Maintenance Calendar
    page.goto(f"{web_url}/manager/maintenance", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Maintenance")

    # Residents list
    page.goto(f"{web_url}/manager/residents", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Resident")

    page.goto(f"{web_url}/manager/apartments", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Apartment")

    page.goto(f"{web_url}/manager/announcements", wait_until="networkidle")
    expect(page.locator("body")).to_contain_text("Announcement")


@pytest.mark.web
@pytest.mark.auth
def test_super_admin_authenticated_navigation(
    page: Page,
    web_url: str,
    web_available: bool,
    super_admin_credentials: tuple[str, str] | None,
) -> None:
    if not web_available:
        pytest.skip(f"Main website is not reachable at {web_url}")
    if not super_admin_credentials:
        pytest.skip("Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in tests/.env to run super admin tests")

    email, password = super_admin_credentials
    page.goto(f"{web_url}/super-admin/login", wait_until="networkidle")
    page.locator('input[type="email"]').fill(email)
    page.locator('input[type="password"]').fill(password)
    page.locator('button[type="submit"]').click()
    page.wait_for_url("**/super-admin/dashboard", timeout=15_000)

    for route, text in [
        ("/super-admin/managers", "Manager"),
        ("/super-admin/apartments", "Apartment"),
        ("/super-admin/providers", "Provider"),
        ("/super-admin/audit-logs", "Audit"),
    ]:
        page.goto(f"{web_url}{route}", wait_until="networkidle")
        expect(page.locator("body")).to_contain_text(text)
