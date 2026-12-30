from __future__ import annotations

import os
from pathlib import Path
from typing import Generator

import pytest
import requests
from dotenv import load_dotenv
from playwright.sync_api import Page

TESTS_DIR = Path(__file__).resolve().parent
REPORTS_DIR = TESTS_DIR / "reports"
SCREENSHOTS_DIR = REPORTS_DIR / "screenshots"

load_dotenv(TESTS_DIR / ".env")

REPORTS_DIR.mkdir(parents=True, exist_ok=True)
SCREENSHOTS_DIR.mkdir(parents=True, exist_ok=True)


def _is_reachable(url: str, timeout: float = 8.0) -> bool:
    try:
        requests.get(url, timeout=timeout)
        return True
    except requests.RequestException:
        return False


@pytest.fixture(scope="session")
def backend_url() -> str:
    return os.getenv("BACKEND_URL", "http://127.0.0.1:8000").rstrip("/")


@pytest.fixture(scope="session")
def web_url() -> str:
    return os.getenv("WEB_URL", "http://localhost:5174").rstrip("/")


@pytest.fixture(scope="session")
def mobile_url() -> str:
    return os.getenv("MOBILE_URL", "http://localhost:5173").rstrip("/")


@pytest.fixture(scope="session")
def backend_available(backend_url: str) -> bool:
    return _is_reachable(f"{backend_url}/api/v1/health") or _is_reachable(
        f"{backend_url}/openapi.json"
    )


@pytest.fixture(scope="session")
def web_available(web_url: str) -> bool:
    return _is_reachable(web_url)


@pytest.fixture(scope="session")
def mobile_available(mobile_url: str) -> bool:
    return _is_reachable(mobile_url)


@pytest.fixture(scope="session")
def super_admin_credentials() -> tuple[str, str] | None:
    email = os.getenv("SUPER_ADMIN_EMAIL", "").strip()
    password = os.getenv("SUPER_ADMIN_PASSWORD", "")
    return (email, password) if email and password else None


@pytest.fixture(scope="session")
def admin_credentials() -> tuple[str, str] | None:
    email = os.getenv("ADMIN_EMAIL", "").strip()
    password = os.getenv("ADMIN_PASSWORD", "")
    return (email, password) if email and password else None


@pytest.fixture(scope="session")
def resident_credentials() -> tuple[str, str] | None:
    email = os.getenv("RESIDENT_EMAIL", "").strip()
    password = os.getenv("RESIDENT_PASSWORD", "")
    return (email, password) if email and password else None


@pytest.fixture(scope="session")
def provider_credentials() -> tuple[str, str] | None:
    email = os.getenv("PROVIDER_EMAIL", "").strip()
    password = os.getenv("PROVIDER_PASSWORD", "")
    return (email, password) if email and password else None


@pytest.fixture
def console_errors(page: Page) -> Generator[list[str], None, None]:
    errors: list[str] = []

    def _on_console(msg) -> None:
        if msg.type == "error":
            errors.append(msg.text)

    page.on("console", _on_console)
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    yield errors


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item: pytest.Item, call: pytest.CallInfo):
    outcome = yield
    report = outcome.get_result()
    if report.when != "call" or not report.failed:
        return

    page: Page | None = item.funcargs.get("page")
    if page is None:
        return

    try:
        screenshot_name = f"{item.name}.png".replace("/", "_").replace("\\", "_")
        screenshot_path = SCREENSHOTS_DIR / screenshot_name
        page.screenshot(path=str(screenshot_path), full_page=True)

        pytest_html = item.config.pluginmanager.getplugin("html")
        if pytest_html is not None:
            extras = getattr(report, "extras", [])
            extras.append(pytest_html.extras.image(f"screenshots/{screenshot_name}"))
            report.extras = extras
    except Exception:
        # Do not mask original test failure if screenshot capture fails
        pass


def pytest_html_report_title(report) -> None:
    report.title = "CivicSolu Playwright E2E & API Test Report"
