from __future__ import annotations

import pytest
from playwright.sync_api import Page, expect

MOBILE_VIEWPORT = {"width": 390, "height": 844}


def _boot_flutter(page: Page, mobile_url: str) -> None:
    page.set_viewport_size(MOBILE_VIEWPORT)
    page.goto(mobile_url, wait_until="domcontentloaded")
    page.wait_for_selector("flutter-view, flt-glass-pane", state="attached", timeout=45_000)
    page.wait_for_timeout(4_000)
    page.evaluate(
        """() => {
            const gp = document.querySelector('flt-glass-pane');
            const ph = document.querySelector('flt-semantics-placeholder')
                || gp?.shadowRoot?.querySelector('flt-semantics-placeholder');
            if (ph) ph.click();
        }"""
    )
    page.wait_for_timeout(1_500)


def _fill_flutter_inputs(page: Page, email: str, password: str) -> None:
    email_box = page.get_by_role("textbox", name="name@civicsolu.app").first
    expect(email_box).to_be_visible(timeout=15_000)
    email_box.click(force=True)
    page.wait_for_timeout(300)
    page.keyboard.press("Control+A")
    page.keyboard.type(email, delay=20)

    pass_box = page.get_by_role("textbox", name="••••••••").first
    pass_box.click(force=True)
    page.wait_for_timeout(300)
    page.keyboard.press("Control+A")
    page.keyboard.type(password, delay=20)


@pytest.mark.mobile
def test_role_select_page_and_i18n(
    page: Page, mobile_url: str, mobile_available: bool, console_errors: list[str]
) -> None:
    if not mobile_available:
        pytest.skip(f"Mobile app web server is not reachable at {mobile_url}")

    _boot_flutter(page, mobile_url)

    host = page.locator("flt-semantics-host")
    expect(host).to_contain_text("CivicSolu", timeout=15_000)
    expect(host).to_contain_text("Resident Login")
    expect(host).to_contain_text("Service Provider Login")

    # Switch to Tamil and back to English
    page.get_by_role("button", name="தமிழ்").click(force=True)
    page.wait_for_timeout(600)
    expect(host).to_contain_text("குடியிருப்பாளர்", timeout=10_000)

    page.get_by_role("button", name="English").click(force=True)
    page.wait_for_timeout(600)
    expect(host).to_contain_text("Resident Login", timeout=10_000)

    # Ignore non-fatal Google Fonts fetch errors in offline/proxied Chromium
    fatal = [e for e in console_errors if "fonts.gstatic.com" not in e]
    assert not fatal, f"Console/page errors detected: {fatal}"


@pytest.mark.mobile
def test_provider_signup_page_renders(
    page: Page, mobile_url: str, mobile_available: bool
) -> None:
    if not mobile_available:
        pytest.skip(f"Mobile app web server is not reachable at {mobile_url}")

    _boot_flutter(page, mobile_url)
    page.get_by_role("button", name="New Service Provider? Register for approval").click(
        force=True
    )
    page.wait_for_timeout(1_200)
    expect(page.locator("flt-semantics-host")).to_contain_text("Service Provider", timeout=10_000)
    expect(page.locator("input").first).to_be_visible(timeout=10_000)


@pytest.mark.mobile
@pytest.mark.auth
def test_resident_login_and_all_complaints(
    page: Page,
    mobile_url: str,
    mobile_available: bool,
    resident_credentials: tuple[str, str] | None,
) -> None:
    if not mobile_available:
        pytest.skip(f"Mobile app web server is not reachable at {mobile_url}")
    if not resident_credentials:
        pytest.skip("Set RESIDENT_EMAIL and RESIDENT_PASSWORD in tests/.env")

    email, password = resident_credentials
    _boot_flutter(page, mobile_url)

    page.locator('flt-semantics[role="button"]', has_text="Resident Login").first.click(
        force=True
    )
    page.wait_for_timeout(1_000)
    _fill_flutter_inputs(page, email, password)
    page.get_by_role("button", name="Sign In").click(force=True)

    host = page.locator("flt-semantics-host")
    expect(host).to_contain_text("All Complaints", timeout=20_000)

    page.locator('flt-semantics[role="button"]', has_text="All Complaints").first.click(
        force=True
    )
    page.wait_for_timeout(1_500)
    expect(host).to_contain_text("All Complaints", timeout=10_000)


@pytest.mark.mobile
@pytest.mark.auth
def test_provider_login_and_dashboard(
    page: Page,
    mobile_url: str,
    mobile_available: bool,
    provider_credentials: tuple[str, str] | None,
) -> None:
    if not mobile_available:
        pytest.skip(f"Mobile app web server is not reachable at {mobile_url}")
    if not provider_credentials:
        pytest.skip("Set PROVIDER_EMAIL and PROVIDER_PASSWORD in tests/.env")

    email, password = provider_credentials
    _boot_flutter(page, mobile_url)

    page.locator('flt-semantics[role="button"]', has_text="Service Provider Login").first.click(
        force=True
    )
    page.wait_for_timeout(1_000)
    _fill_flutter_inputs(page, email, password)
    page.get_by_role("button", name="Sign In").click(force=True)

    host = page.locator("flt-semantics-host")
    expect(host).to_contain_text("Available", timeout=20_000)
