from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any, Protocol
from uuid import UUID, uuid4

from supabase import Client, create_client

from app.core.config import Settings
from app.core.errors import AppError, ConflictError, ForbiddenError, NotFoundError, ValidationAppError
from app.schemas.admin import (
    ActivityTimelineEntry,
    AdminCreateResidentRequest,
    AdminDashboardMetrics,
    AnnouncementItem,
    BlockItem,
    CategoryCount,
    MaintenanceRunResult,
    NotificationItem,
    PreventiveScheduleCreateRequest,
    PreventiveScheduleItem,
    PreventiveScheduleUpdateRequest,
    ProviderActivityStats,
    ProviderAdminItem,
    ProviderPreviewResponse,
    PushTokenItem,
    PushTokenRegisterRequest,
    ResidentActivityStats,
    ResidentAdminItem,
    ResidentPreviewResponse,
    StatusCount,
    UnitAdminItem,
)
from app.schemas.auth import (
    ApartmentSummary,
    CategorySummary,
    ManagerSignupRequest,
    ManagerSignupResponse,
    MeResponse,
    ProviderSignupRequest,
    ProviderSignupResponse,
    UnitSummary,
)
from app.schemas.common import (
    AppRole,
    AttachmentType,
    ComplaintPriority,
    ComplaintStatus,
    ManagerApprovalStatus,
    ProviderApprovalStatus,
    RecurrenceFrequency,
    VerificationStatus,
)
from app.schemas.complaints import (
    AttachmentItem,
    ComplaintDetailResponse,
    ComplaintFeedbackItem,
    ComplaintSummary,
    MeTooResponse,
    ProviderPublicSummary,
    ResidentBrief,
    StatusHistoryItem,
)
from app.schemas.super_admin import (
    ApartmentMetricsRow,
    AuditLogItem,
    ManagerAdminItem,
    ManagerPreviewResponse,
    SuperAdminApartmentCreateRequest,
    SuperAdminApartmentItem,
    SuperAdminApartmentUpdateRequest,
    SuperAdminDashboardMetrics,
)
from app.services.push import PushDispatcher


@dataclass
class AuthProfileContext:
    user_id: UUID
    email: str
    full_name: str
    phone: str
    role: AppRole
    apartment_id: UUID | None
    is_active: bool
    apartment_is_active: bool = True
    verification_status: VerificationStatus | None = None
    unit_id: UUID | None = None
    approval_status: ProviderApprovalStatus | None = None
    manager_approval_status: ManagerApprovalStatus | None = None
    is_available: bool | None = None
    eligible_category_ids: tuple[UUID, ...] = ()


class DataStore(Protocol):
    def health_check(self) -> bool: ...
    def get_auth_context(self, user_id: UUID) -> AuthProfileContext | None: ...
    def get_me(self, ctx: AuthProfileContext) -> MeResponse: ...
    def list_categories(self, include_inactive: bool = False) -> list[CategorySummary]: ...

    # Complaints
    def create_complaint(
        self,
        ctx: AuthProfileContext,
        category_id: UUID,
        title: str,
        description: str,
        location_label: str,
        priority: ComplaintPriority,
    ) -> ComplaintDetailResponse: ...

    def list_resident_complaints(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        search: str | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]: ...

    def list_apartment_complaints(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        category_id: UUID | None,
        search: str | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]: ...

    def toggle_me_too(self, ctx: AuthProfileContext, complaint_id: UUID) -> MeTooResponse: ...

    def confirm_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, remarks: str | None
    ) -> ComplaintDetailResponse: ...

    def reopen_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, reason: str, reassign: bool
    ) -> ComplaintDetailResponse: ...

    def list_provider_available(
        self,
        ctx: AuthProfileContext,
        category_id: UUID | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]: ...

    def list_provider_tasks(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]: ...

    def get_complaint_detail(self, ctx: AuthProfileContext, complaint_id: UUID) -> ComplaintDetailResponse: ...

    def accept_complaint(self, ctx: AuthProfileContext, complaint_id: UUID) -> ComplaintDetailResponse: ...

    def start_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, remarks: str | None
    ) -> ComplaintDetailResponse: ...

    def complete_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, completion_notes: str
    ) -> ComplaintDetailResponse: ...

    def add_attachment(
        self,
        ctx: AuthProfileContext,
        complaint_id: UUID,
        attachment_type: AttachmentType,
        filename: str,
        mime_type: str,
        content: bytes,
    ) -> AttachmentItem: ...

    # Notifications & Announcements
    def list_notifications(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[NotificationItem], int]: ...

    def mark_notification_read(self, ctx: AuthProfileContext, notification_id: UUID) -> NotificationItem: ...

    def list_announcements(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[AnnouncementItem], int]: ...

    # Admin
    def get_admin_dashboard(self, ctx: AuthProfileContext) -> AdminDashboardMetrics: ...

    def list_admin_complaints(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        category_id: UUID | None,
        provider_id: UUID | None,
        search: str | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]: ...

    def list_admin_residents(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[ResidentAdminItem], int]: ...

    def verify_resident(
        self, ctx: AuthProfileContext, resident_user_id: UUID, status_val: VerificationStatus
    ) -> ResidentAdminItem: ...

    def create_admin_resident(
        self, ctx: AuthProfileContext, payload: AdminCreateResidentRequest
    ) -> ResidentAdminItem: ...

    def list_admin_providers(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[ProviderAdminItem], int]: ...

    def update_provider_approval(
        self,
        ctx: AuthProfileContext,
        provider_user_id: UUID,
        approval_status: ProviderApprovalStatus,
        category_ids: list[UUID] | None,
    ) -> ProviderAdminItem: ...

    def list_admin_blocks(self, ctx: AuthProfileContext) -> list[BlockItem]: ...
    def create_admin_block(self, ctx: AuthProfileContext, name: str) -> BlockItem: ...
    def list_admin_units(self, ctx: AuthProfileContext) -> list[UnitAdminItem]: ...
    def create_admin_unit(
        self, ctx: AuthProfileContext, block_id: UUID, unit_number: str, floor: str
    ) -> UnitAdminItem: ...

    def create_admin_category(
        self,
        slug: str,
        name: str,
        description: str,
        icon_name: str,
        actor: AuthProfileContext | None = None,
    ) -> CategorySummary: ...

    def update_admin_category(
        self,
        category_id: UUID,
        name: str | None,
        description: str | None,
        icon_name: str | None,
        is_active: bool | None,
        actor: AuthProfileContext | None = None,
    ) -> CategorySummary: ...

    def create_admin_announcement(
        self,
        ctx: AuthProfileContext,
        title: str,
        content: str,
        is_pinned: bool,
        expires_at: datetime | None,
    ) -> AnnouncementItem: ...

    def list_public_apartments(self) -> list[ApartmentSummary]: ...

    def register_service_provider(self, payload: ProviderSignupRequest) -> ProviderSignupResponse: ...

    def register_apartment_manager(self, payload: ManagerSignupRequest) -> ManagerSignupResponse: ...

    def get_monthly_complaint_export(
        self, ctx: AuthProfileContext, year: int, month: int
    ) -> tuple[ApartmentSummary, list[ComplaintDetailResponse]]: ...

    def submit_feedback(
        self, ctx: AuthProfileContext, complaint_id: UUID, rating: int, comment: str
    ) -> ComplaintFeedbackItem: ...

    def list_provider_feedback(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[ComplaintFeedbackItem], int]: ...

    def register_push_token(
        self, ctx: AuthProfileContext, payload: PushTokenRegisterRequest
    ) -> PushTokenItem: ...

    def get_resident_preview(
        self, ctx: AuthProfileContext, resident_user_id: UUID
    ) -> ResidentPreviewResponse: ...

    def get_provider_preview(
        self, ctx: AuthProfileContext, provider_user_id: UUID
    ) -> ProviderPreviewResponse: ...

    def list_maintenance_schedules(
        self, ctx: AuthProfileContext, include_inactive: bool = False
    ) -> list[PreventiveScheduleItem]: ...

    def create_maintenance_schedule(
        self, ctx: AuthProfileContext, payload: PreventiveScheduleCreateRequest
    ) -> PreventiveScheduleItem: ...

    def update_maintenance_schedule(
        self, ctx: AuthProfileContext, schedule_id: UUID, payload: PreventiveScheduleUpdateRequest
    ) -> PreventiveScheduleItem: ...

    def delete_maintenance_schedule(self, ctx: AuthProfileContext, schedule_id: UUID) -> None: ...

    def run_automation_cycle(self, apartment_id: UUID | None = None) -> MaintenanceRunResult: ...

    # Super Admin
    def get_super_admin_dashboard(self, ctx: AuthProfileContext) -> SuperAdminDashboardMetrics: ...
    def list_managers(
        self,
        ctx: AuthProfileContext,
        approval_status: ManagerApprovalStatus | None,
        search: str | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ManagerAdminItem], int]: ...
    def get_manager_preview(
        self, ctx: AuthProfileContext, manager_user_id: UUID
    ) -> ManagerPreviewResponse: ...
    def update_manager_approval(
        self,
        ctx: AuthProfileContext,
        manager_user_id: UUID,
        approval_status: ManagerApprovalStatus,
    ) -> ManagerAdminItem: ...
    def list_super_admin_apartments(self, ctx: AuthProfileContext) -> list[SuperAdminApartmentItem]: ...
    def create_super_admin_apartment(
        self, ctx: AuthProfileContext, payload: SuperAdminApartmentCreateRequest
    ) -> SuperAdminApartmentItem: ...
    def update_super_admin_apartment(
        self,
        ctx: AuthProfileContext,
        apartment_id: UUID,
        payload: SuperAdminApartmentUpdateRequest,
    ) -> SuperAdminApartmentItem: ...
    def assign_apartment_manager(
        self, ctx: AuthProfileContext, apartment_id: UUID, manager_user_id: UUID
    ) -> SuperAdminApartmentItem: ...
    def list_apartment_residents_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID, page: int, page_size: int
    ) -> tuple[list[ResidentAdminItem], int]: ...
    def list_apartment_providers_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID, page: int, page_size: int
    ) -> tuple[list[ProviderAdminItem], int]: ...
    def list_apartment_complaints_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID, page: int, page_size: int
    ) -> tuple[list[ComplaintSummary], int]: ...
    def list_all_providers_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID | None, page: int, page_size: int
    ) -> tuple[list[ProviderAdminItem], int]: ...
    def list_audit_logs(
        self, ctx: AuthProfileContext, apartment_id: UUID | None, page: int, page_size: int
    ) -> tuple[list[AuditLogItem], int]: ...


def _single_or_none(query: Any) -> dict[str, Any] | None:
    """Safely fetch zero or one row without triggering postgrest-py maybe_single NoneType errors."""
    res = query.limit(1).execute()
    rows = res.data if res and res.data else []
    return rows[0] if rows else None


class SupabaseDataStore:
    """Production DataStore backed by Supabase PostgreSQL + RPC + Storage."""

    def __init__(self, settings: Settings) -> None:
        if not settings.supabase_url or not settings.supabase_secret_key:
            raise RuntimeError("SUPABASE_URL and SUPABASE_SECRET_KEY must be configured")
        self._settings = settings
        self._client: Client = create_client(settings.supabase_url, settings.supabase_secret_key)
        self._push = PushDispatcher(settings)

    def health_check(self) -> bool:
        resp = self._client.table("categories").select("id").limit(1).execute()
        return resp.data is not None

    def get_auth_context(self, user_id: UUID) -> AuthProfileContext | None:
        profile = _single_or_none(self._client.table("profiles").select("*").eq("id", str(user_id)))
        if not profile:
            return None

        role = AppRole(profile["role"])
        raw_apt_id = profile.get("apartment_id")
        apartment_id = UUID(raw_apt_id) if raw_apt_id else None
        apartment_is_active = True
        if apartment_id is not None:
            apt_row = _single_or_none(
                self._client.table("apartments").select("is_active").eq("id", str(apartment_id))
            )
            apartment_is_active = bool(apt_row and apt_row.get("is_active", False))

        verification_status: VerificationStatus | None = None
        unit_id: UUID | None = None
        approval_status: ProviderApprovalStatus | None = None
        manager_approval_status: ManagerApprovalStatus | None = None
        is_available: bool | None = None
        eligible_ids: tuple[UUID, ...] = ()

        if role == AppRole.RESIDENT:
            r_data = _single_or_none(self._client.table("residents").select("*").eq("user_id", str(user_id)))
            if r_data:
                verification_status = VerificationStatus(r_data["verification_status"])
                unit_id = UUID(r_data["unit_id"])
        elif role == AppRole.SERVICE_PROVIDER:
            p_data = _single_or_none(
                self._client.table("service_providers").select("*").eq("user_id", str(user_id))
            )
            if p_data:
                approval_status = ProviderApprovalStatus(p_data["approval_status"])
                is_available = bool(p_data["is_available"])
            cat_res = (
                self._client.table("provider_categories")
                .select("category_id")
                .eq("provider_id", str(user_id))
                .execute()
            )
            eligible_ids = tuple(UUID(row["category_id"]) for row in (cat_res.data or []))
        elif role == AppRole.APARTMENT_MANAGER:
            m_data = _single_or_none(
                self._client.table("apartment_managers").select("approval_status").eq("user_id", str(user_id))
            )
            manager_approval_status = (
                ManagerApprovalStatus(m_data["approval_status"])
                if m_data
                else ManagerApprovalStatus.PENDING
            )

        return AuthProfileContext(
            user_id=UUID(profile["id"]),
            email=profile["email"],
            full_name=profile["full_name"],
            phone=profile["phone"],
            role=role,
            apartment_id=apartment_id,
            is_active=bool(profile["is_active"]),
            apartment_is_active=apartment_is_active,
            verification_status=verification_status,
            unit_id=unit_id,
            approval_status=approval_status,
            manager_approval_status=manager_approval_status,
            is_available=is_available,
            eligible_category_ids=eligible_ids,
        )

    def get_me(self, ctx: AuthProfileContext) -> MeResponse:
        apartment: ApartmentSummary | None = None
        if ctx.apartment_id is not None:
            apt_row = (
                self._client.table("apartments")
                .select("*")
                .eq("id", str(ctx.apartment_id))
                .single()
                .execute()
                .data
            )
            apartment = ApartmentSummary(**apt_row)

        unit_summary: UnitSummary | None = None
        if ctx.unit_id:
            unit_row = (
                self._client.table("units")
                .select("id, block_id, unit_number, floor, blocks(name)")
                .eq("id", str(ctx.unit_id))
                .single()
                .execute()
                .data
            )
            block_name = (unit_row.get("blocks") or {}).get("name", "")
            unit_summary = UnitSummary(
                id=UUID(unit_row["id"]),
                block_id=UUID(unit_row["block_id"]),
                block_name=block_name,
                unit_number=unit_row["unit_number"],
                floor=unit_row["floor"],
            )

        eligible_cats: list[CategorySummary] = []
        if ctx.eligible_category_ids:
            cats = self.list_categories(include_inactive=False)
            allowed = set(ctx.eligible_category_ids)
            eligible_cats = [c for c in cats if c.id in allowed]

        avg_rating: float | None = None
        rating_count = 0
        if ctx.role == AppRole.SERVICE_PROVIDER:
            stats = self._get_provider_rating_stats([str(ctx.user_id)])
            avg_rating, rating_count = stats.get(str(ctx.user_id), (None, 0))

        return MeResponse(
            id=ctx.user_id,
            email=ctx.email,
            full_name=ctx.full_name,
            phone=ctx.phone,
            role=ctx.role,
            is_active=ctx.is_active,
            apartment=apartment,
            unit=unit_summary,
            verification_status=ctx.verification_status,
            approval_status=ctx.approval_status,
            manager_approval_status=ctx.manager_approval_status,
            is_available=ctx.is_available,
            eligible_categories=eligible_cats,
            average_rating=avg_rating,
            rating_count=rating_count,
        )

    def list_categories(self, include_inactive: bool = False) -> list[CategorySummary]:
        query = self._client.table("categories").select("*").order("sort_order")
        if not include_inactive:
            query = query.eq("is_active", True)
        rows = query.execute().data or []
        return [CategorySummary(**row) for row in rows]

    def _get_me_too_stats(
        self, complaint_ids: list[str], current_user_id: UUID | None
    ) -> tuple[dict[str, int], set[str]]:
        if not complaint_ids:
            return {}, set()
        counts: dict[str, int] = {}
        joined: set[str] = set()
        try:
            votes = (
                self._client.table("complaint_me_too")
                .select("complaint_id, user_id")
                .in_("complaint_id", complaint_ids)
                .execute()
                .data
                or []
            )
        except Exception:
            return counts, joined
        uid_str = str(current_user_id) if current_user_id else None
        for v in votes:
            cid = v["complaint_id"]
            counts[cid] = counts.get(cid, 0) + 1
            if uid_str and v["user_id"] == uid_str:
                joined.add(cid)
        return counts, joined

    def _hydrate_complaints(
        self,
        rows: list[dict[str, Any]],
        include_resident_pii: bool,
        current_user_id: UUID | None = None,
    ) -> list[ComplaintSummary]:
        if not rows:
            return []

        complaint_ids = [row["id"] for row in rows]
        cat_ids = list({row["category_id"] for row in rows})
        cats_data = (
            self._client.table("categories").select("id, name, slug").in_("id", cat_ids).execute().data or []
        )
        cat_map = {c["id"]: c for c in cats_data}
        me_too_counts, me_too_joined = self._get_me_too_stats(complaint_ids, current_user_id)

        uid_str = str(current_user_id) if current_user_id else None
        profile_ids: set[str] = set()
        unit_ids: set[str] = set()
        for row in rows:
            if row.get("assigned_provider_id"):
                profile_ids.add(row["assigned_provider_id"])
            can_see_row_pii = include_resident_pii or (uid_str is not None and row["resident_id"] == uid_str)
            if can_see_row_pii:
                profile_ids.add(row["resident_id"])
                if row.get("unit_id"):
                    unit_ids.add(row["unit_id"])

        prof_map: dict[str, dict[str, Any]] = {}
        if profile_ids:
            profs = (
                self._client.table("profiles")
                .select("id, full_name, phone")
                .in_("id", list(profile_ids))
                .execute()
                .data
                or []
            )
            prof_map = {p["id"]: p for p in profs}

        unit_map: dict[str, dict[str, Any]] = {}
        if unit_ids:
            units = (
                self._client.table("units").select("id, unit_number").in_("id", list(unit_ids)).execute().data
                or []
            )
            unit_map = {u["id"]: u for u in units}

        summaries: list[ComplaintSummary] = []
        for r in rows:
            cat = cat_map.get(r["category_id"], {"name": "Maintenance", "slug": "general"})
            prov = prof_map.get(r.get("assigned_provider_id") or "")
            can_see_row_pii = include_resident_pii or (uid_str is not None and r["resident_id"] == uid_str)
            res_prof = prof_map.get(r["resident_id"]) if can_see_row_pii else None
            unit_row = unit_map.get(r.get("unit_id") or "") if can_see_row_pii else None
            summaries.append(
                ComplaintSummary(
                    id=UUID(r["id"]),
                    complaint_code=r["complaint_code"],
                    apartment_id=UUID(r["apartment_id"]),
                    category_id=UUID(r["category_id"]),
                    category_name=cat["name"],
                    category_slug=cat["slug"],
                    title=r["title"],
                    description=r["description"],
                    location_label=r["location_label"],
                    priority=ComplaintPriority(r["priority"]),
                    status=ComplaintStatus(r["status"]),
                    assigned_provider_id=(
                        UUID(r["assigned_provider_id"]) if r.get("assigned_provider_id") else None
                    ),
                    assigned_provider_name=prov["full_name"] if prov else None,
                    resident_name=res_prof["full_name"] if res_prof else None,
                    unit_number=unit_row["unit_number"] if unit_row else None,
                    me_too_count=me_too_counts.get(r["id"], int(r.get("me_too_count") or 0)),
                    has_me_too=r["id"] in me_too_joined,
                    resident_confirmed_at=r.get("resident_confirmed_at"),
                    reopen_count=int(r.get("reopen_count") or 0),
                    last_reopened_at=r.get("last_reopened_at"),
                    escalated_at=r.get("escalated_at"),
                    is_preventive=bool(r.get("is_preventive", False)),
                    schedule_id=UUID(r["schedule_id"]) if r.get("schedule_id") else None,
                    is_own_complaint=(r["resident_id"] == uid_str) if uid_str else None,
                    created_at=r["created_at"],
                    accepted_at=r.get("accepted_at"),
                    started_at=r.get("started_at"),
                    completed_at=r.get("completed_at"),
                    updated_at=r["updated_at"],
                )
            )
        return summaries

    def _build_detail(self, ctx: AuthProfileContext, row: dict[str, Any]) -> ComplaintDetailResponse:
        include_resident_pii = (
            ctx.role in {AppRole.APARTMENT_MANAGER, AppRole.SUPER_ADMIN}
            or (ctx.role == AppRole.RESIDENT and row["resident_id"] == str(ctx.user_id))
            or (ctx.role == AppRole.SERVICE_PROVIDER and row.get("assigned_provider_id") == str(ctx.user_id))
        )
        summary = self._hydrate_complaints(
            [row], include_resident_pii=include_resident_pii, current_user_id=ctx.user_id
        )[0]

        assigned_provider: ProviderPublicSummary | None = None
        if row.get("assigned_provider_id"):
            p_data = _single_or_none(
                self._client.table("profiles").select("id, full_name, phone").eq("id", row["assigned_provider_id"])
            )
            if p_data:
                assigned_provider = ProviderPublicSummary(
                    id=UUID(p_data["id"]),
                    full_name=p_data["full_name"],
                    phone=p_data["phone"] or None,
                )

        resident_brief: ResidentBrief | None = None
        if include_resident_pii:
            r_data = _single_or_none(
                self._client.table("profiles").select("id, full_name").eq("id", row["resident_id"])
            )
            unit_number = None
            block_name = None
            if row.get("unit_id"):
                u_data = _single_or_none(
                    self._client.table("units").select("unit_number, blocks(name)").eq("id", row["unit_id"])
                )
                if u_data:
                    unit_number = u_data["unit_number"]
                    block_name = (u_data.get("blocks") or {}).get("name")
            if r_data:
                resident_brief = ResidentBrief(
                    id=UUID(r_data["id"]),
                    full_name=r_data["full_name"],
                    unit_number=unit_number,
                    block_name=block_name,
                )

        hist_rows = (
            self._client.table("status_history")
            .select("*")
            .eq("complaint_id", row["id"])
            .order("created_at")
            .execute()
            .data
            or []
        )
        actor_ids = list({h["actor_id"] for h in hist_rows})
        actor_map: dict[str, str] = {}
        if actor_ids:
            a_rows = (
                self._client.table("profiles").select("id, full_name").in_("id", actor_ids).execute().data or []
            )
            actor_map = {a["id"]: a["full_name"] for a in a_rows}

        history = [
            StatusHistoryItem(
                id=UUID(h["id"]),
                old_status=ComplaintStatus(h["old_status"]) if h.get("old_status") else None,
                new_status=ComplaintStatus(h["new_status"]),
                actor_id=UUID(h["actor_id"]),
                actor_name=actor_map.get(h["actor_id"], "System"),
                actor_role=AppRole(h["actor_role"]),
                remarks=h.get("remarks"),
                created_at=h["created_at"],
            )
            for h in hist_rows
        ]

        att_rows = (
            self._client.table("attachments")
            .select("*")
            .eq("complaint_id", row["id"])
            .order("created_at")
            .execute()
            .data
            or []
        )
        attachments: list[AttachmentItem] = []
        for a in att_rows:
            signed_url = None
            try:
                signed = self._client.storage.from_(self._settings.storage_bucket).create_signed_url(
                    a["storage_path"], 300
                )
                signed_url = signed.get("signedURL") or signed.get("signedUrl")
            except Exception:
                signed_url = None
            attachments.append(
                AttachmentItem(
                    id=UUID(a["id"]),
                    complaint_id=UUID(a["complaint_id"]),
                    uploaded_by=UUID(a["uploaded_by"]),
                    attachment_type=AttachmentType(a["attachment_type"]),
                    mime_type=a["mime_type"],
                    byte_size=a["byte_size"],
                    signed_url=signed_url,
                    created_at=a["created_at"],
                )
            )

        feedback_map = self._get_feedback_for_complaints([row["id"]])

        return ComplaintDetailResponse(
            **summary.model_dump(),
            completion_notes=row.get("completion_notes"),
            assigned_provider=assigned_provider,
            resident=resident_brief,
            history=history,
            attachments=attachments,
            feedback=feedback_map.get(row["id"]),
        )

    def create_complaint(
        self,
        ctx: AuthProfileContext,
        category_id: UUID,
        title: str,
        description: str,
        location_label: str,
        priority: ComplaintPriority,
    ) -> ComplaintDetailResponse:
        try:
            rpc_res = self._client.rpc(
                "create_complaint_with_history",
                {
                    "p_resident_id": str(ctx.user_id),
                    "p_category_id": str(category_id),
                    "p_title": title,
                    "p_description": description,
                    "p_location_label": location_label,
                    "p_priority": priority.value,
                },
            ).execute()
        except Exception as exc:
            msg = str(exc)
            if "INVALID_CATEGORY" in msg:
                raise ValidationAppError("Selected maintenance category is invalid or inactive") from exc
            if "FORBIDDEN" in msg:
                raise ForbiddenError("Only verified residents can submit complaints") from exc
            raise

        row = rpc_res.data
        if isinstance(row, list):
            row = row[0]
        try:
            self._notify_eligible_providers_for_complaint(row)
        except Exception:
            pass
        return self._build_detail(ctx, row)

    def _notify_eligible_providers_for_complaint(self, complaint_row: dict[str, Any]) -> None:
        apt_id = complaint_row["apartment_id"]
        cat_id = complaint_row["category_id"]
        cat_links = (
            self._client.table("provider_categories")
            .select("provider_id")
            .eq("category_id", cat_id)
            .execute()
            .data
            or []
        )
        candidate_ids = [r["provider_id"] for r in cat_links]
        if not candidate_ids:
            return
        approved = (
            self._client.table("service_providers")
            .select("user_id")
            .eq("apartment_id", apt_id)
            .eq("approval_status", ProviderApprovalStatus.APPROVED.value)
            .in_("user_id", candidate_ids)
            .execute()
            .data
            or []
        )
        provider_ids = [r["user_id"] for r in approved]
        if not provider_ids:
            return

        title = f"New {complaint_row['priority'].upper()} Job Available"
        message = (
            f"{complaint_row['complaint_code']}: {complaint_row['title']} at {complaint_row['location_label']}."
        )
        notifs = [
            {
                "recipient_id": pid,
                "apartment_id": apt_id,
                "complaint_id": complaint_row["id"],
                "event_type": "new_job_available",
                "title": title,
                "message": message,
            }
            for pid in provider_ids
        ]
        self._client.table("notifications").insert(notifs).execute()

        try:
            tokens = (
                self._client.table("device_push_tokens")
                .select("token, platform")
                .in_("user_id", provider_ids)
                .eq("is_active", True)
                .execute()
                .data
                or []
            )
            self._push.send_to_tokens(
                tokens,
                title=title,
                body=message,
                data={"complaint_id": complaint_row["id"], "event_type": "new_job_available"},
            )
        except Exception:
            pass

    def list_resident_complaints(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        search: str | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]:
        offset = (page - 1) * page_size
        query = (
            self._client.table("complaints")
            .select("*", count="exact")
            .eq("apartment_id", str(ctx.apartment_id))
            .eq("resident_id", str(ctx.user_id))
            .order("created_at", desc=True)
        )
        if status_filter:
            query = query.eq("status", status_filter.value)
        if search:
            q = search.strip()
            query = query.or_(f"title.ilike.%{q}%,complaint_code.ilike.%{q}%")

        res = query.range(offset, offset + page_size - 1).execute()
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)
        return self._hydrate_complaints(rows, include_resident_pii=True, current_user_id=ctx.user_id), total

    def list_apartment_complaints(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        category_id: UUID | None,
        search: str | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]:
        offset = (page - 1) * page_size
        query = (
            self._client.table("complaints")
            .select("*", count="exact")
            .eq("apartment_id", str(ctx.apartment_id))
            .order("created_at", desc=True)
        )
        if status_filter:
            query = query.eq("status", status_filter.value)
        if category_id:
            query = query.eq("category_id", str(category_id))
        if search:
            q = search.strip()
            query = query.or_(f"title.ilike.%{q}%,complaint_code.ilike.%{q}%,location_label.ilike.%{q}%")

        res = query.range(offset, offset + page_size - 1).execute()
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)
        return self._hydrate_complaints(rows, include_resident_pii=False, current_user_id=ctx.user_id), total

    def toggle_me_too(self, ctx: AuthProfileContext, complaint_id: UUID) -> MeTooResponse:
        row = _single_or_none(self._client.table("complaints").select("*").eq("id", str(complaint_id)))
        if not row:
            raise NotFoundError("Complaint not found")
        if UUID(row["apartment_id"]) != ctx.apartment_id:
            raise ForbiddenError("Cross-apartment access is denied")
        if row["resident_id"] == str(ctx.user_id):
            raise ConflictError("You already submitted this complaint")

        existing = _single_or_none(
            self._client.table("complaint_me_too")
            .select("id")
            .eq("complaint_id", str(complaint_id))
            .eq("user_id", str(ctx.user_id))
        )
        if existing:
            self._client.table("complaint_me_too").delete().eq("id", existing["id"]).execute()
            has_me_too = False
        else:
            self._client.table("complaint_me_too").insert(
                {
                    "complaint_id": str(complaint_id),
                    "apartment_id": str(ctx.apartment_id),
                    "user_id": str(ctx.user_id),
                }
            ).execute()
            has_me_too = True

        votes = (
            self._client.table("complaint_me_too")
            .select("id", count="exact")
            .eq("complaint_id", str(complaint_id))
            .execute()
        )
        count = votes.count if votes.count is not None else len(votes.data or [])
        try:
            self._client.table("complaints").update({"me_too_count": count}).eq("id", str(complaint_id)).execute()
        except Exception:
            pass
        return MeTooResponse(complaint_id=complaint_id, me_too_count=count, has_me_too=has_me_too)

    def confirm_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, remarks: str | None
    ) -> ComplaintDetailResponse:
        row = _single_or_none(self._client.table("complaints").select("*").eq("id", str(complaint_id)))
        if not row:
            raise NotFoundError("Complaint not found")
        if UUID(row["apartment_id"]) != ctx.apartment_id or row["resident_id"] != str(ctx.user_id):
            raise ForbiddenError("Only the submitting resident can confirm completion")
        if row["status"] != ComplaintStatus.COMPLETED.value:
            raise ConflictError("Only completed complaints can be confirmed")
        if row.get("resident_confirmed_at"):
            return self._build_detail(ctx, row)

        now_iso = datetime.now(UTC).isoformat()
        updated = (
            self._client.table("complaints")
            .update({"resident_confirmed_at": now_iso, "updated_at": now_iso})
            .eq("id", str(complaint_id))
            .execute()
            .data[0]
        )
        note = (remarks or "").strip() or "Resident confirmed the repair"
        self._client.table("status_history").insert(
            {
                "complaint_id": str(complaint_id),
                "old_status": ComplaintStatus.COMPLETED.value,
                "new_status": ComplaintStatus.COMPLETED.value,
                "actor_id": str(ctx.user_id),
                "actor_role": ctx.role.value,
                "remarks": note,
            }
        ).execute()

        if row.get("assigned_provider_id"):
            self._client.table("notifications").insert(
                {
                    "recipient_id": row["assigned_provider_id"],
                    "apartment_id": str(ctx.apartment_id),
                    "complaint_id": str(complaint_id),
                    "event_type": "complaint_confirmed",
                    "title": "Resolution Confirmed",
                    "message": f"{ctx.full_name} confirmed your work on {row['complaint_code']}.",
                }
            ).execute()
        return self._build_detail(ctx, updated)

    def reopen_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, reason: str, reassign: bool
    ) -> ComplaintDetailResponse:
        row = _single_or_none(self._client.table("complaints").select("*").eq("id", str(complaint_id)))
        if not row:
            raise NotFoundError("Complaint not found")
        if UUID(row["apartment_id"]) != ctx.apartment_id or row["resident_id"] != str(ctx.user_id):
            raise ForbiddenError("Only the submitting resident can reopen this complaint")
        if row["status"] != ComplaintStatus.COMPLETED.value:
            raise ConflictError("Only completed complaints can be reopened")

        now_iso = datetime.now(UTC).isoformat()
        next_reopen_count = int(row.get("reopen_count") or 0) + 1
        target_pending = reassign or not row.get("assigned_provider_id")
        new_status = ComplaintStatus.PENDING.value if target_pending else ComplaintStatus.IN_PROGRESS.value

        update_payload: dict[str, Any] = {
            "status": new_status,
            "completed_at": None,
            "resident_confirmed_at": None,
            "reopen_count": next_reopen_count,
            "last_reopened_at": now_iso,
            "updated_at": now_iso,
        }
        if target_pending:
            update_payload.update(
                {
                    "assigned_provider_id": None,
                    "accepted_at": None,
                    "started_at": None,
                    "completion_notes": None,
                    "escalated_at": None,
                }
            )

        updated = (
            self._client.table("complaints")
            .update(update_payload)
            .eq("id", str(complaint_id))
            .execute()
            .data[0]
        )
        self._client.table("status_history").insert(
            {
                "complaint_id": str(complaint_id),
                "old_status": ComplaintStatus.COMPLETED.value,
                "new_status": new_status,
                "actor_id": str(ctx.user_id),
                "actor_role": ctx.role.value,
                "remarks": f"Reopened: {reason.strip()}",
            }
        ).execute()

        # Notify assigned provider (if kept) and apartment admins
        recipients: set[str] = set()
        if not target_pending and row.get("assigned_provider_id"):
            recipients.add(row["assigned_provider_id"])
        admins = (
            self._client.table("profiles")
            .select("id")
            .eq("apartment_id", str(ctx.apartment_id))
            .eq("role", AppRole.APARTMENT_MANAGER.value)
            .eq("is_active", True)
            .execute()
            .data
            or []
        )
        for adm in admins:
            recipients.add(adm["id"])
        if recipients:
            self._client.table("notifications").insert(
                [
                    {
                        "recipient_id": rid,
                        "apartment_id": str(ctx.apartment_id),
                        "complaint_id": str(complaint_id),
                        "event_type": "complaint_reopened",
                        "title": "Complaint Reopened by Resident",
                        "message": f"{row['complaint_code']} ({row['title']}) was reopened: {reason.strip()}",
                    }
                    for rid in recipients
                ]
            ).execute()
        if target_pending:
            try:
                self._notify_eligible_providers_for_complaint(updated)
            except Exception:
                pass
        return self._build_detail(ctx, updated)

    def list_provider_available(
        self,
        ctx: AuthProfileContext,
        category_id: UUID | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]:
        if not ctx.eligible_category_ids:
            return [], 0
        allowed_cats = [str(cid) for cid in ctx.eligible_category_ids]
        if category_id and str(category_id) not in allowed_cats:
            raise ForbiddenError("You are not eligible for the requested category")

        target_cats = [str(category_id)] if category_id else allowed_cats
        offset = (page - 1) * page_size
        res = (
            self._client.table("complaints")
            .select("*", count="exact")
            .eq("apartment_id", str(ctx.apartment_id))
            .eq("status", ComplaintStatus.PENDING.value)
            .in_("category_id", target_cats)
            .order("created_at", desc=True)
            .range(offset, offset + page_size - 1)
            .execute()
        )
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)
        # Do not expose unnecessary resident PII before acceptance
        return self._hydrate_complaints(rows, include_resident_pii=False), total

    def list_provider_tasks(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]:
        offset = (page - 1) * page_size
        query = (
            self._client.table("complaints")
            .select("*", count="exact")
            .eq("apartment_id", str(ctx.apartment_id))
            .eq("assigned_provider_id", str(ctx.user_id))
            .order("updated_at", desc=True)
        )
        if status_filter:
            query = query.eq("status", status_filter.value)
        res = query.range(offset, offset + page_size - 1).execute()
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)
        return self._hydrate_complaints(rows, include_resident_pii=True, current_user_id=ctx.user_id), total

    def _assert_can_view(self, ctx: AuthProfileContext, row: dict[str, Any]) -> None:
        if ctx.role == AppRole.SUPER_ADMIN:
            return
        if UUID(row["apartment_id"]) != ctx.apartment_id:
            raise ForbiddenError("Cross-apartment complaint access is denied")

        if ctx.role == AppRole.APARTMENT_MANAGER:
            return
        if ctx.role == AppRole.RESIDENT:
            # Verified residents can inspect any shared complaint in their own apartment
            return
        if ctx.role == AppRole.SERVICE_PROVIDER:
            if row.get("assigned_provider_id") == str(ctx.user_id):
                return
            if (
                row["status"] == ComplaintStatus.PENDING.value
                and UUID(row["category_id"]) in ctx.eligible_category_ids
            ):
                return
        raise ForbiddenError("You are not authorized to view this complaint")

    def get_complaint_detail(self, ctx: AuthProfileContext, complaint_id: UUID) -> ComplaintDetailResponse:
        row = _single_or_none(self._client.table("complaints").select("*").eq("id", str(complaint_id)))
        if not row:
            raise NotFoundError("Complaint not found")
        self._assert_can_view(ctx, row)
        return self._build_detail(ctx, row)

    def _handle_rpc_outcome(self, ctx: AuthProfileContext, payload: dict[str, Any]) -> ComplaintDetailResponse:
        outcome = payload.get("outcome")
        reason = payload.get("reason") or "Operation failed"
        if outcome == "ok":
            return self._build_detail(ctx, payload["complaint"])
        if outcome == "not_found":
            raise NotFoundError(reason)
        if outcome == "forbidden":
            raise ForbiddenError(reason)
        if outcome == "conflict":
            raise ConflictError(reason)
        raise AppError(code="rpc_error", message=reason, status_code=500)

    def accept_complaint(self, ctx: AuthProfileContext, complaint_id: UUID) -> ComplaintDetailResponse:
        res = self._client.rpc(
            "accept_complaint",
            {"p_complaint_id": str(complaint_id), "p_provider_id": str(ctx.user_id)},
        ).execute()
        return self._handle_rpc_outcome(ctx, res.data)

    def start_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, remarks: str | None
    ) -> ComplaintDetailResponse:
        res = self._client.rpc(
            "transition_complaint_status",
            {
                "p_complaint_id": str(complaint_id),
                "p_provider_id": str(ctx.user_id),
                "p_target_status": ComplaintStatus.IN_PROGRESS.value,
                "p_remarks": remarks,
            },
        ).execute()
        return self._handle_rpc_outcome(ctx, res.data)

    def complete_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, completion_notes: str
    ) -> ComplaintDetailResponse:
        res = self._client.rpc(
            "transition_complaint_status",
            {
                "p_complaint_id": str(complaint_id),
                "p_provider_id": str(ctx.user_id),
                "p_target_status": ComplaintStatus.COMPLETED.value,
                "p_remarks": completion_notes,
            },
        ).execute()
        return self._handle_rpc_outcome(ctx, res.data)

    def add_attachment(
        self,
        ctx: AuthProfileContext,
        complaint_id: UUID,
        attachment_type: AttachmentType,
        filename: str,
        mime_type: str,
        content: bytes,
    ) -> AttachmentItem:
        row = _single_or_none(self._client.table("complaints").select("*").eq("id", str(complaint_id)))
        if not row:
            raise NotFoundError("Complaint not found")
        if UUID(row["apartment_id"]) != ctx.apartment_id:
            raise ForbiddenError("Cross-apartment attachment upload denied")

        if attachment_type == AttachmentType.ISSUE_PHOTO:
            if ctx.role != AppRole.RESIDENT or UUID(row["resident_id"]) != ctx.user_id:
                raise ForbiddenError("Only the submitting resident can upload issue photos")
        elif attachment_type == AttachmentType.COMPLETION_PHOTO:
            if (
                ctx.role != AppRole.SERVICE_PROVIDER
                or row.get("assigned_provider_id") != str(ctx.user_id)
                or row["status"] not in (ComplaintStatus.IN_PROGRESS.value, ComplaintStatus.COMPLETED.value)
            ):
                raise ForbiddenError("Only the assigned provider can upload completion photos")

        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "jpg"
        storage_path = f"{ctx.apartment_id}/{complaint_id}/{uuid4()}.{ext}"
        self._client.storage.from_(self._settings.storage_bucket).upload(
            path=storage_path,
            file=content,
            file_options={"content-type": mime_type},
        )

        inserted = (
            self._client.table("attachments")
            .insert(
                {
                    "complaint_id": str(complaint_id),
                    "uploaded_by": str(ctx.user_id),
                    "storage_path": storage_path,
                    "attachment_type": attachment_type.value,
                    "mime_type": mime_type,
                    "byte_size": len(content),
                }
            )
            .execute()
            .data[0]
        )
        signed = self._client.storage.from_(self._settings.storage_bucket).create_signed_url(storage_path, 300)
        return AttachmentItem(
            id=UUID(inserted["id"]),
            complaint_id=UUID(inserted["complaint_id"]),
            uploaded_by=UUID(inserted["uploaded_by"]),
            attachment_type=AttachmentType(inserted["attachment_type"]),
            mime_type=inserted["mime_type"],
            byte_size=inserted["byte_size"],
            signed_url=signed.get("signedURL") or signed.get("signedUrl"),
            created_at=inserted["created_at"],
        )

    def list_notifications(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[NotificationItem], int]:
        offset = (page - 1) * page_size
        res = (
            self._client.table("notifications")
            .select("*", count="exact")
            .eq("recipient_id", str(ctx.user_id))
            .order("created_at", desc=True)
            .range(offset, offset + page_size - 1)
            .execute()
        )
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)
        return [NotificationItem(**r) for r in rows], total

    def mark_notification_read(self, ctx: AuthProfileContext, notification_id: UUID) -> NotificationItem:
        existing = _single_or_none(self._client.table("notifications").select("*").eq("id", str(notification_id)))
        if not existing:
            raise NotFoundError("Notification not found")
        if UUID(existing["recipient_id"]) != ctx.user_id:
            raise ForbiddenError("Cannot modify another user's notification")
        updated = (
            self._client.table("notifications")
            .update({"is_read": True, "read_at": datetime.now(UTC).isoformat()})
            .eq("id", str(notification_id))
            .execute()
            .data[0]
        )
        return NotificationItem(**updated)

    def list_announcements(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[AnnouncementItem], int]:
        offset = (page - 1) * page_size
        res = (
            self._client.table("announcements")
            .select("*, profiles(full_name)", count="exact")
            .eq("apartment_id", str(ctx.apartment_id))
            .order("is_pinned", desc=True)
            .order("published_at", desc=True)
            .range(offset, offset + page_size - 1)
            .execute()
        )
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)
        items = [
            AnnouncementItem(
                id=UUID(r["id"]),
                apartment_id=UUID(r["apartment_id"]),
                author_id=UUID(r["author_id"]),
                author_name=(r.get("profiles") or {}).get("full_name", "Management"),
                title=r["title"],
                content=r["content"],
                is_pinned=r["is_pinned"],
                published_at=r["published_at"],
                expires_at=r.get("expires_at"),
            )
            for r in rows
        ]
        return items, total

    def get_admin_dashboard(self, ctx: AuthProfileContext) -> AdminDashboardMetrics:
        try:
            self.run_automation_cycle(apartment_id=ctx.apartment_id)
        except Exception:
            pass
        apt_id = str(ctx.apartment_id)
        complaints = (
            self._client.table("complaints")
            .select("*")
            .eq("apartment_id", apt_id)
            .execute()
            .data
            or []
        )
        cats = self.list_categories(include_inactive=True)
        cat_name_map = {str(c.id): c.name for c in cats}

        status_counts: dict[ComplaintStatus, int] = {s: 0 for s in ComplaintStatus}
        cat_counts: dict[str, int] = {}
        resolution_hours: list[float] = []
        escalated_count = 0

        for c in complaints:
            st = ComplaintStatus(c["status"])
            status_counts[st] += 1
            if st == ComplaintStatus.PENDING and c.get("escalated_at"):
                escalated_count += 1
            cid = c["category_id"]
            cat_counts[cid] = cat_counts.get(cid, 0) + 1
            if c.get("completed_at") and c.get("created_at"):
                start_dt = datetime.fromisoformat(c["created_at"].replace("Z", "+00:00"))
                end_dt = datetime.fromisoformat(c["completed_at"].replace("Z", "+00:00"))
                resolution_hours.append(max(0.0, (end_dt - start_dt).total_seconds() / 3600.0))

        residents = (
            self._client.table("residents").select("verification_status").eq("apartment_id", apt_id).execute().data
            or []
        )
        providers = (
            self._client.table("service_providers")
            .select("approval_status")
            .eq("apartment_id", apt_id)
            .execute()
            .data
            or []
        )

        verified_res = sum(1 for r in residents if r["verification_status"] == "verified")
        pending_res = sum(1 for r in residents if r["verification_status"] == "pending")
        approved_prov = sum(1 for p in providers if p["approval_status"] == "approved")
        pending_prov = sum(1 for p in providers if p["approval_status"] == "pending")

        avg_hours = round(sum(resolution_hours) / len(resolution_hours), 2) if resolution_hours else None

        return AdminDashboardMetrics(
            total_complaints=len(complaints),
            pending_count=status_counts[ComplaintStatus.PENDING],
            accepted_count=status_counts[ComplaintStatus.ACCEPTED],
            in_progress_count=status_counts[ComplaintStatus.IN_PROGRESS],
            completed_count=status_counts[ComplaintStatus.COMPLETED],
            escalated_count=escalated_count,
            avg_resolution_hours=avg_hours,
            verified_residents_count=verified_res,
            approved_providers_count=approved_prov,
            pending_approvals_count=pending_res + pending_prov,
            by_status=[StatusCount(status=s, count=status_counts[s]) for s in ComplaintStatus],
            by_category=[
                CategoryCount(
                    category_id=UUID(cid),
                    category_name=cat_name_map.get(cid, "Other"),
                    count=count,
                )
                for cid, count in cat_counts.items()
            ],
        )

    def list_admin_complaints(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        category_id: UUID | None,
        provider_id: UUID | None,
        search: str | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]:
        try:
            self.run_automation_cycle(apartment_id=ctx.apartment_id)
        except Exception:
            pass
        offset = (page - 1) * page_size
        query = (
            self._client.table("complaints")
            .select("*", count="exact")
            .eq("apartment_id", str(ctx.apartment_id))
            .order("created_at", desc=True)
        )
        if status_filter:
            query = query.eq("status", status_filter.value)
        if category_id:
            query = query.eq("category_id", str(category_id))
        if provider_id:
            query = query.eq("assigned_provider_id", str(provider_id))
        if search:
            q = search.strip()
            query = query.or_(f"title.ilike.%{q}%,complaint_code.ilike.%{q}%,location_label.ilike.%{q}%")

        res = query.range(offset, offset + page_size - 1).execute()
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)
        return self._hydrate_complaints(rows, include_resident_pii=True, current_user_id=ctx.user_id), total

    def list_admin_residents(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[ResidentAdminItem], int]:
        offset = (page - 1) * page_size
        res = (
            self._client.table("residents")
            .select(
                "user_id, unit_id, verification_status, created_at, "
                "profiles!fk_residents_profile_same_apt(email, full_name, phone, is_active), "
                "units!fk_residents_unit_same_apt(unit_number, blocks(name))",
                count="exact",
            )
            .eq("apartment_id", str(ctx.apartment_id))
            .order("created_at", desc=True)
            .range(offset, offset + page_size - 1)
            .execute()
        )
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)
        items: list[ResidentAdminItem] = []
        for r in rows:
            p = r.get("profiles") or {}
            u = r.get("units") or {}
            items.append(
                ResidentAdminItem(
                    user_id=UUID(r["user_id"]),
                    email=p.get("email", ""),
                    full_name=p.get("full_name", ""),
                    phone=p.get("phone", ""),
                    unit_id=UUID(r["unit_id"]),
                    unit_number=u.get("unit_number", ""),
                    block_name=(u.get("blocks") or {}).get("name", ""),
                    verification_status=VerificationStatus(r["verification_status"]),
                    is_active=bool(p.get("is_active", True)),
                    created_at=r["created_at"],
                )
            )
        return items, total

    def verify_resident(
        self, ctx: AuthProfileContext, resident_user_id: UUID, status_val: VerificationStatus
    ) -> ResidentAdminItem:
        existing = _single_or_none(
            self._client.table("residents")
            .select("*")
            .eq("user_id", str(resident_user_id))
            .eq("apartment_id", str(ctx.apartment_id))
        )
        if not existing:
            raise NotFoundError("Resident not found in your apartment")

        self._client.table("residents").update(
            {
                "verification_status": status_val.value,
                "verified_by": str(ctx.user_id),
                "verified_at": datetime.now(UTC).isoformat(),
            }
        ).eq("user_id", str(resident_user_id)).execute()

        items, _ = self.list_admin_residents(ctx, page=1, page_size=100)
        for item in items:
            if item.user_id == resident_user_id:
                return item
        raise NotFoundError("Resident not found after update")

    def create_admin_resident(
        self, ctx: AuthProfileContext, payload: AdminCreateResidentRequest
    ) -> ResidentAdminItem:
        unit_row = _single_or_none(
            self._client.table("units")
            .select("id, unit_number, blocks(name)")
            .eq("id", str(payload.unit_id))
            .eq("apartment_id", str(ctx.apartment_id))
        )
        if not unit_row:
            raise NotFoundError("Selected unit not found in your apartment")

        normalized_email = payload.email.strip().lower()
        existing_profile = _single_or_none(
            self._client.table("profiles").select("id").eq("email", normalized_email)
        )
        if existing_profile:
            raise ConflictError("An account with this email address already exists")

        try:
            created = self._client.auth.admin.create_user(
                {
                    "email": normalized_email,
                    "password": payload.password,
                    "email_confirm": True,
                    "user_metadata": {"full_name": payload.full_name.strip()},
                }
            )
            user_id = str(created.user.id)
        except Exception as exc:
            msg = str(exc).lower()
            if "already" in msg or "exists" in msg or "registered" in msg:
                raise ConflictError("An account with this email address already exists") from exc
            raise ValidationAppError(f"Unable to register auth user: {exc}") from exc

        now_iso = datetime.now(UTC).isoformat()
        try:
            self._client.table("profiles").insert(
                {
                    "id": user_id,
                    "email": normalized_email,
                    "full_name": payload.full_name.strip(),
                    "phone": payload.phone.strip(),
                    "role": AppRole.RESIDENT.value,
                    "apartment_id": str(ctx.apartment_id),
                    "is_active": True,
                }
            ).execute()

            self._client.table("residents").insert(
                {
                    "user_id": user_id,
                    "apartment_id": str(ctx.apartment_id),
                    "unit_id": str(payload.unit_id),
                    "verification_status": payload.verification_status.value,
                    "verified_by": str(ctx.user_id)
                    if payload.verification_status == VerificationStatus.VERIFIED
                    else None,
                    "verified_at": now_iso if payload.verification_status == VerificationStatus.VERIFIED else None,
                }
            ).execute()
        except Exception as exc:
            try:
                self._client.auth.admin.delete_user(user_id)
            except Exception:
                pass
            raise AppError(
                code="resident_creation_failed",
                message="Could not provision resident profile",
                status_code=500,
            ) from exc

        return ResidentAdminItem(
            user_id=UUID(user_id),
            email=normalized_email,
            full_name=payload.full_name.strip(),
            phone=payload.phone.strip(),
            unit_id=UUID(unit_row["id"]),
            unit_number=unit_row["unit_number"],
            block_name=(unit_row.get("blocks") or {}).get("name", ""),
            verification_status=payload.verification_status,
            is_active=True,
            created_at=datetime.now(UTC),
        )

    def list_admin_providers(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[ProviderAdminItem], int]:
        offset = (page - 1) * page_size
        res = (
            self._client.table("service_providers")
            .select(
                "user_id, approval_status, is_available, created_at, "
                "profiles!fk_providers_profile_same_apt(email, full_name, phone, is_active)",
                count="exact",
            )
            .eq("apartment_id", str(ctx.apartment_id))
            .order("created_at", desc=True)
            .range(offset, offset + page_size - 1)
            .execute()
        )
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)

        prov_ids = [r["user_id"] for r in rows]
        cat_links: dict[str, list[dict[str, str]]] = {pid: [] for pid in prov_ids}
        if prov_ids:
            links = (
                self._client.table("provider_categories")
                .select("provider_id, category_id, categories(name)")
                .in_("provider_id", prov_ids)
                .execute()
                .data
                or []
            )
            for ln in links:
                cat_links.setdefault(ln["provider_id"], []).append(
                    {
                        "id": ln["category_id"],
                        "name": (ln.get("categories") or {}).get("name", ""),
                    }
                )

        rating_stats = self._get_provider_rating_stats(prov_ids)

        items = [
            ProviderAdminItem(
                user_id=UUID(r["user_id"]),
                email=(r.get("profiles") or {}).get("email", ""),
                full_name=(r.get("profiles") or {}).get("full_name", ""),
                phone=(r.get("profiles") or {}).get("phone", ""),
                approval_status=ProviderApprovalStatus(r["approval_status"]),
                is_available=bool(r["is_available"]),
                is_active=bool((r.get("profiles") or {}).get("is_active", True)),
                categories=cat_links.get(r["user_id"], []),
                average_rating=rating_stats.get(r["user_id"], (None, 0))[0],
                rating_count=rating_stats.get(r["user_id"], (None, 0))[1],
                created_at=r["created_at"],
            )
            for r in rows
        ]
        return items, total

    def update_provider_approval(
        self,
        ctx: AuthProfileContext,
        provider_user_id: UUID,
        approval_status: ProviderApprovalStatus,
        category_ids: list[UUID] | None,
    ) -> ProviderAdminItem:
        existing = _single_or_none(
            self._client.table("service_providers")
            .select("*")
            .eq("user_id", str(provider_user_id))
            .eq("apartment_id", str(ctx.apartment_id))
        )
        if not existing:
            raise NotFoundError("Service provider not found in your apartment")

        self._client.table("service_providers").update(
            {
                "approval_status": approval_status.value,
                "approved_by": str(ctx.user_id),
                "approved_at": datetime.now(UTC).isoformat(),
            }
        ).eq("user_id", str(provider_user_id)).execute()

        if category_ids is not None:
            self._client.table("provider_categories").delete().eq("provider_id", str(provider_user_id)).execute()
            if category_ids:
                self._client.table("provider_categories").insert(
                    [{"provider_id": str(provider_user_id), "category_id": str(cid)} for cid in category_ids]
                ).execute()

        items, _ = self.list_admin_providers(ctx, page=1, page_size=100)
        for item in items:
            if item.user_id == provider_user_id:
                return item
        raise NotFoundError("Service provider not found after update")

    def list_admin_blocks(self, ctx: AuthProfileContext) -> list[BlockItem]:
        rows = (
            self._client.table("blocks")
            .select("*")
            .eq("apartment_id", str(ctx.apartment_id))
            .order("name")
            .execute()
            .data
            or []
        )
        return [BlockItem(**r) for r in rows]

    def create_admin_block(self, ctx: AuthProfileContext, name: str) -> BlockItem:
        try:
            row = (
                self._client.table("blocks")
                .insert({"apartment_id": str(ctx.apartment_id), "name": name.strip()})
                .execute()
                .data[0]
            )
            return BlockItem(**row)
        except Exception as exc:
            raise ConflictError("Block with that name already exists") from exc

    def list_admin_units(self, ctx: AuthProfileContext) -> list[UnitAdminItem]:
        rows = (
            self._client.table("units")
            .select("*, blocks(name)")
            .eq("apartment_id", str(ctx.apartment_id))
            .order("unit_number")
            .execute()
            .data
            or []
        )
        return [
            UnitAdminItem(
                id=UUID(r["id"]),
                apartment_id=UUID(r["apartment_id"]),
                block_id=UUID(r["block_id"]),
                block_name=(r.get("blocks") or {}).get("name", ""),
                unit_number=r["unit_number"],
                floor=r["floor"],
            )
            for r in rows
        ]

    def create_admin_unit(
        self, ctx: AuthProfileContext, block_id: UUID, unit_number: str, floor: str
    ) -> UnitAdminItem:
        blk = _single_or_none(
            self._client.table("blocks")
            .select("id, name")
            .eq("id", str(block_id))
            .eq("apartment_id", str(ctx.apartment_id))
        )
        if not blk:
            raise NotFoundError("Block not found in your apartment")
        try:
            row = (
                self._client.table("units")
                .insert(
                    {
                        "apartment_id": str(ctx.apartment_id),
                        "block_id": str(block_id),
                        "unit_number": unit_number.strip(),
                        "floor": floor.strip(),
                    }
                )
                .execute()
                .data[0]
            )
        except Exception as exc:
            raise ConflictError("Unit number already exists in this block") from exc
        return UnitAdminItem(
            id=UUID(row["id"]),
            apartment_id=UUID(row["apartment_id"]),
            block_id=UUID(row["block_id"]),
            block_name=blk["name"],
            unit_number=row["unit_number"],
            floor=row["floor"],
        )

    def create_admin_category(
        self,
        slug: str,
        name: str,
        description: str,
        icon_name: str,
        actor: AuthProfileContext | None = None,
    ) -> CategorySummary:
        try:
            row = (
                self._client.table("categories")
                .insert(
                    {
                        "slug": slug.strip(),
                        "name": name.strip(),
                        "description": description.strip(),
                        "icon_name": icon_name.strip(),
                    }
                )
                .execute()
                .data[0]
            )
            if actor is not None:
                self._record_audit_log(
                    actor=actor,
                    action="create_category",
                    target_type="category",
                    target_id=str(row["id"]),
                    details={"slug": row["slug"], "name": row["name"]},
                )
            return CategorySummary(**row)
        except Exception as exc:
            raise ConflictError("Category slug or name already exists") from exc

    def update_admin_category(
        self,
        category_id: UUID,
        name: str | None,
        description: str | None,
        icon_name: str | None,
        is_active: bool | None,
        actor: AuthProfileContext | None = None,
    ) -> CategorySummary:
        payload: dict[str, Any] = {}
        if name is not None:
            payload["name"] = name.strip()
        if description is not None:
            payload["description"] = description.strip()
        if icon_name is not None:
            payload["icon_name"] = icon_name.strip()
        if is_active is not None:
            payload["is_active"] = is_active
        if not payload:
            raise ValidationAppError("No category fields provided for update")
        rows = self._client.table("categories").update(payload).eq("id", str(category_id)).execute().data or []
        if not rows:
            raise NotFoundError("Category not found")
        if actor is not None:
            self._record_audit_log(
                actor=actor,
                action="update_category",
                target_type="category",
                target_id=str(category_id),
                details=payload,
            )
        return CategorySummary(**rows[0])

    def create_admin_announcement(
        self,
        ctx: AuthProfileContext,
        title: str,
        content: str,
        is_pinned: bool,
        expires_at: datetime | None,
    ) -> AnnouncementItem:
        row = (
            self._client.table("announcements")
            .insert(
                {
                    "apartment_id": str(ctx.apartment_id),
                    "author_id": str(ctx.user_id),
                    "title": title.strip(),
                    "content": content.strip(),
                    "is_pinned": is_pinned,
                    "expires_at": expires_at.isoformat() if expires_at else None,
                }
            )
            .execute()
            .data[0]
        )
        return AnnouncementItem(
            id=UUID(row["id"]),
            apartment_id=UUID(row["apartment_id"]),
            author_id=UUID(row["author_id"]),
            author_name=ctx.full_name,
            title=row["title"],
            content=row["content"],
            is_pinned=row["is_pinned"],
            published_at=row["published_at"],
            expires_at=row.get("expires_at"),
        )

    def register_apartment_manager(self, payload: ManagerSignupRequest) -> ManagerSignupResponse:
        normalized_email = payload.email.strip().lower()
        normalized_code = payload.apartment_code.strip().upper()

        if _single_or_none(self._client.table("profiles").select("id").eq("email", normalized_email)):
            raise ConflictError("An account with this email address already exists")
        if _single_or_none(self._client.table("apartments").select("id").eq("code", normalized_code)):
            raise ConflictError("An apartment with this code already exists")

        apt_row = (
            self._client.table("apartments")
            .insert(
                {
                    "name": payload.apartment_name.strip(),
                    "code": normalized_code,
                    "address": payload.address.strip(),
                    "city": payload.city.strip(),
                    "is_active": False,
                }
            )
            .execute()
            .data[0]
        )
        apt_id = str(apt_row["id"])

        try:
            created = self._client.auth.admin.create_user(
                {
                    "email": normalized_email,
                    "password": payload.password,
                    "email_confirm": True,
                    "user_metadata": {"full_name": payload.full_name.strip()},
                }
            )
            user_id = str(created.user.id)
        except Exception as exc:
            try:
                self._client.table("apartments").delete().eq("id", apt_id).execute()
            except Exception:
                pass
            msg = str(exc).lower()
            if "already" in msg or "exists" in msg or "registered" in msg:
                raise ConflictError("An account with this email address already exists") from exc
            raise ValidationAppError(f"Unable to register auth user: {exc}") from exc

        try:
            self._client.table("profiles").insert(
                {
                    "id": user_id,
                    "email": normalized_email,
                    "full_name": payload.full_name.strip(),
                    "phone": payload.phone.strip(),
                    "role": AppRole.APARTMENT_MANAGER.value,
                    "apartment_id": apt_id,
                    "is_active": True,
                }
            ).execute()

            self._client.table("apartment_managers").insert(
                {
                    "user_id": user_id,
                    "apartment_id": apt_id,
                    "approval_status": ManagerApprovalStatus.PENDING.value,
                }
            ).execute()

            super_admins = (
                self._client.table("profiles")
                .select("id")
                .eq("role", AppRole.SUPER_ADMIN.value)
                .eq("is_active", True)
                .execute()
                .data
                or []
            )
            if super_admins:
                self._client.table("notifications").insert(
                    [
                        {
                            "recipient_id": sa["id"],
                            "apartment_id": apt_id,
                            "complaint_id": None,
                            "event_type": "manager_signup_pending",
                            "title": "New Apartment Manager Request",
                            "message": (
                                f"{payload.full_name.strip()} requested approval for "
                                f"{payload.apartment_name.strip()} ({normalized_code})."
                            ),
                        }
                        for sa in super_admins
                    ]
                ).execute()
        except Exception as exc:
            try:
                self._client.auth.admin.delete_user(user_id)
            except Exception:
                pass
            try:
                self._client.table("apartments").delete().eq("id", apt_id).execute()
            except Exception:
                pass
            raise AppError(
                code="registration_failed",
                message=f"Could not complete Apartment Manager registration: {exc}",
                status_code=500,
            ) from exc

        return ManagerSignupResponse(
            user_id=UUID(user_id),
            email=normalized_email,
            full_name=payload.full_name.strip(),
            apartment_id=UUID(apt_id),
            apartment_code=normalized_code,
            approval_status=ManagerApprovalStatus.PENDING,
            message="Registration submitted. Your apartment and manager account await Super Admin approval.",
        )

    def _record_audit_log(
        self,
        *,
        actor: AuthProfileContext,
        action: str,
        target_type: str,
        target_id: str,
        apartment_id: UUID | None = None,
        details: dict[str, Any] | None = None,
    ) -> None:
        try:
            self._client.table("audit_logs").insert(
                {
                    "actor_id": str(actor.user_id),
                    "actor_email": actor.email,
                    "actor_role": actor.role.value,
                    "apartment_id": str(apartment_id) if apartment_id else None,
                    "action": action,
                    "target_type": target_type,
                    "target_id": target_id,
                    "details": details or {},
                }
            ).execute()
        except Exception:
            pass

    def list_public_apartments(self) -> list[ApartmentSummary]:
        rows = (
            self._client.table("apartments")
            .select("id, name, code, address, city")
            .eq("is_active", True)
            .order("name")
            .execute()
            .data
            or []
        )
        return [ApartmentSummary(**r) for r in rows]

    def register_service_provider(self, payload: ProviderSignupRequest) -> ProviderSignupResponse:
        apt = _single_or_none(
            self._client.table("apartments").select("id, is_active").eq("id", str(payload.apartment_id))
        )
        if not apt or not apt["is_active"]:
            raise ValidationAppError("Selected apartment complex is invalid or inactive")

        unique_cat_ids = list({str(cid) for cid in payload.category_ids})
        active_cats = (
            self._client.table("categories")
            .select("id")
            .eq("is_active", True)
            .in_("id", unique_cat_ids)
            .execute()
            .data
            or []
        )
        if len(active_cats) != len(unique_cat_ids):
            raise ValidationAppError("One or more selected categories are invalid or inactive")

        normalized_email = payload.email.strip().lower()
        existing_profile = _single_or_none(
            self._client.table("profiles").select("id").eq("email", normalized_email)
        )
        if existing_profile:
            raise ConflictError("An account with this email address already exists")

        try:
            created = self._client.auth.admin.create_user(
                {
                    "email": normalized_email,
                    "password": payload.password,
                    "email_confirm": True,
                    "user_metadata": {"full_name": payload.full_name.strip()},
                }
            )
            user_id = str(created.user.id)
        except Exception as exc:
            msg = str(exc).lower()
            if "already" in msg or "exists" in msg or "registered" in msg:
                raise ConflictError("An account with this email address already exists") from exc
            raise ValidationAppError(f"Unable to register auth user: {exc}") from exc

        try:
            self._client.table("profiles").insert(
                {
                    "id": user_id,
                    "email": normalized_email,
                    "full_name": payload.full_name.strip(),
                    "phone": payload.phone.strip(),
                    "role": AppRole.SERVICE_PROVIDER.value,
                    "apartment_id": str(payload.apartment_id),
                    "is_active": True,
                }
            ).execute()

            self._client.table("service_providers").insert(
                {
                    "user_id": user_id,
                    "apartment_id": str(payload.apartment_id),
                    "approval_status": ProviderApprovalStatus.PENDING.value,
                    "is_available": True,
                }
            ).execute()

            self._client.table("provider_categories").insert(
                [{"provider_id": user_id, "category_id": cid} for cid in unique_cat_ids]
            ).execute()
        except Exception as exc:
            try:
                self._client.auth.admin.delete_user(user_id)
            except Exception:
                pass
            raise AppError(
                code="registration_failed",
                message="Could not provision service provider profile",
                status_code=500,
            ) from exc

        return ProviderSignupResponse(
            user_id=UUID(user_id),
            email=normalized_email,
            full_name=payload.full_name.strip(),
            approval_status=ProviderApprovalStatus.PENDING,
            message="Registration submitted. An administrator must approve your account before you can sign in.",
        )

    def get_monthly_complaint_export(
        self, ctx: AuthProfileContext, year: int, month: int
    ) -> tuple[ApartmentSummary, list[ComplaintDetailResponse]]:
        apt_row = (
            self._client.table("apartments")
            .select("id, name, code, address, city")
            .eq("id", str(ctx.apartment_id))
            .single()
            .execute()
            .data
        )
        apartment = ApartmentSummary(**apt_row)

        start_dt = datetime(year, month, 1, tzinfo=UTC)
        end_dt = datetime(year + 1, 1, 1, tzinfo=UTC) if month == 12 else datetime(year, month + 1, 1, tzinfo=UTC)

        rows = (
            self._client.table("complaints")
            .select("*")
            .eq("apartment_id", str(ctx.apartment_id))
            .gte("created_at", start_dt.isoformat())
            .lt("created_at", end_dt.isoformat())
            .order("created_at", desc=False)
            .execute()
            .data
            or []
        )

        if not rows:
            return apartment, []

        summaries = self._hydrate_complaints(rows, include_resident_pii=True)
        feedback_map = self._get_feedback_for_complaints([r["id"] for r in rows])
        details = [
            ComplaintDetailResponse(
                **summary.model_dump(),
                completion_notes=row.get("completion_notes"),
                assigned_provider=None,
                resident=None,
                history=[],
                attachments=[],
                feedback=feedback_map.get(row["id"]),
            )
            for summary, row in zip(summaries, rows, strict=True)
        ]
        return apartment, details

    def _hydrate_feedback_rows(self, rows: list[dict[str, Any]]) -> list[ComplaintFeedbackItem]:
        if not rows:
            return []
        prof_ids = list({r["resident_id"] for r in rows} | {r["provider_id"] for r in rows})
        profs = self._client.table("profiles").select("id, full_name").in_("id", prof_ids).execute().data or []
        name_map = {p["id"]: p["full_name"] for p in profs}
        return [
            ComplaintFeedbackItem(
                id=UUID(r["id"]),
                complaint_id=UUID(r["complaint_id"]),
                resident_id=UUID(r["resident_id"]),
                resident_name=name_map.get(r["resident_id"], "Resident"),
                provider_id=UUID(r["provider_id"]),
                provider_name=name_map.get(r["provider_id"], "Service Provider"),
                rating=int(r["rating"]),
                comment=r.get("comment") or "",
                created_at=r["created_at"],
            )
            for r in rows
        ]

    def _get_feedback_for_complaints(self, complaint_ids: list[str]) -> dict[str, ComplaintFeedbackItem]:
        if not complaint_ids:
            return {}
        try:
            rows = (
                self._client.table("complaint_feedback")
                .select("*")
                .in_("complaint_id", complaint_ids)
                .execute()
                .data
                or []
            )
        except Exception:
            return {}
        items = self._hydrate_feedback_rows(rows)
        return {str(item.complaint_id): item for item in items}

    def _get_provider_rating_stats(self, provider_ids: list[str]) -> dict[str, tuple[float | None, int]]:
        if not provider_ids:
            return {}
        try:
            rows = (
                self._client.table("complaint_feedback")
                .select("provider_id, rating")
                .in_("provider_id", provider_ids)
                .execute()
                .data
                or []
            )
        except Exception:
            return {}
        grouped: dict[str, list[int]] = {}
        for r in rows:
            grouped.setdefault(r["provider_id"], []).append(int(r["rating"]))
        return {pid: (round(sum(vals) / len(vals), 2), len(vals)) for pid, vals in grouped.items() if vals}

    def submit_feedback(
        self, ctx: AuthProfileContext, complaint_id: UUID, rating: int, comment: str
    ) -> ComplaintFeedbackItem:
        row = _single_or_none(self._client.table("complaints").select("*").eq("id", str(complaint_id)))
        if not row:
            raise NotFoundError("Complaint not found")
        if UUID(row["apartment_id"]) != ctx.apartment_id or UUID(row["resident_id"]) != ctx.user_id:
            raise ForbiddenError("Only the submitting resident can rate this complaint")
        if row["status"] != ComplaintStatus.COMPLETED.value or not row.get("assigned_provider_id"):
            raise ConflictError("Feedback can only be submitted after the complaint is completed")

        existing = _single_or_none(
            self._client.table("complaint_feedback").select("id").eq("complaint_id", str(complaint_id))
        )
        if existing:
            raise ConflictError("Feedback has already been submitted for this complaint")

        inserted = (
            self._client.table("complaint_feedback")
            .insert(
                {
                    "complaint_id": str(complaint_id),
                    "apartment_id": str(ctx.apartment_id),
                    "resident_id": str(ctx.user_id),
                    "provider_id": row["assigned_provider_id"],
                    "rating": rating,
                    "comment": comment.strip(),
                }
            )
            .execute()
            .data[0]
        )

        self._client.table("notifications").insert(
            {
                "recipient_id": row["assigned_provider_id"],
                "apartment_id": str(ctx.apartment_id),
                "complaint_id": str(complaint_id),
                "event_type": "feedback_received",
                "title": "New Resident Rating",
                "message": f"{ctx.full_name} rated your work on {row['complaint_code']} ({rating}/5).",
            }
        ).execute()

        return self._hydrate_feedback_rows([inserted])[0]

    def list_provider_feedback(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[ComplaintFeedbackItem], int]:
        offset = (page - 1) * page_size
        try:
            res = (
                self._client.table("complaint_feedback")
                .select("*", count="exact")
                .eq("provider_id", str(ctx.user_id))
                .order("created_at", desc=True)
                .range(offset, offset + page_size - 1)
                .execute()
            )
        except Exception:
            return [], 0
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)
        return self._hydrate_feedback_rows(rows), total

    def register_push_token(
        self, ctx: AuthProfileContext, payload: PushTokenRegisterRequest
    ) -> PushTokenItem:
        now_iso = datetime.now(UTC).isoformat()
        existing = _single_or_none(
            self._client.table("device_push_tokens")
            .select("*")
            .eq("user_id", str(ctx.user_id))
            .eq("token", payload.token.strip())
        )
        if existing:
            row = (
                self._client.table("device_push_tokens")
                .update(
                    {
                        "platform": payload.platform.strip() or "android",
                        "device_label": payload.device_label.strip(),
                        "is_active": True,
                        "updated_at": now_iso,
                    }
                )
                .eq("id", existing["id"])
                .execute()
                .data[0]
            )
        else:
            row = (
                self._client.table("device_push_tokens")
                .insert(
                    {
                        "user_id": str(ctx.user_id),
                        "apartment_id": str(ctx.apartment_id),
                        "token": payload.token.strip(),
                        "platform": payload.platform.strip() or "android",
                        "device_label": payload.device_label.strip(),
                        "is_active": True,
                        "created_at": now_iso,
                        "updated_at": now_iso,
                    }
                )
                .execute()
                .data[0]
            )
        return PushTokenItem(**row)

    def _build_activity_entries(self, hist_rows: list[dict[str, Any]]) -> list[ActivityTimelineEntry]:
        if not hist_rows:
            return []
        complaint_ids = list({h["complaint_id"] for h in hist_rows})
        actor_ids = list({h["actor_id"] for h in hist_rows})

        c_rows = (
            self._client.table("complaints")
            .select("id, complaint_code, title")
            .in_("id", complaint_ids)
            .execute()
            .data
            or []
        )
        c_map = {c["id"]: c for c in c_rows}

        a_rows = (
            self._client.table("profiles").select("id, full_name").in_("id", actor_ids).execute().data or []
        )
        a_map = {a["id"]: a["full_name"] for a in a_rows}

        entries: list[ActivityTimelineEntry] = []
        for h in hist_rows:
            comp = c_map.get(h["complaint_id"], {})
            entries.append(
                ActivityTimelineEntry(
                    id=UUID(h["id"]),
                    complaint_id=UUID(h["complaint_id"]),
                    complaint_code=comp.get("complaint_code", "CS-0000"),
                    complaint_title=comp.get("title", "Maintenance Request"),
                    old_status=ComplaintStatus(h["old_status"]) if h.get("old_status") else None,
                    new_status=ComplaintStatus(h["new_status"]),
                    actor_id=UUID(h["actor_id"]),
                    actor_name=a_map.get(h["actor_id"], "System"),
                    actor_role=AppRole(h["actor_role"]),
                    remarks=h.get("remarks"),
                    created_at=h["created_at"],
                )
            )
        return entries

    def get_resident_preview(
        self, ctx: AuthProfileContext, resident_user_id: UUID
    ) -> ResidentPreviewResponse:
        items, _ = self.list_admin_residents(ctx, page=1, page_size=100)
        resident = next((r for r in items if r.user_id == resident_user_id), None)
        if not resident:
            raise NotFoundError("Resident not found in your apartment")

        submitted_rows = (
            self._client.table("complaints")
            .select("*")
            .eq("apartment_id", str(ctx.apartment_id))
            .eq("resident_id", str(resident_user_id))
            .order("created_at", desc=True)
            .execute()
            .data
            or []
        )
        complaints_submitted = self._hydrate_complaints(
            submitted_rows, include_resident_pii=True, current_user_id=ctx.user_id
        )

        me_too_complaints: list[ComplaintSummary] = []
        try:
            me_too_rows = (
                self._client.table("complaint_me_too")
                .select("complaint_id")
                .eq("user_id", str(resident_user_id))
                .execute()
                .data
                or []
            )
            mt_ids = [m["complaint_id"] for m in me_too_rows]
            if mt_ids:
                mt_comp_rows = (
                    self._client.table("complaints")
                    .select("*")
                    .in_("id", mt_ids)
                    .eq("apartment_id", str(ctx.apartment_id))
                    .order("created_at", desc=True)
                    .execute()
                    .data
                    or []
                )
                me_too_complaints = self._hydrate_complaints(
                    mt_comp_rows, include_resident_pii=True, current_user_id=ctx.user_id
                )
        except Exception:
            me_too_complaints = []

        feedback_given: list[ComplaintFeedbackItem] = []
        try:
            fb_rows = (
                self._client.table("complaint_feedback")
                .select("*")
                .eq("resident_id", str(resident_user_id))
                .order("created_at", desc=True)
                .execute()
                .data
                or []
            )
            feedback_given = self._hydrate_feedback_rows(fb_rows)
        except Exception:
            feedback_given = []

        submitted_ids = [r["id"] for r in submitted_rows]
        hist_rows: list[dict[str, Any]] = []
        if submitted_ids:
            hist_rows = (
                self._client.table("status_history")
                .select("*")
                .in_("complaint_id", submitted_ids)
                .order("created_at", desc=True)
                .limit(50)
                .execute()
                .data
                or []
            )
        recent_activity = self._build_activity_entries(hist_rows)

        stats = ResidentActivityStats(
            total_submitted=len(complaints_submitted),
            pending_count=sum(1 for c in complaints_submitted if c.status == ComplaintStatus.PENDING),
            active_count=sum(
                1
                for c in complaints_submitted
                if c.status in (ComplaintStatus.ACCEPTED, ComplaintStatus.IN_PROGRESS)
            ),
            completed_count=sum(1 for c in complaints_submitted if c.status == ComplaintStatus.COMPLETED),
            confirmed_count=sum(1 for c in complaints_submitted if c.resident_confirmed_at is not None),
            reopened_count=sum(c.reopen_count for c in complaints_submitted),
            me_too_count=len(me_too_complaints),
            feedback_count=len(feedback_given),
        )
        return ResidentPreviewResponse(
            resident=resident,
            stats=stats,
            complaints_submitted=complaints_submitted,
            me_too_complaints=me_too_complaints,
            feedback_given=feedback_given,
            recent_activity=recent_activity,
        )

    def get_provider_preview(
        self, ctx: AuthProfileContext, provider_user_id: UUID
    ) -> ProviderPreviewResponse:
        items, _ = self.list_admin_providers(ctx, page=1, page_size=100)
        provider = next((p for p in items if p.user_id == provider_user_id), None)
        if not provider:
            raise NotFoundError("Service provider not found in your apartment")

        job_rows = (
            self._client.table("complaints")
            .select("*")
            .eq("apartment_id", str(ctx.apartment_id))
            .eq("assigned_provider_id", str(provider_user_id))
            .order("updated_at", desc=True)
            .execute()
            .data
            or []
        )
        assigned_jobs = self._hydrate_complaints(
            job_rows, include_resident_pii=True, current_user_id=ctx.user_id
        )

        feedback_received: list[ComplaintFeedbackItem] = []
        try:
            fb_rows = (
                self._client.table("complaint_feedback")
                .select("*")
                .eq("provider_id", str(provider_user_id))
                .order("created_at", desc=True)
                .execute()
                .data
                or []
            )
            feedback_received = self._hydrate_feedback_rows(fb_rows)
        except Exception:
            feedback_received = []

        hist_rows = (
            self._client.table("status_history")
            .select("*")
            .eq("actor_id", str(provider_user_id))
            .order("created_at", desc=True)
            .limit(50)
            .execute()
            .data
            or []
        )
        recent_activity = self._build_activity_entries(hist_rows)

        resolution_hours: list[float] = []
        for j in job_rows:
            if j.get("completed_at") and j.get("accepted_at"):
                start_dt = datetime.fromisoformat(j["accepted_at"].replace("Z", "+00:00"))
                end_dt = datetime.fromisoformat(j["completed_at"].replace("Z", "+00:00"))
                resolution_hours.append(max(0.0, (end_dt - start_dt).total_seconds() / 3600.0))

        stats = ProviderActivityStats(
            total_assigned=len(assigned_jobs),
            active_count=sum(
                1
                for c in assigned_jobs
                if c.status in (ComplaintStatus.ACCEPTED, ComplaintStatus.IN_PROGRESS)
            ),
            completed_count=sum(1 for c in assigned_jobs if c.status == ComplaintStatus.COMPLETED),
            confirmed_count=sum(1 for c in assigned_jobs if c.resident_confirmed_at is not None),
            reopened_count=sum(c.reopen_count for c in assigned_jobs),
            avg_resolution_hours=(
                round(sum(resolution_hours) / len(resolution_hours), 2) if resolution_hours else None
            ),
            average_rating=provider.average_rating,
            rating_count=provider.rating_count,
        )
        return ProviderPreviewResponse(
            provider=provider,
            stats=stats,
            assigned_jobs=assigned_jobs,
            feedback_received=feedback_received,
            recent_activity=recent_activity,
        )

    def _hydrate_schedules(self, rows: list[dict[str, Any]]) -> list[PreventiveScheduleItem]:
        if not rows:
            return []
        cats = self.list_categories(include_inactive=True)
        cat_map = {str(c.id): c.name for c in cats}
        return [
            PreventiveScheduleItem(
                id=UUID(r["id"]),
                apartment_id=UUID(r["apartment_id"]),
                category_id=UUID(r["category_id"]),
                category_name=cat_map.get(r["category_id"], "Maintenance"),
                title=r["title"],
                description=r["description"],
                location_label=r["location_label"],
                priority=ComplaintPriority(r["priority"]),
                frequency=RecurrenceFrequency(r["frequency"]),
                interval_days=int(r["interval_days"]),
                next_run_at=r["next_run_at"],
                last_run_at=r.get("last_run_at"),
                is_active=bool(r["is_active"]),
                created_by=UUID(r["created_by"]),
                created_at=r["created_at"],
            )
            for r in rows
        ]

    def list_maintenance_schedules(
        self, ctx: AuthProfileContext, include_inactive: bool = False
    ) -> list[PreventiveScheduleItem]:
        try:
            query = (
                self._client.table("preventive_schedules")
                .select("*")
                .eq("apartment_id", str(ctx.apartment_id))
                .order("next_run_at")
            )
            if not include_inactive:
                query = query.eq("is_active", True)
            rows = query.execute().data or []
        except Exception:
            rows = []
        return self._hydrate_schedules(rows)

    def create_maintenance_schedule(
        self, ctx: AuthProfileContext, payload: PreventiveScheduleCreateRequest
    ) -> PreventiveScheduleItem:
        cat = _single_or_none(
            self._client.table("categories").select("id, is_active").eq("id", str(payload.category_id))
        )
        if not cat or not cat["is_active"]:
            raise ValidationAppError("Selected maintenance category is invalid or inactive")

        days_map = {
            RecurrenceFrequency.WEEKLY: 7,
            RecurrenceFrequency.MONTHLY: 30,
            RecurrenceFrequency.QUARTERLY: 90,
            RecurrenceFrequency.YEARLY: 365,
            RecurrenceFrequency.CUSTOM: payload.interval_days,
        }
        interval_days = days_map[payload.frequency]
        row = (
            self._client.table("preventive_schedules")
            .insert(
                {
                    "apartment_id": str(ctx.apartment_id),
                    "category_id": str(payload.category_id),
                    "title": payload.title.strip(),
                    "description": payload.description.strip(),
                    "location_label": payload.location_label.strip(),
                    "priority": payload.priority.value,
                    "frequency": payload.frequency.value,
                    "interval_days": interval_days,
                    "next_run_at": payload.next_run_at.astimezone(UTC).isoformat(),
                    "is_active": payload.is_active,
                    "created_by": str(ctx.user_id),
                }
            )
            .execute()
            .data[0]
        )
        return self._hydrate_schedules([row])[0]

    def update_maintenance_schedule(
        self, ctx: AuthProfileContext, schedule_id: UUID, payload: PreventiveScheduleUpdateRequest
    ) -> PreventiveScheduleItem:
        existing = _single_or_none(
            self._client.table("preventive_schedules")
            .select("*")
            .eq("id", str(schedule_id))
            .eq("apartment_id", str(ctx.apartment_id))
        )
        if not existing:
            raise NotFoundError("Preventive maintenance schedule not found")

        updates: dict[str, Any] = {}
        if payload.title is not None:
            updates["title"] = payload.title.strip()
        if payload.description is not None:
            updates["description"] = payload.description.strip()
        if payload.location_label is not None:
            updates["location_label"] = payload.location_label.strip()
        if payload.priority is not None:
            updates["priority"] = payload.priority.value
        if payload.frequency is not None:
            updates["frequency"] = payload.frequency.value
            if payload.interval_days is None:
                updates["interval_days"] = {
                    RecurrenceFrequency.WEEKLY: 7,
                    RecurrenceFrequency.MONTHLY: 30,
                    RecurrenceFrequency.QUARTERLY: 90,
                    RecurrenceFrequency.YEARLY: 365,
                    RecurrenceFrequency.CUSTOM: existing["interval_days"],
                }[payload.frequency]
        if payload.interval_days is not None:
            updates["interval_days"] = payload.interval_days
        if payload.next_run_at is not None:
            updates["next_run_at"] = payload.next_run_at.astimezone(UTC).isoformat()
        if payload.is_active is not None:
            updates["is_active"] = payload.is_active
        if not updates:
            raise ValidationAppError("No schedule fields provided for update")

        updated = (
            self._client.table("preventive_schedules")
            .update(updates)
            .eq("id", str(schedule_id))
            .execute()
            .data[0]
        )
        return self._hydrate_schedules([updated])[0]

    def delete_maintenance_schedule(self, ctx: AuthProfileContext, schedule_id: UUID) -> None:
        existing = _single_or_none(
            self._client.table("preventive_schedules")
            .select("id")
            .eq("id", str(schedule_id))
            .eq("apartment_id", str(ctx.apartment_id))
        )
        if not existing:
            raise NotFoundError("Preventive maintenance schedule not found")
        self._client.table("preventive_schedules").delete().eq("id", str(schedule_id)).execute()

    @staticmethod
    def _advance_next_run(current_next: datetime, interval_days: int, now: datetime) -> datetime:
        step = timedelta(days=max(1, interval_days))
        nxt = current_next + step
        while nxt <= now:
            nxt += step
        return nxt

    def run_automation_cycle(self, apartment_id: UUID | None = None) -> MaintenanceRunResult:
        now = datetime.now(UTC)
        now_iso = now.isoformat()
        created_count = 0
        advanced_count = 0
        escalated_count = 0

        # Only run automation for active apartments
        try:
            apt_rows = (
                self._client.table("apartments")
                .select("id")
                .eq("is_active", True)
                .execute()
                .data
                or []
            )
            active_apt_ids = {r["id"] for r in apt_rows}
        except Exception:
            active_apt_ids = set()

        # 1) Preventive maintenance automatic tasks
        try:
            sched_query = (
                self._client.table("preventive_schedules")
                .select("*")
                .eq("is_active", True)
                .lte("next_run_at", now_iso)
            )
            if apartment_id:
                sched_query = sched_query.eq("apartment_id", str(apartment_id))
            due_schedules = [
                s for s in (sched_query.execute().data or [])
                if not active_apt_ids or s["apartment_id"] in active_apt_ids
            ]
        except Exception:
            due_schedules = []

        for sched in due_schedules:
            try:
                cur_next = datetime.fromisoformat(sched["next_run_at"].replace("Z", "+00:00"))
                next_run = self._advance_next_run(cur_next, int(sched["interval_days"]), now)
                # Optimistic advance lock on next_run_at
                adv_res = (
                    self._client.table("preventive_schedules")
                    .update({"last_run_at": now_iso, "next_run_at": next_run.isoformat()})
                    .eq("id", sched["id"])
                    .eq("next_run_at", sched["next_run_at"])
                    .execute()
                )
                if not adv_res.data:
                    continue
                advanced_count += 1

                code = f"PM-{now.year}-{uuid4().hex[:5].upper()}"
                comp_row = (
                    self._client.table("complaints")
                    .insert(
                        {
                            "complaint_code": code,
                            "apartment_id": sched["apartment_id"],
                            "unit_id": None,
                            "resident_id": sched["created_by"],
                            "category_id": sched["category_id"],
                            "title": f"[Scheduled] {sched['title']}",
                            "description": sched["description"],
                            "location_label": sched["location_label"],
                            "priority": sched["priority"],
                            "status": ComplaintStatus.PENDING.value,
                            "is_preventive": True,
                            "schedule_id": sched["id"],
                            "created_at": now_iso,
                            "updated_at": now_iso,
                        }
                    )
                    .execute()
                    .data[0]
                )
                created_count += 1
                self._client.table("status_history").insert(
                    {
                        "complaint_id": comp_row["id"],
                        "old_status": None,
                        "new_status": ComplaintStatus.PENDING.value,
                        "actor_id": sched["created_by"],
                        "actor_role": AppRole.APARTMENT_MANAGER.value,
                        "remarks": f"Automatic preventive maintenance task ({sched['frequency']})",
                    }
                ).execute()
                self._notify_eligible_providers_for_complaint(comp_row)
            except Exception:
                continue

        # 2) Escalation timers for unaccepted pending complaints
        thresholds = {
            ComplaintPriority.URGENT.value: self._settings.urgent_escalation_minutes,
            ComplaintPriority.HIGH.value: self._settings.high_escalation_minutes,
            ComplaintPriority.MEDIUM.value: self._settings.medium_escalation_minutes,
        }
        try:
            pend_query = (
                self._client.table("complaints")
                .select("*")
                .eq("status", ComplaintStatus.PENDING.value)
                .is_("assigned_provider_id", "null")
                .is_("escalated_at", "null")
                .in_("priority", list(thresholds.keys()))
            )
            if apartment_id:
                pend_query = pend_query.eq("apartment_id", str(apartment_id))
            pending_rows = [
                c for c in (pend_query.execute().data or [])
                if not active_apt_ids or c["apartment_id"] in active_apt_ids
            ]
        except Exception:
            pending_rows = []

        for c in pending_rows:
            try:
                created_dt = datetime.fromisoformat(c["created_at"].replace("Z", "+00:00"))
                limit_mins = thresholds[c["priority"]]
                if (now - created_dt) < timedelta(minutes=limit_mins):
                    continue
                esc_res = (
                    self._client.table("complaints")
                    .update({"escalated_at": now_iso, "updated_at": now_iso})
                    .eq("id", c["id"])
                    .is_("escalated_at", "null")
                    .eq("status", ComplaintStatus.PENDING.value)
                    .execute()
                )
                if not esc_res.data:
                    continue
                escalated_count += 1

                admins = (
                    self._client.table("profiles")
                    .select("id")
                    .eq("apartment_id", c["apartment_id"])
                    .eq("role", AppRole.APARTMENT_MANAGER.value)
                    .eq("is_active", True)
                    .execute()
                    .data
                    or []
                )
                if not admins:
                    continue
                wait_label = f"{limit_mins // 60}h" if limit_mins >= 60 else f"{limit_mins}m"
                title = f"Escalation Alert: {c['priority'].upper()} Pending"
                msg = (
                    f"{c['complaint_code']} ({c['title']}) has not been accepted within {wait_label}."
                )
                self._client.table("notifications").insert(
                    [
                        {
                            "recipient_id": a["id"],
                            "apartment_id": c["apartment_id"],
                            "complaint_id": c["id"],
                            "event_type": "complaint_escalated",
                            "title": title,
                            "message": msg,
                        }
                        for a in admins
                    ]
                ).execute()
            except Exception:
                continue

        return MaintenanceRunResult(
            created_complaints=created_count,
            schedules_advanced=advanced_count,
            escalated_complaints=escalated_count,
        )


    # ------------------------------------------------------------------
    # Super Admin Operations
    # ------------------------------------------------------------------
    def _build_manager_admin_item(self, mgr_row: dict[str, Any]) -> ManagerAdminItem:
        prof = mgr_row.get("profiles") or _single_or_none(
            self._client.table("profiles").select("*").eq("id", mgr_row["user_id"])
        ) or {}
        apt = mgr_row.get("apartments") or _single_or_none(
            self._client.table("apartments").select("*").eq("id", mgr_row["apartment_id"])
        ) or {}
        return ManagerAdminItem(
            user_id=UUID(mgr_row["user_id"]),
            email=prof.get("email", ""),
            full_name=prof.get("full_name", "Apartment Manager"),
            phone=prof.get("phone", ""),
            apartment_id=UUID(mgr_row["apartment_id"]),
            apartment_name=apt.get("name", ""),
            apartment_code=apt.get("code", ""),
            apartment_city=apt.get("city", ""),
            apartment_is_active=bool(apt.get("is_active", False)),
            approval_status=ManagerApprovalStatus(mgr_row["approval_status"]),
            is_active=bool(prof.get("is_active", True)),
            approved_at=mgr_row.get("approved_at"),
            created_at=mgr_row["created_at"],
        )

    def get_super_admin_dashboard(self, ctx: AuthProfileContext) -> SuperAdminDashboardMetrics:
        _ = ctx
        apts = self._client.table("apartments").select("*").order("created_at").execute().data or []
        mgrs = self._client.table("apartment_managers").select("*").execute().data or []
        profs = (
            self._client.table("profiles")
            .select("id, full_name, email, role, apartment_id")
            .execute()
            .data
            or []
        )
        residents = self._client.table("residents").select("user_id, apartment_id").execute().data or []
        providers = self._client.table("service_providers").select("user_id, apartment_id").execute().data or []
        comps = (
            self._client.table("complaints")
            .select("id, apartment_id, status, created_at, completed_at, escalated_at")
            .execute()
            .data
            or []
        )
        feedbacks = self._client.table("complaint_feedback").select("apartment_id, rating").execute().data or []

        prof_map = {p["id"]: p for p in profs}
        mgr_by_apt: dict[str, dict[str, Any]] = {}
        for m in mgrs:
            cur = mgr_by_apt.get(m["apartment_id"])
            if cur is None or m["approval_status"] == ManagerApprovalStatus.APPROVED.value:
                mgr_by_apt[m["apartment_id"]] = m

        apt_rows: list[ApartmentMetricsRow] = []
        all_res_hours: list[float] = []
        all_ratings: list[int] = []

        for apt in apts:
            aid = apt["id"]
            a_comps = [c for c in comps if c["apartment_id"] == aid]
            a_res = [r for r in residents if r["apartment_id"] == aid]
            a_prov = [p for p in providers if p["apartment_id"] == aid]
            a_fb = [int(f["rating"]) for f in feedbacks if f["apartment_id"] == aid]
            all_ratings.extend(a_fb)

            res_hours: list[float] = []
            for c in a_comps:
                if c["status"] == ComplaintStatus.COMPLETED.value and c.get("completed_at"):
                    c_dt = datetime.fromisoformat(c["created_at"].replace("Z", "+00:00"))
                    d_dt = datetime.fromisoformat(c["completed_at"].replace("Z", "+00:00"))
                    hrs = max(0.0, (d_dt - c_dt).total_seconds() / 3600.0)
                    res_hours.append(hrs)
                    all_res_hours.append(hrs)

            m_row = mgr_by_apt.get(aid)
            m_prof = prof_map.get(m_row["user_id"], {}) if m_row else {}
            apt_rows.append(
                ApartmentMetricsRow(
                    apartment_id=UUID(aid),
                    apartment_name=apt["name"],
                    apartment_code=apt["code"],
                    city=apt["city"],
                    is_active=bool(apt["is_active"]),
                    manager_user_id=UUID(m_row["user_id"]) if m_row else None,
                    manager_name=m_prof.get("full_name"),
                    manager_email=m_prof.get("email"),
                    manager_approval_status=(
                        ManagerApprovalStatus(m_row["approval_status"]) if m_row else None
                    ),
                    total_complaints=len(a_comps),
                    pending_count=sum(1 for c in a_comps if c["status"] == ComplaintStatus.PENDING.value),
                    accepted_count=sum(1 for c in a_comps if c["status"] == ComplaintStatus.ACCEPTED.value),
                    in_progress_count=sum(1 for c in a_comps if c["status"] == ComplaintStatus.IN_PROGRESS.value),
                    completed_count=sum(1 for c in a_comps if c["status"] == ComplaintStatus.COMPLETED.value),
                    overdue_count=sum(
                        1
                        for c in a_comps
                        if c.get("escalated_at") and c["status"] != ComplaintStatus.COMPLETED.value
                    ),
                    avg_resolution_hours=round(sum(res_hours) / len(res_hours), 2) if res_hours else None,
                    average_rating=round(sum(a_fb) / len(a_fb), 2) if a_fb else None,
                    residents_count=len(a_res),
                    providers_count=len(a_prov),
                )
            )

        return SuperAdminDashboardMetrics(
            total_apartments=len(apts),
            active_apartments=sum(1 for a in apts if a["is_active"]),
            total_managers=len(mgrs),
            pending_managers_count=sum(
                1 for m in mgrs if m["approval_status"] == ManagerApprovalStatus.PENDING.value
            ),
            total_residents=len(residents),
            total_providers=len(providers),
            total_complaints=len(comps),
            pending_complaints=sum(1 for c in comps if c["status"] == ComplaintStatus.PENDING.value),
            accepted_complaints=sum(1 for c in comps if c["status"] == ComplaintStatus.ACCEPTED.value),
            in_progress_complaints=sum(1 for c in comps if c["status"] == ComplaintStatus.IN_PROGRESS.value),
            completed_complaints=sum(1 for c in comps if c["status"] == ComplaintStatus.COMPLETED.value),
            overdue_complaints=sum(
                1 for c in comps if c.get("escalated_at") and c["status"] != ComplaintStatus.COMPLETED.value
            ),
            avg_resolution_hours=round(sum(all_res_hours) / len(all_res_hours), 2) if all_res_hours else None,
            average_rating=round(sum(all_ratings) / len(all_ratings), 2) if all_ratings else None,
            apartments=apt_rows,
        )

    def list_managers(
        self,
        ctx: AuthProfileContext,
        approval_status: ManagerApprovalStatus | None,
        search: str | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ManagerAdminItem], int]:
        _ = ctx
        query = self._client.table("apartment_managers").select("*").order("created_at", desc=True)
        if approval_status is not None:
            query = query.eq("approval_status", approval_status.value)
        rows = query.execute().data or []
        items = [self._build_manager_admin_item(r) for r in rows]
        if search and search.strip():
            q = search.strip().lower()
            items = [
                m
                for m in items
                if q in m.full_name.lower()
                or q in m.email.lower()
                or q in m.apartment_name.lower()
                or q in m.apartment_code.lower()
            ]
        total = len(items)
        offset = (page - 1) * page_size
        return items[offset : offset + page_size], total

    def get_manager_preview(
        self, ctx: AuthProfileContext, manager_user_id: UUID
    ) -> ManagerPreviewResponse:
        _ = ctx
        mgr_row = _single_or_none(
            self._client.table("apartment_managers").select("*").eq("user_id", str(manager_user_id))
        )
        if not mgr_row:
            raise NotFoundError("Apartment Manager not found")
        item = self._build_manager_admin_item(mgr_row)
        aid = str(item.apartment_id)
        comps_count = len(
            self._client.table("complaints").select("id").eq("apartment_id", aid).execute().data or []
        )
        res_count = len(
            self._client.table("residents").select("user_id").eq("apartment_id", aid).execute().data or []
        )
        prov_count = len(
            self._client.table("service_providers").select("user_id").eq("apartment_id", aid).execute().data or []
        )
        hist_rows = (
            self._client.table("status_history")
            .select("*")
            .eq("actor_id", str(manager_user_id))
            .order("created_at", desc=True)
            .limit(30)
            .execute()
            .data
            or []
        )
        return ManagerPreviewResponse(
            manager=item,
            total_complaints=comps_count,
            residents_count=res_count,
            providers_count=prov_count,
            timeline=self._build_activity_entries(hist_rows),
        )

    def update_manager_approval(
        self,
        ctx: AuthProfileContext,
        manager_user_id: UUID,
        approval_status: ManagerApprovalStatus,
    ) -> ManagerAdminItem:
        mgr_row = _single_or_none(
            self._client.table("apartment_managers").select("*").eq("user_id", str(manager_user_id))
        )
        if not mgr_row:
            raise NotFoundError("Apartment Manager not found")

        now_iso = datetime.now(UTC).isoformat()
        apt_id = mgr_row["apartment_id"]
        if approval_status == ManagerApprovalStatus.APPROVED:
            other_approved = _single_or_none(
                self._client.table("apartment_managers")
                .select("user_id")
                .eq("apartment_id", apt_id)
                .eq("approval_status", ManagerApprovalStatus.APPROVED.value)
                .neq("user_id", str(manager_user_id))
            )
            if other_approved:
                raise ConflictError("This apartment already has an active approved manager")

        update_payload: dict[str, Any] = {
            "approval_status": approval_status.value,
            "updated_at": now_iso,
        }
        if approval_status == ManagerApprovalStatus.APPROVED:
            update_payload["approved_by"] = str(ctx.user_id)
            update_payload["approved_at"] = now_iso

        updated = (
            self._client.table("apartment_managers")
            .update(update_payload)
            .eq("user_id", str(manager_user_id))
            .execute()
            .data[0]
        )

        # Activate apartment when manager is approved
        if approval_status == ManagerApprovalStatus.APPROVED:
            self._client.table("apartments").update({"is_active": True}).eq("id", apt_id).execute()

        self._record_audit_log(
            actor=ctx,
            action=f"manager_{approval_status.value}",
            target_type="apartment_manager",
            target_id=str(manager_user_id),
            apartment_id=UUID(apt_id),
            details={"approval_status": approval_status.value},
        )
        return self._build_manager_admin_item(updated)

    def list_super_admin_apartments(self, ctx: AuthProfileContext) -> list[SuperAdminApartmentItem]:
        _ = ctx
        apts = self._client.table("apartments").select("*").order("created_at").execute().data or []
        mgrs = self._client.table("apartment_managers").select("*").execute().data or []
        profs = self._client.table("profiles").select("id, full_name, email").execute().data or []
        residents = self._client.table("residents").select("apartment_id").execute().data or []
        providers = self._client.table("service_providers").select("apartment_id").execute().data or []
        comps = self._client.table("complaints").select("apartment_id").execute().data or []

        prof_map = {p["id"]: p for p in profs}
        mgr_by_apt: dict[str, dict[str, Any]] = {}
        for m in mgrs:
            cur = mgr_by_apt.get(m["apartment_id"])
            if cur is None or m["approval_status"] == ManagerApprovalStatus.APPROVED.value:
                mgr_by_apt[m["apartment_id"]] = m

        result: list[SuperAdminApartmentItem] = []
        for apt in apts:
            aid = apt["id"]
            m = mgr_by_apt.get(aid)
            mp = prof_map.get(m["user_id"], {}) if m else {}
            result.append(
                SuperAdminApartmentItem(
                    id=UUID(aid),
                    name=apt["name"],
                    code=apt["code"],
                    address=apt["address"],
                    city=apt["city"],
                    is_active=bool(apt["is_active"]),
                    manager_user_id=UUID(m["user_id"]) if m else None,
                    manager_name=mp.get("full_name"),
                    manager_email=mp.get("email"),
                    manager_approval_status=(
                        ManagerApprovalStatus(m["approval_status"]) if m else None
                    ),
                    residents_count=sum(1 for r in residents if r["apartment_id"] == aid),
                    providers_count=sum(1 for p in providers if p["apartment_id"] == aid),
                    complaints_count=sum(1 for c in comps if c["apartment_id"] == aid),
                    created_at=apt["created_at"],
                )
            )
        return result

    def create_super_admin_apartment(
        self, ctx: AuthProfileContext, payload: SuperAdminApartmentCreateRequest
    ) -> SuperAdminApartmentItem:
        code = payload.code.strip().upper()
        if _single_or_none(self._client.table("apartments").select("id").eq("code", code)):
            raise ConflictError("Apartment code already exists")
        row = (
            self._client.table("apartments")
            .insert(
                {
                    "name": payload.name.strip(),
                    "code": code,
                    "address": payload.address.strip(),
                    "city": payload.city.strip(),
                    "is_active": payload.is_active,
                }
            )
            .execute()
            .data[0]
        )
        self._record_audit_log(
            actor=ctx,
            action="create_apartment",
            target_type="apartment",
            target_id=str(row["id"]),
            apartment_id=UUID(row["id"]),
            details={"code": code, "name": payload.name.strip()},
        )
        return SuperAdminApartmentItem(
            id=UUID(row["id"]),
            name=row["name"],
            code=row["code"],
            address=row["address"],
            city=row["city"],
            is_active=bool(row["is_active"]),
            created_at=row["created_at"],
        )

    def update_super_admin_apartment(
        self,
        ctx: AuthProfileContext,
        apartment_id: UUID,
        payload: SuperAdminApartmentUpdateRequest,
    ) -> SuperAdminApartmentItem:
        updates: dict[str, Any] = {}
        if payload.name is not None:
            updates["name"] = payload.name.strip()
        if payload.code is not None:
            updates["code"] = payload.code.strip().upper()
        if payload.address is not None:
            updates["address"] = payload.address.strip()
        if payload.city is not None:
            updates["city"] = payload.city.strip()
        if payload.is_active is not None:
            updates["is_active"] = payload.is_active
        if not updates:
            raise ValidationAppError("No apartment fields provided for update")
        rows = (
            self._client.table("apartments")
            .update(updates)
            .eq("id", str(apartment_id))
            .execute()
            .data
            or []
        )
        if not rows:
            raise NotFoundError("Apartment not found")
        self._record_audit_log(
            actor=ctx,
            action="update_apartment",
            target_type="apartment",
            target_id=str(apartment_id),
            apartment_id=apartment_id,
            details=updates,
        )
        return next(
            (a for a in self.list_super_admin_apartments(ctx) if a.id == apartment_id),
            SuperAdminApartmentItem(
                id=UUID(rows[0]["id"]),
                name=rows[0]["name"],
                code=rows[0]["code"],
                address=rows[0]["address"],
                city=rows[0]["city"],
                is_active=bool(rows[0]["is_active"]),
                created_at=rows[0]["created_at"],
            ),
        )

    def assign_apartment_manager(
        self, ctx: AuthProfileContext, apartment_id: UUID, manager_user_id: UUID
    ) -> SuperAdminApartmentItem:
        apt = _single_or_none(self._client.table("apartments").select("*").eq("id", str(apartment_id)))
        if not apt:
            raise NotFoundError("Apartment not found")
        prof = _single_or_none(
            self._client.table("profiles").select("*").eq("id", str(manager_user_id))
        )
        if not prof or prof["role"] != AppRole.APARTMENT_MANAGER.value:
            raise ValidationAppError("Target user must have role apartment_manager")

        now_iso = datetime.now(UTC).isoformat()
        # Suspend any previous approved manager on this apartment
        self._client.table("apartment_managers").update(
            {"approval_status": ManagerApprovalStatus.SUSPENDED.value, "updated_at": now_iso}
        ).eq("apartment_id", str(apartment_id)).eq(
            "approval_status", ManagerApprovalStatus.APPROVED.value
        ).execute()

        self._client.table("profiles").update(
            {"apartment_id": str(apartment_id), "updated_at": now_iso}
        ).eq("id", str(manager_user_id)).execute()

        self._client.table("apartment_managers").upsert(
            {
                "user_id": str(manager_user_id),
                "apartment_id": str(apartment_id),
                "approval_status": ManagerApprovalStatus.APPROVED.value,
                "approved_by": str(ctx.user_id),
                "approved_at": now_iso,
                "updated_at": now_iso,
            },
            on_conflict="user_id",
        ).execute()

        self._record_audit_log(
            actor=ctx,
            action="assign_apartment_manager",
            target_type="apartment",
            target_id=str(apartment_id),
            apartment_id=apartment_id,
            details={"manager_user_id": str(manager_user_id)},
        )
        return next(a for a in self.list_super_admin_apartments(ctx) if a.id == apartment_id)

    def list_apartment_residents_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID, page: int, page_size: int
    ) -> tuple[list[ResidentAdminItem], int]:
        scoped = AuthProfileContext(
            user_id=ctx.user_id,
            email=ctx.email,
            full_name=ctx.full_name,
            phone=ctx.phone,
            role=AppRole.APARTMENT_MANAGER,
            apartment_id=apartment_id,
            is_active=True,
        )
        return self.list_admin_residents(ctx=scoped, page=page, page_size=page_size)

    def list_apartment_providers_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID, page: int, page_size: int
    ) -> tuple[list[ProviderAdminItem], int]:
        scoped = AuthProfileContext(
            user_id=ctx.user_id,
            email=ctx.email,
            full_name=ctx.full_name,
            phone=ctx.phone,
            role=AppRole.APARTMENT_MANAGER,
            apartment_id=apartment_id,
            is_active=True,
        )
        return self.list_admin_providers(ctx=scoped, page=page, page_size=page_size)

    def list_apartment_complaints_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID, page: int, page_size: int
    ) -> tuple[list[ComplaintSummary], int]:
        scoped = AuthProfileContext(
            user_id=ctx.user_id,
            email=ctx.email,
            full_name=ctx.full_name,
            phone=ctx.phone,
            role=AppRole.APARTMENT_MANAGER,
            apartment_id=apartment_id,
            is_active=True,
        )
        return self.list_admin_complaints(
            ctx=scoped,
            status_filter=None,
            category_id=None,
            provider_id=None,
            search=None,
            page=page,
            page_size=page_size,
        )

    def list_all_providers_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID | None, page: int, page_size: int
    ) -> tuple[list[ProviderAdminItem], int]:
        _ = ctx
        if apartment_id is not None:
            return self.list_apartment_providers_readonly(ctx, apartment_id, page, page_size)
        apts = self._client.table("apartments").select("id").execute().data or []
        all_items: list[ProviderAdminItem] = []
        for a in apts:
            items, _ = self.list_apartment_providers_readonly(ctx, UUID(a["id"]), 1, 100)
            all_items.extend(items)
        total = len(all_items)
        offset = (page - 1) * page_size
        return all_items[offset : offset + page_size], total

    def list_audit_logs(
        self, ctx: AuthProfileContext, apartment_id: UUID | None, page: int, page_size: int
    ) -> tuple[list[AuditLogItem], int]:
        _ = ctx
        offset = (page - 1) * page_size
        query = (
            self._client.table("audit_logs")
            .select("*", count="exact")
            .order("created_at", desc=True)
        )
        if apartment_id is not None:
            query = query.eq("apartment_id", str(apartment_id))
        res = query.range(offset, offset + page_size - 1).execute()
        rows = res.data or []
        total = res.count if res.count is not None else len(rows)
        return [AuditLogItem(**r) for r in rows], total
