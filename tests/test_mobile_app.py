from __future__ import annotations

import pytest
from playwright.sync_api import Page, expect

MOBILE_VIEWPORT = {"width": 390, "height": 844}


@pytest.mark.mobile
def test_role_select_page_and_i18n(
    page: Page, mobile_url: str, mobile_available: bool, console_errors: list[str]
) -> None:
    if not mobile_available:
        pytest.skip(f"Mobile app web server is not reachable at {mobile_url}")

    page.set_viewport_size(MOBILE_VIEWPORT)
    page.goto(f"{mobile_url}/role-select", wait_until="networkidle")

    body = page.locator("body")
    expect(body).to_contain_text("CivicSolu")
    expect(body).to_contain_text("Resident Login")
    expect(body).to_contain_text("Service Provider Login")

    # Verify Tamil and Hindi switcher if buttons are visible
    tamil_btn = page.get_by_role("button", name="தமிழ்")
    if tamil_btn.count() > 0:
        tamil_btn.first.click()
        expect(body).to_contain_text("குடியிருப்பாளர்")

        english_btn = page.get_by_role("button", name="English")
        if english_btn.count() > 0:
            english_btn.first.click()
            expect(body).to_contain_text("Resident Login")

    assert not console_errors, f"Console/page errors detected: {console_errors}"


@pytest.mark.mobile
@pytest.mark.parametrize(
    "path",
    [
        "/login/resident",
        "/login/provider",
        "/forgot-password",
    ],
)
def test_auth_pages_render(
    page: Page, mobile_url: str, mobile_available: bool, path: str
) -> None:
    if not mobile_available:
        pytest.skip(f"Mobile app web server is not reachable at {mobile_url}")

    page.set_viewport_size(MOBILE_VIEWPORT)
    page.goto(f"{mobile_url}{path}", wait_until="networkidle")
    expect(page.locator('input[type="email"]')).to_be_visible()


@pytest.mark.mobile
def test_provider_signup_page_renders(
    page: Page, mobile_url: str, mobile_available: bool
) -> None:
    if not mobile_available:
        pytest.skip(f"Mobile app web server is not reachable at {mobile_url}")

    page.set_viewport_size(MOBILE_VIEWPORT)
    page.goto(f"{mobile_url}/signup/provider", wait_until="networkidle")
    expect(page.locator('input[type="email"]')).to_be_visible()
    expect(page.locator('input[type="password"]').first).to_be_visible()


@pytest.mark.mobile
@pytest.mark.auth
def test_resident_all_complaints_and_me_too_view(
    page: Page,
    mobile_url: str,
    mobile_available: bool,
    resident_credentials: tuple[str, str] | None,
) -> None:
    if not mobile_available:
        pytest.skip(f"Mobile app web server is not reachable at {mobile_url}")
    if not resident_credentials:
        pytest.skip(
            "Set RESIDENT_EMAIL and RESIDENT_PASSWORD in tests/.env to run resident tests"
        )

    email, password = resident_credentials
    page.set_viewport_size(MOBILE_VIEWPORT)
    page.goto(f"{mobile_url}/login/resident", wait_until="networkidle")
    page.locator('input[type="email"]').fill(email)
    page.locator('input[type="password"]').fill(password)
    page.locator('button[type="submit"]').click()
    page.wait_for_url("**/resident/home", timeout=15_000)

    # Open All Complaints view
    all_btn = page.get_by_text("All Complaints").first
    all_btn.click()
    page.wait_for_url("**/resident/complaints**", timeout=10_000)
    expect(page.locator("body")).to_contain_text("All Complaints")
