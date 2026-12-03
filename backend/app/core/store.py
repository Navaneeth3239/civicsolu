from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Protocol
from uuid import UUID, uuid4

from supabase import Client, create_client

from app.core.config import Settings
from app.core.errors import AppError, ConflictError, ForbiddenError, NotFoundError, ValidationAppError
from app.schemas.admin import (
    AdminCreateResidentRequest,
    AdminDashboardMetrics,
    AnnouncementItem,
    BlockItem,
    CategoryCount,
    NotificationItem,
    ProviderAdminItem,
    ResidentAdminItem,
    StatusCount,
    UnitAdminItem,
)
from app.schemas.auth import (
    ApartmentSummary,
    CategorySummary,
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
    ProviderApprovalStatus,
    VerificationStatus,
)
from app.schemas.complaints import (
    AttachmentItem,
    ComplaintDetailResponse,
    ComplaintFeedbackItem,
    ComplaintSummary,
    ProviderPublicSummary,
    ResidentBrief,
    StatusHistoryItem,
)


@dataclass
class AuthProfileContext:
    user_id: UUID
    email: str
    full_name: str
    phone: str
    role: AppRole
    apartment_id: UUID
    is_active: bool
    verification_status: VerificationStatus | None = None
    unit_id: UUID | None = None
    approval_status: ProviderApprovalStatus | None = None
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

    def create_admin_category(self, slug: str, name: str, description: str, icon_name: str) -> CategorySummary: ...

    def update_admin_category(
        self,
        category_id: UUID,
        name: str | None,
        description: str | None,
        icon_name: str | None,
        is_active: bool | None,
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

    def get_monthly_complaint_export(
        self, ctx: AuthProfileContext, year: int, month: int
    ) -> tuple[ApartmentSummary, list[ComplaintDetailResponse]]: ...

    def submit_feedback(
        self, ctx: AuthProfileContext, complaint_id: UUID, rating: int, comment: str
    ) -> ComplaintFeedbackItem: ...

    def list_provider_feedback(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[ComplaintFeedbackItem], int]: ...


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

    def health_check(self) -> bool:
        resp = self._client.table("categories").select("id").limit(1).execute()
        return resp.data is not None

    def get_auth_context(self, user_id: UUID) -> AuthProfileContext | None:
        profile = _single_or_none(self._client.table("profiles").select("*").eq("id", str(user_id)))
        if not profile:
            return None

        role = AppRole(profile["role"])
        verification_status: VerificationStatus | None = None
        unit_id: UUID | None = None
        approval_status: ProviderApprovalStatus | None = None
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

        return AuthProfileContext(
            user_id=UUID(profile["id"]),
            email=profile["email"],
            full_name=profile["full_name"],
            phone=profile["phone"],
            role=role,
            apartment_id=UUID(profile["apartment_id"]),
            is_active=bool(profile["is_active"]),
            verification_status=verification_status,
            unit_id=unit_id,
            approval_status=approval_status,
            is_available=is_available,
            eligible_category_ids=eligible_ids,
        )

    def get_me(self, ctx: AuthProfileContext) -> MeResponse:
        apt_row = (
            self._client.table("apartments").select("*").eq("id", str(ctx.apartment_id)).single().execute().data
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

    def _hydrate_complaints(
        self, rows: list[dict[str, Any]], include_resident_pii: bool
    ) -> list[ComplaintSummary]:
        if not rows:
            return []

        cat_ids = list({row["category_id"] for row in rows})
        cats_data = (
            self._client.table("categories").select("id, name, slug").in_("id", cat_ids).execute().data or []
        )
        cat_map = {c["id"]: c for c in cats_data}

        profile_ids: set[str] = set()
        unit_ids: set[str] = set()
        for row in rows:
            if row.get("assigned_provider_id"):
                profile_ids.add(row["assigned_provider_id"])
            if include_resident_pii:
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
            res_prof = prof_map.get(r["resident_id"]) if include_resident_pii else None
            unit_row = unit_map.get(r.get("unit_id") or "") if include_resident_pii else None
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
                    created_at=r["created_at"],
                    accepted_at=r.get("accepted_at"),
                    started_at=r.get("started_at"),
                    completed_at=r.get("completed_at"),
                    updated_at=r["updated_at"],
                )
            )
        return summaries

    def _build_detail(self, ctx: AuthProfileContext, row: dict[str, Any]) -> ComplaintDetailResponse:
        include_resident_pii = ctx.role in (AppRole.RESIDENT, AppRole.ADMIN) or (
            ctx.role == AppRole.SERVICE_PROVIDER and row.get("assigned_provider_id") == str(ctx.user_id)
        )
        summary = self._hydrate_complaints([row], include_resident_pii=include_resident_pii)[0]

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
        return self._build_detail(ctx, row)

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
        return self._hydrate_complaints(rows, include_resident_pii=True), total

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
        return self._hydrate_complaints(rows, include_resident_pii=True), total

    def _assert_can_view(self, ctx: AuthProfileContext, row: dict[str, Any]) -> None:
        if UUID(row["apartment_id"]) != ctx.apartment_id:
            raise ForbiddenError("Cross-apartment complaint access is denied")

        if ctx.role == AppRole.ADMIN:
            return
        if ctx.role == AppRole.RESIDENT and UUID(row["resident_id"]) == ctx.user_id:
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
            .select("*, profiles!fk_announcements_author_same_apt(full_name)", count="exact")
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
        apt_id = str(ctx.apartment_id)
        complaints = (
            self._client.table("complaints")
            .select("status, category_id, created_at, completed_at")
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

        for c in complaints:
            st = ComplaintStatus(c["status"])
            status_counts[st] += 1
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
        return self._hydrate_complaints(rows, include_resident_pii=True), total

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

    def create_admin_category(self, slug: str, name: str, description: str, icon_name: str) -> CategorySummary:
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
