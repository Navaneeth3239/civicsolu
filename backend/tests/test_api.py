from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.security import JWTVerifier
from app.main import create_app
from app.schemas.common import (
    AppRole,
    ManagerApprovalStatus,
    ProviderApprovalStatus,
    VerificationStatus,
)
from tests.in_memory_store import InMemoryDataStore

TEST_JWT_SECRET = "test-civicsolu-secret-key-at-least-32-bytes"
TEST_SUPABASE_URL = "https://civicsolu-test.supabase.co"


def make_token(
    user_id: UUID,
    email: str,
    *,
    secret: str = TEST_JWT_SECRET,
    issuer: str = f"{TEST_SUPABASE_URL}/auth/v1",
    audience: str = "authenticated",
    exp_delta_seconds: int = 3600,
) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "email": email,
        "iss": issuer,
        "aud": audience,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=exp_delta_seconds)).timestamp()),
    }
    return jwt.encode(payload, secret, algorithm="HS256")


@pytest.fixture
def env():
    store = InMemoryDataStore()

    apt1_id = uuid4()
    apt2_id = uuid4()
    store.apartments[apt1_id] = {
        "id": apt1_id,
        "name": "CivicSolu Heights",
        "code": "CS-01",
        "address": "42 Civic Park",
        "city": "Bengaluru",
    }
    store.apartments[apt2_id] = {
        "id": apt2_id,
        "name": "Other Towers",
        "code": "OT-02",
        "address": "99 West Rd",
        "city": "Bengaluru",
    }

    blk1_id = uuid4()
    blk2_id = uuid4()
    store.blocks[blk1_id] = {"id": blk1_id, "apartment_id": apt1_id, "name": "Block A"}
    store.blocks[blk2_id] = {"id": blk2_id, "apartment_id": apt2_id, "name": "Block Z"}

    unit1_id = uuid4()
    unit2_id = uuid4()
    store.units[unit1_id] = {
        "id": unit1_id,
        "apartment_id": apt1_id,
        "block_id": blk1_id,
        "unit_number": "A-101",
        "floor": "1st",
    }
    store.units[unit2_id] = {
        "id": unit2_id,
        "apartment_id": apt2_id,
        "block_id": blk2_id,
        "unit_number": "Z-901",
        "floor": "9th",
    }

    plumbing_id = uuid4()
    electrical_id = uuid4()
    store.categories[plumbing_id] = {
        "id": plumbing_id,
        "slug": "plumbing",
        "name": "Plumbing",
        "description": "Pipes and leaks",
        "icon_name": "Droplets",
        "is_active": True,
        "sort_order": 1,
    }
    store.categories[electrical_id] = {
        "id": electrical_id,
        "slug": "electrical",
        "name": "Electrical",
        "description": "Power and lighting",
        "icon_name": "Zap",
        "is_active": True,
        "sort_order": 2,
    }

    now = datetime.now(UTC)

    def add_user(
        role: AppRole,
        apt_id: UUID | None,
        name: str,
        email: str,
        *,
        unit_id: UUID | None = None,
        res_status: VerificationStatus = VerificationStatus.VERIFIED,
        prov_status: ProviderApprovalStatus = ProviderApprovalStatus.APPROVED,
        mgr_status: ManagerApprovalStatus = ManagerApprovalStatus.APPROVED,
        cat_ids: list[UUID] | None = None,
    ) -> UUID:
        uid = uuid4()
        store.profiles[uid] = {
            "id": uid,
            "email": email,
            "full_name": name,
            "phone": "+919800000000",
            "role": role,
            "apartment_id": apt_id,
            "is_active": True,
        }
        if role == AppRole.APARTMENT_MANAGER and apt_id is not None:
            store.apartment_managers[uid] = {
                "user_id": uid,
                "apartment_id": apt_id,
                "approval_status": mgr_status,
                "approved_by": None,
                "approved_at": now if mgr_status == ManagerApprovalStatus.APPROVED else None,
                "created_at": now,
            }
        if role == AppRole.RESIDENT and unit_id:
            store.residents[uid] = {
                "user_id": uid,
                "apartment_id": apt_id,
                "unit_id": unit_id,
                "verification_status": res_status,
                "created_at": now,
            }
        if role == AppRole.SERVICE_PROVIDER:
            store.providers[uid] = {
                "user_id": uid,
                "apartment_id": apt_id,
                "approval_status": prov_status,
                "is_available": True,
                "created_at": now,
            }
            for cid in cat_ids or []:
                store.provider_categories.add((uid, cid))
        return uid

    resident_id = add_user(AppRole.RESIDENT, apt1_id, "Asha Resident", "asha@apt1.test", unit_id=unit1_id)
    unverified_resident_id = add_user(
        AppRole.RESIDENT,
        apt1_id,
        "Pending Resident",
        "pending@apt1.test",
        unit_id=unit1_id,
        res_status=VerificationStatus.PENDING,
    )
    other_apt_resident_id = add_user(
        AppRole.RESIDENT, apt2_id, "Other Resident", "other@apt2.test", unit_id=unit2_id
    )
    provider1_id = add_user(
        AppRole.SERVICE_PROVIDER,
        apt1_id,
        "Ravi Plumber",
        "ravi@apt1.test",
        cat_ids=[plumbing_id],
    )
    provider2_id = add_user(
        AppRole.SERVICE_PROVIDER,
        apt1_id,
        "Kiran Plumber",
        "kiran@apt1.test",
        cat_ids=[plumbing_id],
    )
    electrical_provider_id = add_user(
        AppRole.SERVICE_PROVIDER,
        apt1_id,
        "Meena Electrician",
        "meena@apt1.test",
        cat_ids=[electrical_id],
    )
    pending_provider_id = add_user(
        AppRole.SERVICE_PROVIDER,
        apt1_id,
        "Unapproved Tech",
        "unapproved@apt1.test",
        prov_status=ProviderApprovalStatus.PENDING,
        cat_ids=[plumbing_id],
    )
    other_apt_provider_id = add_user(
        AppRole.SERVICE_PROVIDER,
        apt2_id,
        "Other Apt Plumber",
        "otherprov@apt2.test",
        cat_ids=[plumbing_id],
    )
    admin_id = add_user(AppRole.APARTMENT_MANAGER, apt1_id, "Priya Manager", "admin@apt1.test")
    other_apt_manager_id = add_user(AppRole.APARTMENT_MANAGER, apt2_id, "Other Manager", "mgr@apt2.test")
    super_admin_id = add_user(AppRole.SUPER_ADMIN, None, "Super Admin", "superadmin123@gmail.com")

    settings = Settings(
        app_env="test",
        supabase_url=TEST_SUPABASE_URL,
        supabase_jwt_secret=TEST_JWT_SECRET,
        rate_limit_requests_per_minute=0,
    )
    app = create_app(settings=settings, store=store, jwt_verifier=JWTVerifier(settings))
    client = TestClient(app)

    return {
        "client": client,
        "store": store,
        "apt1_id": apt1_id,
        "apt2_id": apt2_id,
        "plumbing_id": plumbing_id,
        "electrical_id": electrical_id,
        "resident_id": resident_id,
        "unverified_resident_id": unverified_resident_id,
        "other_apt_resident_id": other_apt_resident_id,
        "provider1_id": provider1_id,
        "provider2_id": provider2_id,
        "electrical_provider_id": electrical_provider_id,
        "pending_provider_id": pending_provider_id,
        "other_apt_provider_id": other_apt_provider_id,
        "admin_id": admin_id,
        "other_apt_manager_id": other_apt_manager_id,
        "super_admin_id": super_admin_id,
    }


def auth_header(user_id: UUID, email: str = "u@test.local") -> dict[str, str]:
    return {"Authorization": f"Bearer {make_token(user_id, email)}"}


def test_jwt_authentication_rejects_invalid_and_expired_tokens(env):
    client: TestClient = env["client"]

    # Missing token
    assert client.get("/api/v1/me").status_code == 401

    # Expired token
    expired = make_token(env["resident_id"], "asha@apt1.test", exp_delta_seconds=-60)
    assert client.get("/api/v1/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401

    # Wrong signature
    bad_sig = make_token(env["resident_id"], "asha@apt1.test", secret="wrong-secret-key-wrong-secret-key")
    assert client.get("/api/v1/me", headers={"Authorization": f"Bearer {bad_sig}"}).status_code == 401

    # Wrong issuer
    bad_iss = make_token(env["resident_id"], "asha@apt1.test", issuer="https://evil.example.com")
    assert client.get("/api/v1/me", headers={"Authorization": f"Bearer {bad_iss}"}).status_code == 401

    # Valid token
    res = client.get("/api/v1/me", headers=auth_header(env["resident_id"]))
    assert res.status_code == 200
    assert res.json()["role"] == "resident"
    assert res.json()["unit"]["unit_number"] == "A-101"


def test_role_and_approval_enforcement(env):
    client: TestClient = env["client"]
    plumbing_id = str(env["plumbing_id"])

    # Unverified resident cannot create complaint
    r = client.post(
        "/api/v1/complaints",
        headers=auth_header(env["unverified_resident_id"]),
        json={
            "category_id": plumbing_id,
            "title": "Kitchen sink leak",
            "description": "Water is dripping under the kitchen sink.",
            "location_label": "Unit A-101 Kitchen",
        },
    )
    assert r.status_code == 403

    # Provider cannot create resident complaint
    r = client.post(
        "/api/v1/complaints",
        headers=auth_header(env["provider1_id"]),
        json={
            "category_id": plumbing_id,
            "title": "Kitchen sink leak",
            "description": "Water is dripping under the kitchen sink.",
            "location_label": "Unit A-101 Kitchen",
        },
    )
    assert r.status_code == 403

    # Unapproved provider cannot view available requests
    assert (
        client.get("/api/v1/provider/available", headers=auth_header(env["pending_provider_id"])).status_code
        == 403
    )

    # Resident cannot access admin dashboard
    assert client.get("/api/v1/manager/dashboard", headers=auth_header(env["resident_id"])).status_code == 403


def test_end_to_end_lifecycle_and_concurrent_acceptance(env):
    client: TestClient = env["client"]
    res_hdr = auth_header(env["resident_id"])
    p1_hdr = auth_header(env["provider1_id"])
    p2_hdr = auth_header(env["provider2_id"])
    elec_hdr = auth_header(env["electrical_provider_id"])
    other_prov_hdr = auth_header(env["other_apt_provider_id"])
    admin_hdr = auth_header(env["admin_id"])

    # 1. Resident submits complaint
    create_res = client.post(
        "/api/v1/complaints",
        headers=res_hdr,
        json={
            "category_id": str(env["plumbing_id"]),
            "title": "Bathroom pipe leaking",
            "description": "Persistent water leak near bathroom main valve.",
            "location_label": "Block A - Unit A-101",
            "priority": "high",
        },
    )
    assert create_res.status_code == 201
    complaint = create_res.json()
    cid = complaint["id"]
    assert complaint["status"] == "pending"
    assert complaint["assigned_provider_id"] is None

    # 2. Eligible provider sees it without unnecessary resident PII; ineligible & other-apt do not
    p1_avail = client.get("/api/v1/provider/available", headers=p1_hdr).json()
    assert p1_avail["total"] == 1
    assert p1_avail["items"][0]["resident_name"] is None
    assert p1_avail["items"][0]["unit_number"] is None

    elec_avail = client.get("/api/v1/provider/available", headers=elec_hdr).json()
    assert elec_avail["total"] == 0

    other_avail = client.get("/api/v1/provider/available", headers=other_prov_hdr).json()
    assert other_avail["total"] == 0

    # Admin sees it on dashboard & complaints table
    admin_dash = client.get("/api/v1/manager/dashboard", headers=admin_hdr).json()
    assert admin_dash["total_complaints"] == 1
    assert admin_dash["pending_count"] == 1

    # 3. Concurrent acceptance race: exactly one 200 and one 409
    def attempt_accept(hdr: dict[str, str]) -> int:
        return client.post(f"/api/v1/complaints/{cid}/accept", headers=hdr).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(attempt_accept, [p1_hdr, p2_hdr]))

    assert sorted(statuses) == [200, 409]

    # Identify winner and loser
    winner_hdr = p1_hdr if statuses[0] == 200 else p2_hdr
    loser_hdr = p2_hdr if statuses[0] == 200 else p1_hdr

    # 4. Losing/unassigned provider cannot start or complete
    assert client.post(f"/api/v1/complaints/{cid}/start", headers=loser_hdr).status_code == 403
    assert (
        client.post(
            f"/api/v1/complaints/{cid}/complete",
            headers=loser_hdr,
            json={"completion_notes": "Tried unauthorized complete"},
        ).status_code
        == 403
    )

    # 5. Winner cannot skip In Progress directly to Completed
    assert (
        client.post(
            f"/api/v1/complaints/{cid}/complete",
            headers=winner_hdr,
            json={"completion_notes": "Skipping start"},
        ).status_code
        == 409
    )

    # 6. Winner starts work -> In Progress
    start_res = client.post(
        f"/api/v1/complaints/{cid}/start",
        headers=winner_hdr,
        json={"remarks": "Inspecting valve assembly"},
    )
    assert start_res.status_code == 200
    assert start_res.json()["status"] == "in_progress"

    # 7. Winner completes work -> Completed
    comp_res = client.post(
        f"/api/v1/complaints/{cid}/complete",
        headers=winner_hdr,
        json={"completion_notes": "Replaced faulty brass valve and tested pressure."},
    )
    assert comp_res.status_code == 200
    detail = comp_res.json()
    assert detail["status"] == "completed"
    assert [h["new_status"] for h in detail["history"]] == [
        "pending",
        "accepted",
        "in_progress",
        "completed",
    ]

    # 8. Resident sees updated status + 3 persisted notifications and can mark one read
    res_detail = client.get(f"/api/v1/complaints/{cid}", headers=res_hdr).json()
    assert res_detail["status"] == "completed"
    assert res_detail["assigned_provider"]["id"] is not None

    notifs = client.get("/api/v1/notifications", headers=res_hdr).json()
    assert notifs["total"] == 3
    first_nid = notifs["items"][0]["id"]
    mark_res = client.patch(f"/api/v1/notifications/{first_nid}/read", headers=res_hdr)
    assert mark_res.status_code == 200
    assert mark_res.json()["is_read"] is True


def test_cross_apartment_and_attachment_guards(env):
    client: TestClient = env["client"]
    res_hdr = auth_header(env["resident_id"])
    other_res_hdr = auth_header(env["other_apt_resident_id"])

    create_res = client.post(
        "/api/v1/complaints",
        headers=res_hdr,
        json={
            "category_id": str(env["plumbing_id"]),
            "title": "Sink clog",
            "description": "Kitchen drain is backing up slowly.",
            "location_label": "Unit A-101",
        },
    )
    cid = create_res.json()["id"]

    # Cross-apartment resident cannot view complaint
    assert client.get(f"/api/v1/complaints/{cid}", headers=other_res_hdr).status_code == 403

    # Unsupported MIME rejected (415)
    bad_mime = client.post(
        f"/api/v1/complaints/{cid}/attachments",
        headers=res_hdr,
        files={"file": ("script.txt", b"hello", "text/plain")},
        data={"attachment_type": "issue_photo"},
    )
    assert bad_mime.status_code == 415

    # Valid PNG attachment succeeds and returns signed URL
    ok_upload = client.post(
        f"/api/v1/complaints/{cid}/attachments",
        headers=res_hdr,
        files={"file": ("leak.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
        data={"attachment_type": "issue_photo"},
    )
    assert ok_upload.status_code == 201
    assert ok_upload.json()["signed_url"].startswith("https://")


def test_admin_management_flows(env):
    client: TestClient = env["client"]
    admin_hdr = auth_header(env["admin_id"])

    # Verify pending resident
    verify_res = client.patch(
        f"/api/v1/manager/residents/{env['unverified_resident_id']}/verify",
        headers=admin_hdr,
        json={"verification_status": "verified"},
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["verification_status"] == "verified"

    # Approve pending provider and assign category
    approve_res = client.patch(
        f"/api/v1/manager/providers/{env['pending_provider_id']}/approval",
        headers=admin_hdr,
        json={
            "approval_status": "approved",
            "category_ids": [str(env["electrical_id"])],
        },
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["approval_status"] == "approved"
    assert approve_res.json()["categories"][0]["name"] == "Electrical"

    # Create announcement
    ann_res = client.post(
        "/api/v1/manager/announcements",
        headers=admin_hdr,
        json={
            "title": "Water tank maintenance",
            "content": "Scheduled tank cleaning on Sunday 9 AM to 12 PM.",
            "is_pinned": True,
        },
    )
    assert ann_res.status_code == 201
    anns = client.get("/api/v1/announcements", headers=auth_header(env["resident_id"])).json()
    assert anns["total"] == 1


def test_provider_signup_requires_admin_approval(env):
    client: TestClient = env["client"]

    apts = client.get("/api/v1/public/apartments")
    cats = client.get("/api/v1/public/categories")
    assert apts.status_code == 200 and len(apts.json()) == 2
    assert cats.status_code == 200 and len(cats.json()) == 2

    signup_res = client.post(
        "/api/v1/auth/provider-signup",
        json={
            "full_name": "Suresh HVAC",
            "email": "suresh.tech@apt1.test",
            "phone": "+919876543210",
            "password": "Password123!",
            "apartment_id": str(env["apt1_id"]),
            "category_ids": [str(env["plumbing_id"])],
        },
    )
    assert signup_res.status_code == 201
    body = signup_res.json()
    assert body["approval_status"] == "pending"
    new_uid = UUID(body["user_id"])

    # Duplicate email returns 409
    dup_res = client.post(
        "/api/v1/auth/provider-signup",
        json={
            "full_name": "Suresh Duplicate",
            "email": "suresh.tech@apt1.test",
            "phone": "",
            "password": "Password123!",
            "apartment_id": str(env["apt1_id"]),
            "category_ids": [str(env["plumbing_id"])],
        },
    )
    assert dup_res.status_code == 409

    # Pending provider cannot access /provider/available until admin approves
    assert client.get("/api/v1/provider/available", headers=auth_header(new_uid)).status_code == 403

    # Admin approves provider -> now allowed
    approve = client.patch(
        f"/api/v1/manager/providers/{new_uid}/approval",
        headers=auth_header(env["admin_id"]),
        json={"approval_status": "approved"},
    )
    assert approve.status_code == 200
    assert client.get("/api/v1/provider/available", headers=auth_header(new_uid)).status_code == 200


def test_admin_monthly_excel_export(env):
    from io import BytesIO

    from openpyxl import load_workbook

    client: TestClient = env["client"]
    res_hdr = auth_header(env["resident_id"])
    admin_hdr = auth_header(env["admin_id"])

    create_res = client.post(
        "/api/v1/complaints",
        headers=res_hdr,
        json={
            "category_id": str(env["plumbing_id"]),
            "title": "Lobby tap dripping",
            "description": "Tap in ground floor lobby needs washer replacement.",
            "location_label": "Block A Lobby",
            "priority": "medium",
        },
    )
    assert create_res.status_code == 201
    month_str = datetime.now(UTC).strftime("%Y-%m")

    # Resident cannot export admin report
    assert client.get(f"/api/v1/manager/complaints/export?month={month_str}", headers=res_hdr).status_code == 403

    # Admin downloads valid .xlsx workbook
    export_res = client.get(f"/api/v1/manager/complaints/export?month={month_str}", headers=admin_hdr)
    assert export_res.status_code == 200
    assert (
        export_res.headers["content-type"] == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    assert f"CivicSolu_Complaints_{month_str}.xlsx" in export_res.headers["content-disposition"]

    wb = load_workbook(BytesIO(export_res.content))
    assert wb.sheetnames == ["Monthly Summary", "Complaints"]
    assert wb["Monthly Summary"]["B6"].value == 1
    assert wb["Complaints"]["B2"].value == "Lobby tap dripping"


def test_feedback_and_rating_on_completed_work(env):
    from io import BytesIO

    from openpyxl import load_workbook

    client: TestClient = env["client"]
    res_hdr = auth_header(env["resident_id"])
    other_res_hdr = auth_header(env["other_apt_resident_id"])
    prov_hdr = auth_header(env["provider1_id"])
    admin_hdr = auth_header(env["admin_id"])

    # 1. Create complaint
    c = client.post(
        "/api/v1/complaints",
        headers=res_hdr,
        json={
            "category_id": str(env["plumbing_id"]),
            "title": "Bathroom tap loose",
            "description": "Tap handle needs tightening and washer check.",
            "location_label": "Unit A-101",
        },
    ).json()
    cid = c["id"]

    # 2. Cannot rate before completion (409)
    early = client.post(
        f"/api/v1/complaints/{cid}/feedback",
        headers=res_hdr,
        json={"rating": 5, "comment": "Too early"},
    )
    assert early.status_code == 409

    # 3. Provider accepts, starts, and completes work
    assert client.post(f"/api/v1/complaints/{cid}/accept", headers=prov_hdr).status_code == 200
    assert client.post(f"/api/v1/complaints/{cid}/start", headers=prov_hdr).status_code == 200
    assert (
        client.post(
            f"/api/v1/complaints/{cid}/complete",
            headers=prov_hdr,
            json={"completion_notes": "Replaced washer and tested seal."},
        ).status_code
        == 200
    )

    # 4. Other resident / provider cannot submit feedback (403)
    assert (
        client.post(
            f"/api/v1/complaints/{cid}/feedback",
            headers=other_res_hdr,
            json={"rating": 1, "comment": "Unauthorized"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/complaints/{cid}/feedback",
            headers=prov_hdr,
            json={"rating": 5, "comment": "Self rate"},
        ).status_code
        == 403
    )

    # 5. Submitting resident submits 5-star rating & feedback
    fb_res = client.post(
        f"/api/v1/complaints/{cid}/feedback",
        headers=res_hdr,
        json={"rating": 5, "comment": "Quick repair and very neat work!"},
    )
    assert fb_res.status_code == 201
    assert fb_res.json()["rating"] == 5

    # 6. Duplicate feedback rejected (409)
    assert (
        client.post(
            f"/api/v1/complaints/{cid}/feedback",
            headers=res_hdr,
            json={"rating": 4, "comment": "Second attempt"},
        ).status_code
        == 409
    )

    # 7. Detail, Provider /me & /provider/feedback, Admin providers, and Excel reflect rating
    detail = client.get(f"/api/v1/complaints/{cid}", headers=res_hdr).json()
    assert detail["feedback"]["rating"] == 5
    assert detail["feedback"]["comment"] == "Quick repair and very neat work!"

    prov_me = client.get("/api/v1/me", headers=prov_hdr).json()
    assert prov_me["average_rating"] == 5.0
    assert prov_me["rating_count"] == 1

    prov_fb = client.get("/api/v1/provider/feedback", headers=prov_hdr).json()
    assert prov_fb["total"] == 1
    assert prov_fb["items"][0]["comment"] == "Quick repair and very neat work!"

    admin_provs = client.get("/api/v1/manager/providers", headers=admin_hdr).json()["items"]
    p1 = next(p for p in admin_provs if p["user_id"] == str(env["provider1_id"]))
    assert p1["average_rating"] == 5.0
    assert p1["rating_count"] == 1

    month_str = datetime.now(UTC).strftime("%Y-%m")
    exp = client.get(f"/api/v1/manager/complaints/export?month={month_str}", headers=admin_hdr)
    wb = load_workbook(BytesIO(exp.content))
    assert wb["Complaints"]["P2"].value == 5
    assert wb["Complaints"]["Q2"].value == "Quick repair and very neat work!"


def test_admin_only_resident_creation(env):
    client: TestClient = env["client"]
    admin_hdr = auth_header(env["admin_id"])
    res_hdr = auth_header(env["resident_id"])
    units = client.get("/api/v1/manager/units", headers=admin_hdr).json()
    unit_id = units[0]["id"]

    # Non-admin cannot create resident accounts (403)
    forbidden_res = client.post(
        "/api/v1/manager/residents",
        headers=res_hdr,
        json={
            "full_name": "Unauthorized Resident",
            "email": "unauth.res@apt1.test",
            "phone": "+919800011122",
            "unit_id": unit_id,
            "password": "Password123!",
        },
    )
    assert forbidden_res.status_code == 403

    # Admin creates verified resident (201)
    created = client.post(
        "/api/v1/manager/residents",
        headers=admin_hdr,
        json={
            "full_name": "Karthik Resident",
            "email": "karthik@apt1.test",
            "phone": "+919800011122",
            "unit_id": unit_id,
            "password": "Password123!",
        },
    )
    assert created.status_code == 201
    body = created.json()
    assert body["email"] == "karthik@apt1.test"
    assert body["verification_status"] == "verified"

    # Duplicate email returns 409
    dup = client.post(
        "/api/v1/manager/residents",
        headers=admin_hdr,
        json={
            "full_name": "Karthik Duplicate",
            "email": "karthik@apt1.test",
            "phone": "+919800011122",
            "unit_id": unit_id,
            "password": "Password123!",
        },
    )
    assert dup.status_code == 409

    # Newly created resident can immediately submit a complaint
    new_res_hdr = auth_header(UUID(body["user_id"]), "karthik@apt1.test")
    post_c = client.post(
        "/api/v1/complaints",
        headers=new_res_hdr,
        json={
            "category_id": str(env["plumbing_id"]),
            "title": "Washroom tap issue",
            "description": "Tap handle is leaking steadily.",
            "location_label": "Unit A-101",
        },
    )
    assert post_c.status_code == 201


def test_all_complaints_me_too_and_confirm_reopen(env):
    client: TestClient = env["client"]
    admin_hdr = auth_header(env["admin_id"])
    res_hdr = auth_header(env["resident_id"])
    prov_hdr = auth_header(env["provider1_id"])

    # Admin creates a second verified resident in same apartment
    units = client.get("/api/v1/manager/units", headers=admin_hdr).json()
    res2_resp = client.post(
        "/api/v1/manager/residents",
        headers=admin_hdr,
        json={
            "full_name": "Neighbor Two",
            "email": "neighbor2@apt1.test",
            "phone": "+919876543210",
            "unit_id": units[0]["id"],
            "password": "Password123!",
        },
    )
    assert res2_resp.status_code == 201, res2_resp.text
    res2 = res2_resp.json()
    res2_hdr = auth_header(UUID(res2["user_id"]), "neighbor2@apt1.test")

    # Resident 1 files shared lift/water issue
    c = client.post(
        "/api/v1/complaints",
        headers=res_hdr,
        json={
            "category_id": str(env["plumbing_id"]),
            "title": "Main water pump pressure drop",
            "description": "Low water pressure across Block A floors 1 to 4.",
            "location_label": "Block A Pump Room",
            "priority": "high",
        },
    ).json()
    cid = c["id"]

    # Eligible provider automatically notified of new job
    prov_notifs = client.get("/api/v1/notifications", headers=prov_hdr).json()["items"]
    assert any(n["event_type"] == "new_job_available" and n["complaint_id"] == cid for n in prov_notifs)

    # Neighbor sees complaint in /complaints/apartment without filer PII
    apt_list = client.get("/api/v1/complaints/apartment", headers=res2_hdr).json()["items"]
    found = next(item for item in apt_list if item["id"] == cid)
    assert found["resident_name"] is None
    assert found["is_own_complaint"] is False
    assert found["me_too_count"] == 0

    # Original filer cannot vote "Me too" on own complaint (409)
    assert client.post(f"/api/v1/complaints/{cid}/me-too", headers=res_hdr).status_code == 409

    # Neighbor toggles "Me too" on -> count becomes 1
    mt1 = client.post(f"/api/v1/complaints/{cid}/me-too", headers=res2_hdr)
    assert mt1.status_code == 200
    assert mt1.json()["has_me_too"] is True
    assert mt1.json()["me_too_count"] == 1

    # Provider completes job -> resident reopens -> completes again -> resident confirms
    assert client.post(f"/api/v1/complaints/{cid}/accept", headers=prov_hdr).status_code == 200
    assert client.post(f"/api/v1/complaints/{cid}/start", headers=prov_hdr).status_code == 200
    assert (
        client.post(
            f"/api/v1/complaints/{cid}/complete",
            headers=prov_hdr,
            json={"completion_notes": "Replaced faulty valve"},
        ).status_code
        == 200
    )

    reopened = client.post(
        f"/api/v1/complaints/{cid}/reopen",
        headers=res_hdr,
        json={"reason": "Pressure still drops on 4th floor", "reassign": False},
    )
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "in_progress"
    assert reopened.json()["reopen_count"] == 1

    assert (
        client.post(
            f"/api/v1/complaints/{cid}/complete",
            headers=prov_hdr,
            json={"completion_notes": "Recalibrated pressure switch"},
        ).status_code
        == 200
    )
    confirmed = client.post(
        f"/api/v1/complaints/{cid}/confirm",
        headers=res_hdr,
        json={"remarks": "Pressure is normal now"},
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["resident_confirmed_at"] is not None

    # Admin Resident Preview & Provider Preview show complete activity
    res_preview = client.get(
        f"/api/v1/manager/residents/{res2['user_id']}/preview", headers=admin_hdr
    )
    assert res_preview.status_code == 200
    assert res_preview.json()["stats"]["me_too_count"] == 1

    prov_preview = client.get(
        f"/api/v1/manager/providers/{env['provider1_id']}/preview", headers=admin_hdr
    )
    assert prov_preview.status_code == 200
    assert prov_preview.json()["stats"]["confirmed_count"] >= 1
    assert prov_preview.json()["stats"]["reopened_count"] >= 1


def test_preventive_maintenance_escalation_and_push_tokens(env):
    client: TestClient = env["client"]
    admin_hdr = auth_header(env["admin_id"])
    res_hdr = auth_header(env["resident_id"])
    prov_hdr = auth_header(env["provider1_id"])
    store: InMemoryDataStore = env["store"]

    # Register push token
    tok_res = client.post(
        "/api/v1/me/push-tokens",
        headers=prov_hdr,
        json={"token": "fcm-demo-token-123456", "platform": "android", "device_label": "Pixel 8"},
    )
    assert tok_res.status_code == 201
    assert tok_res.json()["platform"] == "android"

    # Admin schedules due preventive task (e.g., Tank Cleaning)
    due_at = (datetime.now(UTC) - timedelta(minutes=5)).isoformat()
    sched = client.post(
        "/api/v1/manager/maintenance/schedules",
        headers=admin_hdr,
        json={
            "category_id": str(env["plumbing_id"]),
            "title": "Overhead Tank Cleaning",
            "description": "Quarterly sump and overhead tank chlorination & scrubbing.",
            "location_label": "Block A Terrace Tank",
            "priority": "medium",
            "frequency": "quarterly",
            "interval_days": 90,
            "next_run_at": due_at,
        },
    )
    assert sched.status_code == 201

    # Also simulate an unaccepted high-priority complaint older than 2 hrs and medium older than 24 hrs
    c_high = client.post(
        "/api/v1/complaints",
        headers=res_hdr,
        json={
            "category_id": str(env["electrical_id"]),
            "title": "Transformer feeder overheating",
            "description": "Main panel humming loudly.",
            "location_label": "Basement Electrical Room",
            "priority": "high",
        },
    ).json()
    store.complaints[UUID(c_high["id"])]["created_at"] = datetime.now(UTC) - timedelta(hours=3)

    c_med = client.post(
        "/api/v1/complaints",
        headers=res_hdr,
        json={
            "category_id": str(env["electrical_id"]),
            "title": "Corridor tube light flickering",
            "description": "Light flickers continuously on 2nd floor.",
            "location_label": "Block A 2nd Floor",
            "priority": "medium",
        },
    ).json()
    store.complaints[UUID(c_med["id"])]["created_at"] = datetime.now(UTC) - timedelta(hours=25)

    run_res = client.post("/api/v1/manager/maintenance/run-due", headers=admin_hdr)
    assert run_res.status_code == 200
    body = run_res.json()
    assert body["created_complaints"] == 1
    assert body["schedules_advanced"] == 1
    assert body["escalated_complaints"] == 2

    # Admin receives escalation notifications and dashboard shows escalated_count
    adm_notifs = client.get("/api/v1/notifications", headers=admin_hdr).json()["items"]
    esc_notifs = [n for n in adm_notifs if n["event_type"] == "complaint_escalated"]
    assert len(esc_notifs) == 2

    dash = client.get("/api/v1/manager/dashboard", headers=admin_hdr).json()
    assert dash["escalated_count"] == 2

    # Second run does not duplicate escalations or re-run future schedule
    run_res_2 = client.post("/api/v1/manager/maintenance/run-due", headers=admin_hdr)
    assert run_res_2.json()["created_complaints"] == 0
    assert run_res_2.json()["escalated_complaints"] == 0



def test_manager_signup_waiting_and_super_admin_approval_flow(env):
    client: TestClient = env["client"]
    super_admin_id = env["super_admin_id"]

    # 1. Public manager signup creates pending manager & inactive apartment
    signup_res = client.post(
        "/api/v1/auth/manager-signup",
        json={
            "full_name": "Arun Manager",
            "email": "arun.mgr@apt3.test",
            "phone": "+919876543210",
            "password": "Password123!",
            "apartment_name": "Emerald Enclave",
            "apartment_code": "EMR-03",
            "address": "10 Lake Road",
            "city": "Bengaluru",
        },
    )
    assert signup_res.status_code == 201, signup_res.text
    mgr_id = UUID(signup_res.json()["user_id"])
    apt_id = UUID(signup_res.json()["apartment_id"])
    assert signup_res.json()["approval_status"] == "pending"

    # Inactive apartment must not appear in public apartment signup list
    pub_apts = client.get("/api/v1/public/apartments").json()
    assert all(a["id"] != str(apt_id) for a in pub_apts)

    # Pending manager can call /me (for waiting screen) but is blocked from /manager/*
    me_res = client.get("/api/v1/me", headers=auth_header(mgr_id, "arun.mgr@apt3.test"))
    assert me_res.status_code == 200
    assert me_res.json()["manager_approval_status"] == "pending"
    assert me_res.json()["apartment"]["is_active"] is False

    dash_blocked = client.get("/api/v1/manager/dashboard", headers=auth_header(mgr_id, "arun.mgr@apt3.test"))
    assert dash_blocked.status_code == 403

    # 2. Super Admin approves manager -> activates apartment and unlocks /manager/*
    approve_res = client.patch(
        f"/api/v1/super-admin/managers/{mgr_id}/approval",
        headers=auth_header(super_admin_id, "superadmin123@gmail.com"),
        json={"approval_status": "approved"},
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["approval_status"] == "approved"
    assert approve_res.json()["apartment_is_active"] is True

    dash_ok = client.get("/api/v1/manager/dashboard", headers=auth_header(mgr_id, "arun.mgr@apt3.test"))
    assert dash_ok.status_code == 200


def test_cross_apartment_isolation_for_all_roles(env):
    client: TestClient = env["client"]
    res1_id = env["resident_id"]
    other_res_id = env["other_apt_resident_id"]
    other_prov_id = env["other_apt_provider_id"]
    other_mgr_id = env["other_apt_manager_id"]

    c_res = client.post(
        "/api/v1/complaints",
        headers=auth_header(res1_id, "res@apt1.test"),
        json={
            "category_id": str(env["plumbing_id"]),
            "title": "Main pipe leak",
            "description": "Water leaking near shaft",
            "location_label": "Block A Shaft",
            "priority": "high",
        },
    )
    assert c_res.status_code == 201
    comp_id = c_res.json()["id"]

    # Other apartment resident, provider, and manager are all denied
    assert client.get(f"/api/v1/complaints/{comp_id}", headers=auth_header(other_res_id)).status_code == 403
    assert client.get(f"/api/v1/complaints/{comp_id}", headers=auth_header(other_prov_id)).status_code == 403
    assert client.get(f"/api/v1/complaints/{comp_id}", headers=auth_header(other_mgr_id)).status_code == 403
    assert client.get(f"/api/v1/manager/residents/{res1_id}/preview", headers=auth_header(other_mgr_id)).status_code == 404


def test_super_admin_monitoring_and_category_control(env):
    client: TestClient = env["client"]
    super_admin_id = env["super_admin_id"]
    manager_id = env["admin_id"]
    apt1_id = env["apt1_id"]

    # Super Admin dashboard, apartments, all providers, read-only apartment data, audit logs
    sa_hdr = auth_header(super_admin_id, "superadmin123@gmail.com")
    assert client.get("/api/v1/super-admin/dashboard", headers=sa_hdr).status_code == 200
    assert client.get("/api/v1/super-admin/managers", headers=sa_hdr).status_code == 200
    assert client.get("/api/v1/super-admin/apartments", headers=sa_hdr).status_code == 200
    assert client.get("/api/v1/super-admin/providers", headers=sa_hdr).status_code == 200
    assert client.get(f"/api/v1/super-admin/apartments/{apt1_id}/residents", headers=sa_hdr).status_code == 200
    assert client.get(f"/api/v1/super-admin/apartments/{apt1_id}/providers", headers=sa_hdr).status_code == 200
    assert client.get(f"/api/v1/super-admin/apartments/{apt1_id}/complaints", headers=sa_hdr).status_code == 200

    # Super Admin cannot use /manager/* and Apartment Manager cannot use /super-admin/*
    assert client.get("/api/v1/manager/dashboard", headers=sa_hdr).status_code == 403
    assert client.get("/api/v1/super-admin/dashboard", headers=auth_header(manager_id)).status_code == 403

    # Only Super Admin can create shared categories
    cat_res = client.post(
        "/api/v1/super-admin/categories",
        headers=sa_hdr,
        json={
            "slug": "pest-control",
            "name": "Pest Control",
            "description": "Termite and rodent treatment",
            "icon_name": "Bug",
        },
    )
    assert cat_res.status_code == 201
    assert len(client.get("/api/v1/super-admin/audit-logs", headers=sa_hdr).json()["items"]) >= 1


def test_suspended_manager_and_deactivated_apartment_blocked(env):
    client: TestClient = env["client"]
    super_admin_id = env["super_admin_id"]
    manager_id = env["admin_id"]
    resident_id = env["resident_id"]
    apt1_id = env["apt1_id"]
    sa_hdr = auth_header(super_admin_id, "superadmin123@gmail.com")

    # Suspend manager -> blocked from /manager/dashboard
    susp = client.patch(
        f"/api/v1/super-admin/managers/{manager_id}/approval",
        headers=sa_hdr,
        json={"approval_status": "suspended"},
    )
    assert susp.status_code == 200
    assert client.get("/api/v1/manager/dashboard", headers=auth_header(manager_id)).status_code == 403

    # Deactivate apartment -> resident blocked from complaints/categories
    deact = client.patch(
        f"/api/v1/super-admin/apartments/{apt1_id}",
        headers=sa_hdr,
        json={"is_active": False},
    )
    assert deact.status_code == 200
    assert client.get("/api/v1/complaints/me", headers=auth_header(resident_id)).status_code == 403
    assert client.get("/api/v1/categories", headers=auth_header(resident_id)).status_code == 403
