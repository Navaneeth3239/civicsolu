from __future__ import annotations

import threading
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

from app.core.errors import ConflictError, ForbiddenError, NotFoundError, ValidationAppError
from app.core.store import AuthProfileContext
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


class InMemoryDataStore:
    """Thread-safe in-memory DataStore mirroring Supabase PostgreSQL constraints and RPC behavior."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._seq = 0
        self.apartments: dict[UUID, dict[str, Any]] = {}
        self.blocks: dict[UUID, dict[str, Any]] = {}
        self.units: dict[UUID, dict[str, Any]] = {}
        self.profiles: dict[UUID, dict[str, Any]] = {}
        self.residents: dict[UUID, dict[str, Any]] = {}
        self.providers: dict[UUID, dict[str, Any]] = {}
        self.categories: dict[UUID, dict[str, Any]] = {}
        self.provider_categories: set[tuple[UUID, UUID]] = set()
        self.complaints: dict[UUID, dict[str, Any]] = {}
        self.history: list[dict[str, Any]] = []
        self.attachments: list[dict[str, Any]] = []
        self.notifications: dict[UUID, dict[str, Any]] = {}
        self.announcements: dict[UUID, dict[str, Any]] = {}
        self.feedback: dict[UUID, dict[str, Any]] = {}
        self.me_too: set[tuple[UUID, UUID]] = set()
        self.schedules: dict[UUID, dict[str, Any]] = {}
        self.push_tokens: dict[tuple[UUID, str], dict[str, Any]] = {}
        self.apartment_managers: dict[UUID, dict[str, Any]] = {}
        self.audit_logs: list[dict[str, Any]] = []

    def health_check(self) -> bool:
        return True

    def get_auth_context(self, user_id: UUID) -> AuthProfileContext | None:
        prof = self.profiles.get(user_id)
        if not prof:
            return None
        role = AppRole(prof["role"])
        apt_id = prof.get("apartment_id")
        apt_is_active = True
        if apt_id is not None:
            apt_row = self.apartments.get(apt_id)
            apt_is_active = bool(apt_row and apt_row.get("is_active", True))

        verification_status = None
        unit_id = None
        approval_status = None
        manager_approval_status = None
        is_available = None
        eligible: tuple[UUID, ...] = ()

        if role == AppRole.RESIDENT:
            res = self.residents.get(user_id)
            if res:
                verification_status = VerificationStatus(res["verification_status"])
                unit_id = res["unit_id"]
        elif role == AppRole.SERVICE_PROVIDER:
            prov = self.providers.get(user_id)
            if prov:
                approval_status = ProviderApprovalStatus(prov["approval_status"])
                is_available = prov["is_available"]
            eligible = tuple(cid for pid, cid in self.provider_categories if pid == user_id)
        elif role == AppRole.APARTMENT_MANAGER:
            mgr = self.apartment_managers.get(user_id)
            manager_approval_status = (
                ManagerApprovalStatus(mgr["approval_status"])
                if mgr
                else ManagerApprovalStatus.PENDING
            )

        return AuthProfileContext(
            user_id=user_id,
            email=prof["email"],
            full_name=prof["full_name"],
            phone=prof["phone"],
            role=role,
            apartment_id=apt_id,
            is_active=prof["is_active"],
            apartment_is_active=apt_is_active,
            verification_status=verification_status,
            unit_id=unit_id,
            approval_status=approval_status,
            manager_approval_status=manager_approval_status,
            is_available=is_available,
            eligible_category_ids=eligible,
        )

    def get_me(self, ctx: AuthProfileContext) -> MeResponse:
        apt = self.apartments[ctx.apartment_id] if ctx.apartment_id is not None else None
        unit_summary = None
        if ctx.unit_id and ctx.unit_id in self.units:
            u = self.units[ctx.unit_id]
            blk = self.blocks[u["block_id"]]
            unit_summary = UnitSummary(
                id=u["id"],
                block_id=u["block_id"],
                block_name=blk["name"],
                unit_number=u["unit_number"],
                floor=u["floor"],
            )
        eligible = [
            CategorySummary(**self.categories[cid])
            for cid in ctx.eligible_category_ids
            if cid in self.categories and self.categories[cid]["is_active"]
        ]
        prov_ratings = [f["rating"] for f in self.feedback.values() if f["provider_id"] == ctx.user_id]
        return MeResponse(
            id=ctx.user_id,
            email=ctx.email,
            full_name=ctx.full_name,
            phone=ctx.phone,
            role=ctx.role,
            is_active=ctx.is_active,
            apartment=ApartmentSummary(**apt) if apt is not None else None,
            unit=unit_summary,
            verification_status=ctx.verification_status,
            approval_status=ctx.approval_status,
            manager_approval_status=ctx.manager_approval_status,
            is_available=ctx.is_available,
            eligible_categories=eligible,
            average_rating=round(sum(prov_ratings) / len(prov_ratings), 2) if prov_ratings else None,
            rating_count=len(prov_ratings),
        )

    def list_categories(self, include_inactive: bool = False) -> list[CategorySummary]:
        rows = [CategorySummary(**c) for c in self.categories.values() if include_inactive or c["is_active"]]
        return sorted(rows, key=lambda x: x.sort_order)

    def _to_summary(
        self, row: dict[str, Any], include_resident_pii: bool, current_user_id: UUID | None = None
    ) -> ComplaintSummary:
        cat = self.categories[row["category_id"]]
        prov = self.profiles.get(row["assigned_provider_id"]) if row["assigned_provider_id"] else None
        can_see = include_resident_pii or (current_user_id is not None and row["resident_id"] == current_user_id)
        res_prof = self.profiles.get(row["resident_id"]) if can_see else None
        unit = self.units.get(row["unit_id"]) if (can_see and row["unit_id"]) else None
        mt_count = sum(1 for cid, _ in self.me_too if cid == row["id"])
        has_mt = (row["id"], current_user_id) in self.me_too if current_user_id else False
        return ComplaintSummary(
            id=row["id"],
            complaint_code=row["complaint_code"],
            apartment_id=row["apartment_id"],
            category_id=row["category_id"],
            category_name=cat["name"],
            category_slug=cat["slug"],
            title=row["title"],
            description=row["description"],
            location_label=row["location_label"],
            priority=row["priority"],
            status=row["status"],
            assigned_provider_id=row["assigned_provider_id"],
            assigned_provider_name=prov["full_name"] if prov else None,
            resident_name=res_prof["full_name"] if res_prof else None,
            unit_number=unit["unit_number"] if unit else None,
            me_too_count=mt_count,
            has_me_too=has_mt,
            resident_confirmed_at=row.get("resident_confirmed_at"),
            reopen_count=row.get("reopen_count", 0),
            last_reopened_at=row.get("last_reopened_at"),
            escalated_at=row.get("escalated_at"),
            is_preventive=row.get("is_preventive", False),
            schedule_id=row.get("schedule_id"),
            is_own_complaint=(row["resident_id"] == current_user_id) if current_user_id else None,
            created_at=row["created_at"],
            accepted_at=row["accepted_at"],
            started_at=row["started_at"],
            completed_at=row["completed_at"],
            updated_at=row["updated_at"],
        )

    def _to_detail(self, ctx: AuthProfileContext, row: dict[str, Any]) -> ComplaintDetailResponse:
        include_resident_pii = (
            ctx.role in {AppRole.APARTMENT_MANAGER, AppRole.SUPER_ADMIN}
            or (ctx.role == AppRole.RESIDENT and row["resident_id"] == ctx.user_id)
            or (ctx.role == AppRole.SERVICE_PROVIDER and row["assigned_provider_id"] == ctx.user_id)
        )
        summary = self._to_summary(row, include_resident_pii=include_resident_pii, current_user_id=ctx.user_id)
        prov_summary = None
        if row["assigned_provider_id"]:
            p = self.profiles[row["assigned_provider_id"]]
            prov_summary = ProviderPublicSummary(id=p["id"], full_name=p["full_name"], phone=p["phone"] or None)

        res_brief = None
        if include_resident_pii:
            rp = self.profiles[row["resident_id"]]
            unit = self.units.get(row["unit_id"]) if row["unit_id"] else None
            blk = self.blocks.get(unit["block_id"]) if unit else None
            res_brief = ResidentBrief(
                id=rp["id"],
                full_name=rp["full_name"],
                unit_number=unit["unit_number"] if unit else None,
                block_name=blk["name"] if blk else None,
            )

        hist = [
            StatusHistoryItem(
                id=h["id"],
                old_status=h["old_status"],
                new_status=h["new_status"],
                actor_id=h["actor_id"],
                actor_name=self.profiles[h["actor_id"]]["full_name"],
                actor_role=h["actor_role"],
                remarks=h["remarks"],
                created_at=h["created_at"],
            )
            for h in self.history
            if h["complaint_id"] == row["id"]
        ]
        atts = [
            AttachmentItem(
                id=a["id"],
                complaint_id=a["complaint_id"],
                uploaded_by=a["uploaded_by"],
                attachment_type=a["attachment_type"],
                mime_type=a["mime_type"],
                byte_size=a["byte_size"],
                signed_url=f"https://storage.local/signed/{a['storage_path']}",
                created_at=a["created_at"],
            )
            for a in self.attachments
            if a["complaint_id"] == row["id"]
        ]
        fb_row = self.feedback.get(row["id"])
        fb_item = self._to_feedback_item(fb_row) if fb_row else None
        return ComplaintDetailResponse(
            **summary.model_dump(),
            completion_notes=row["completion_notes"],
            assigned_provider=prov_summary,
            resident=res_brief,
            history=hist,
            attachments=atts,
            feedback=fb_item,
        )

    def _to_feedback_item(self, fb: dict[str, Any]) -> ComplaintFeedbackItem:
        return ComplaintFeedbackItem(
            id=fb["id"],
            complaint_id=fb["complaint_id"],
            resident_id=fb["resident_id"],
            resident_name=self.profiles[fb["resident_id"]]["full_name"],
            provider_id=fb["provider_id"],
            provider_name=self.profiles[fb["provider_id"]]["full_name"],
            rating=fb["rating"],
            comment=fb["comment"],
            created_at=fb["created_at"],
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
        cat = self.categories.get(category_id)
        if not cat or not cat["is_active"]:
            raise ValidationAppError("Selected maintenance category is invalid or inactive")

        with self._lock:
            self._seq += 1
            now = datetime.now(UTC)
            cid = uuid4()
            row = {
                "id": cid,
                "complaint_code": f"CS-{now.year}-{self._seq:04d}",
                "apartment_id": ctx.apartment_id,
                "unit_id": ctx.unit_id,
                "resident_id": ctx.user_id,
                "category_id": category_id,
                "title": title.strip(),
                "description": description.strip(),
                "location_label": location_label.strip(),
                "priority": priority,
                "status": ComplaintStatus.PENDING,
                "assigned_provider_id": None,
                "completion_notes": None,
                "created_at": now,
                "accepted_at": None,
                "started_at": None,
                "completed_at": None,
                "updated_at": now,
            }
            self.complaints[cid] = row
            self.history.append(
                {
                    "id": uuid4(),
                    "complaint_id": cid,
                    "old_status": None,
                    "new_status": ComplaintStatus.PENDING,
                    "actor_id": ctx.user_id,
                    "actor_role": ctx.role,
                    "remarks": "Complaint submitted",
                    "created_at": now,
                }
            )
            self._notify_providers_for_new_complaint(row, now)
            return self._to_detail(ctx, row)

    def _notify_providers_for_new_complaint(self, row: dict[str, Any], now: datetime) -> None:
        for pid, sp in self.providers.items():
            if (
                sp["apartment_id"] == row["apartment_id"]
                and sp["approval_status"] == ProviderApprovalStatus.APPROVED
                and (pid, row["category_id"]) in self.provider_categories
            ):
                nid = uuid4()
                prio = row["priority"].value if hasattr(row["priority"], "value") else str(row["priority"])
                self.notifications[nid] = {
                    "id": nid,
                    "recipient_id": pid,
                    "apartment_id": row["apartment_id"],
                    "complaint_id": row["id"],
                    "event_type": "new_job_available",
                    "title": f"New {prio.upper()} Job Available",
                    "message": f"{row['complaint_code']}: {row['title']} at {row['location_label']}.",
                    "is_read": False,
                    "read_at": None,
                    "created_at": now,
                }

    def list_resident_complaints(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        search: str | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]:
        rows = [
            c
            for c in self.complaints.values()
            if c["apartment_id"] == ctx.apartment_id and c["resident_id"] == ctx.user_id
        ]
        if status_filter:
            rows = [c for c in rows if c["status"] == status_filter]
        if search:
            q = search.lower().strip()
            rows = [c for c in rows if q in c["title"].lower() or q in c["complaint_code"].lower()]
        rows.sort(key=lambda c: c["created_at"], reverse=True)
        total = len(rows)
        start = (page - 1) * page_size
        return [self._to_summary(r, True) for r in rows[start : start + page_size]], total

    def list_provider_available(
        self,
        ctx: AuthProfileContext,
        category_id: UUID | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]:
        if category_id and category_id not in ctx.eligible_category_ids:
            raise ForbiddenError("You are not eligible for the requested category")
        rows = [
            c
            for c in self.complaints.values()
            if c["apartment_id"] == ctx.apartment_id
            and c["status"] == ComplaintStatus.PENDING
            and c["category_id"] in ctx.eligible_category_ids
            and (category_id is None or c["category_id"] == category_id)
        ]
        rows.sort(key=lambda c: c["created_at"], reverse=True)
        total = len(rows)
        start = (page - 1) * page_size
        return [self._to_summary(r, False) for r in rows[start : start + page_size]], total

    def list_provider_tasks(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]:
        rows = [
            c
            for c in self.complaints.values()
            if c["apartment_id"] == ctx.apartment_id and c["assigned_provider_id"] == ctx.user_id
        ]
        if status_filter:
            rows = [c for c in rows if c["status"] == status_filter]
        rows.sort(key=lambda c: c["updated_at"], reverse=True)
        total = len(rows)
        start = (page - 1) * page_size
        return [self._to_summary(r, True) for r in rows[start : start + page_size]], total

    def get_complaint_detail(self, ctx: AuthProfileContext, complaint_id: UUID) -> ComplaintDetailResponse:
        row = self.complaints.get(complaint_id)
        if not row:
            raise NotFoundError("Complaint not found")
        if row["apartment_id"] != ctx.apartment_id:
            raise ForbiddenError("Cross-apartment complaint access is denied")
        if ctx.role == AppRole.SERVICE_PROVIDER:
            is_assigned = row["assigned_provider_id"] == ctx.user_id
            is_eligible_pending = (
                row["status"] == ComplaintStatus.PENDING and row["category_id"] in ctx.eligible_category_ids
            )
            if not (is_assigned or is_eligible_pending):
                raise ForbiddenError("You are not authorized to view this complaint")
        return self._to_detail(ctx, row)

    def list_apartment_complaints(
        self,
        ctx: AuthProfileContext,
        status_filter: ComplaintStatus | None,
        category_id: UUID | None,
        search: str | None,
        page: int,
        page_size: int,
    ) -> tuple[list[ComplaintSummary], int]:
        rows = [c for c in self.complaints.values() if c["apartment_id"] == ctx.apartment_id]
        if status_filter:
            rows = [c for c in rows if c["status"] == status_filter]
        if category_id:
            rows = [c for c in rows if c["category_id"] == category_id]
        if search:
            q = search.lower().strip()
            rows = [
                c
                for c in rows
                if q in c["title"].lower() or q in c["complaint_code"].lower() or q in c["location_label"].lower()
            ]
        rows.sort(key=lambda c: c["created_at"], reverse=True)
        total = len(rows)
        start = (page - 1) * page_size
        items = [
            self._to_summary(r, False, current_user_id=ctx.user_id)
            for r in rows[start : start + page_size]
        ]
        return items, total

    def toggle_me_too(self, ctx: AuthProfileContext, complaint_id: UUID) -> MeTooResponse:
        row = self.complaints.get(complaint_id)
        if not row:
            raise NotFoundError("Complaint not found")
        if row["apartment_id"] != ctx.apartment_id:
            raise ForbiddenError("Cross-apartment access is denied")
        if row["resident_id"] == ctx.user_id:
            raise ConflictError("You already submitted this complaint")
        key = (complaint_id, ctx.user_id)
        if key in self.me_too:
            self.me_too.remove(key)
            has_mt = False
        else:
            self.me_too.add(key)
            has_mt = True
        cnt = sum(1 for cid, _ in self.me_too if cid == complaint_id)
        return MeTooResponse(complaint_id=complaint_id, me_too_count=cnt, has_me_too=has_mt)

    def confirm_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, remarks: str | None
    ) -> ComplaintDetailResponse:
        row = self.complaints.get(complaint_id)
        if not row:
            raise NotFoundError("Complaint not found")
        if row["apartment_id"] != ctx.apartment_id or row["resident_id"] != ctx.user_id:
            raise ForbiddenError("Only the submitting resident can confirm completion")
        if row["status"] != ComplaintStatus.COMPLETED:
            raise ConflictError("Only completed complaints can be confirmed")
        if not row.get("resident_confirmed_at"):
            now = datetime.now(UTC)
            row["resident_confirmed_at"] = now
            row["updated_at"] = now
            self.history.append(
                {
                    "id": uuid4(),
                    "complaint_id": complaint_id,
                    "old_status": ComplaintStatus.COMPLETED,
                    "new_status": ComplaintStatus.COMPLETED,
                    "actor_id": ctx.user_id,
                    "actor_role": ctx.role,
                    "remarks": (remarks or "").strip() or "Resident confirmed the repair",
                    "created_at": now,
                }
            )
            if row["assigned_provider_id"]:
                nid = uuid4()
                self.notifications[nid] = {
                    "id": nid,
                    "recipient_id": row["assigned_provider_id"],
                    "apartment_id": ctx.apartment_id,
                    "complaint_id": complaint_id,
                    "event_type": "complaint_confirmed",
                    "title": "Resolution Confirmed",
                    "message": f"{ctx.full_name} confirmed your work on {row['complaint_code']}.",
                    "is_read": False,
                    "read_at": None,
                    "created_at": now,
                }
        return self._to_detail(ctx, row)

    def reopen_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, reason: str, reassign: bool
    ) -> ComplaintDetailResponse:
        row = self.complaints.get(complaint_id)
        if not row:
            raise NotFoundError("Complaint not found")
        if row["apartment_id"] != ctx.apartment_id or row["resident_id"] != ctx.user_id:
            raise ForbiddenError("Only the submitting resident can reopen this complaint")
        if row["status"] != ComplaintStatus.COMPLETED:
            raise ConflictError("Only completed complaints can be reopened")
        now = datetime.now(UTC)
        target_pending = reassign or row["assigned_provider_id"] is None
        new_status = ComplaintStatus.PENDING if target_pending else ComplaintStatus.IN_PROGRESS
        old_prov = row["assigned_provider_id"]
        row["status"] = new_status
        row["completed_at"] = None
        row["resident_confirmed_at"] = None
        row["reopen_count"] = row.get("reopen_count", 0) + 1
        row["last_reopened_at"] = now
        row["updated_at"] = now
        if target_pending:
            row["assigned_provider_id"] = None
            row["accepted_at"] = None
            row["started_at"] = None
            row["completion_notes"] = None
            row["escalated_at"] = None
        self.history.append(
            {
                "id": uuid4(),
                "complaint_id": complaint_id,
                "old_status": ComplaintStatus.COMPLETED,
                "new_status": new_status,
                "actor_id": ctx.user_id,
                "actor_role": ctx.role,
                "remarks": f"Reopened: {reason.strip()}",
                "created_at": now,
            }
        )
        recipients = {
            pid
            for pid, p in self.profiles.items()
            if p["apartment_id"] == ctx.apartment_id and p["role"] == AppRole.APARTMENT_MANAGER
        }
        if not target_pending and old_prov:
            recipients.add(old_prov)
        for rid in recipients:
            nid = uuid4()
            self.notifications[nid] = {
                "id": nid,
                "recipient_id": rid,
                "apartment_id": ctx.apartment_id,
                "complaint_id": complaint_id,
                "event_type": "complaint_reopened",
                "title": "Complaint Reopened by Resident",
                "message": f"{row['complaint_code']} ({row['title']}) was reopened: {reason.strip()}",
                "is_read": False,
                "read_at": None,
                "created_at": now,
            }
        if target_pending:
            self._notify_providers_for_new_complaint(row, now)
        return self._to_detail(ctx, row)

    def accept_complaint(self, ctx: AuthProfileContext, complaint_id: UUID) -> ComplaintDetailResponse:
        with self._lock:
            row = self.complaints.get(complaint_id)
            if not row:
                raise NotFoundError("Complaint not found")
            if row["apartment_id"] != ctx.apartment_id:
                raise ForbiddenError("Complaint belongs to a different apartment")
            if row["category_id"] not in ctx.eligible_category_ids:
                raise ForbiddenError("Provider is not eligible for this category")
            if row["status"] != ComplaintStatus.PENDING or row["assigned_provider_id"] is not None:
                raise ConflictError("Complaint has already been accepted by another service provider")

            now = datetime.now(UTC)
            row["status"] = ComplaintStatus.ACCEPTED
            row["assigned_provider_id"] = ctx.user_id
            row["accepted_at"] = now
            row["updated_at"] = now
            self.history.append(
                {
                    "id": uuid4(),
                    "complaint_id": complaint_id,
                    "old_status": ComplaintStatus.PENDING,
                    "new_status": ComplaintStatus.ACCEPTED,
                    "actor_id": ctx.user_id,
                    "actor_role": ctx.role,
                    "remarks": f"Accepted by {ctx.full_name}",
                    "created_at": now,
                }
            )
            nid = uuid4()
            self.notifications[nid] = {
                "id": nid,
                "recipient_id": row["resident_id"],
                "apartment_id": row["apartment_id"],
                "complaint_id": complaint_id,
                "event_type": "complaint_accepted",
                "title": "Complaint Accepted",
                "message": f"{ctx.full_name} accepted your request ({row['complaint_code']}).",
                "is_read": False,
                "read_at": None,
                "created_at": now,
            }
            return self._to_detail(ctx, row)

    def start_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, remarks: str | None
    ) -> ComplaintDetailResponse:
        with self._lock:
            row = self.complaints.get(complaint_id)
            if not row:
                raise NotFoundError("Complaint not found")
            if row["assigned_provider_id"] != ctx.user_id:
                raise ForbiddenError("Only the assigned service provider can update this complaint")
            if row["status"] != ComplaintStatus.ACCEPTED:
                raise ConflictError("Invalid status transition from current complaint state")

            now = datetime.now(UTC)
            row["status"] = ComplaintStatus.IN_PROGRESS
            row["started_at"] = now
            row["updated_at"] = now
            self.history.append(
                {
                    "id": uuid4(),
                    "complaint_id": complaint_id,
                    "old_status": ComplaintStatus.ACCEPTED,
                    "new_status": ComplaintStatus.IN_PROGRESS,
                    "actor_id": ctx.user_id,
                    "actor_role": ctx.role,
                    "remarks": remarks.strip() if remarks else None,
                    "created_at": now,
                }
            )
            nid = uuid4()
            self.notifications[nid] = {
                "id": nid,
                "recipient_id": row["resident_id"],
                "apartment_id": row["apartment_id"],
                "complaint_id": complaint_id,
                "event_type": "complaint_in_progress",
                "title": "Work Started",
                "message": f"{ctx.full_name} started work on {row['complaint_code']}.",
                "is_read": False,
                "read_at": None,
                "created_at": now,
            }
            return self._to_detail(ctx, row)

    def complete_complaint(
        self, ctx: AuthProfileContext, complaint_id: UUID, completion_notes: str
    ) -> ComplaintDetailResponse:
        with self._lock:
            row = self.complaints.get(complaint_id)
            if not row:
                raise NotFoundError("Complaint not found")
            if row["assigned_provider_id"] != ctx.user_id:
                raise ForbiddenError("Only the assigned service provider can update this complaint")
            if row["status"] != ComplaintStatus.IN_PROGRESS:
                raise ConflictError("Invalid status transition from current complaint state")

            now = datetime.now(UTC)
            row["status"] = ComplaintStatus.COMPLETED
            row["completed_at"] = now
            row["completion_notes"] = completion_notes.strip()
            row["updated_at"] = now
            self.history.append(
                {
                    "id": uuid4(),
                    "complaint_id": complaint_id,
                    "old_status": ComplaintStatus.IN_PROGRESS,
                    "new_status": ComplaintStatus.COMPLETED,
                    "actor_id": ctx.user_id,
                    "actor_role": ctx.role,
                    "remarks": completion_notes.strip(),
                    "created_at": now,
                }
            )
            nid = uuid4()
            self.notifications[nid] = {
                "id": nid,
                "recipient_id": row["resident_id"],
                "apartment_id": row["apartment_id"],
                "complaint_id": complaint_id,
                "event_type": "complaint_completed",
                "title": "Complaint Completed",
                "message": f"{ctx.full_name} marked {row['complaint_code']} as completed.",
                "is_read": False,
                "read_at": None,
                "created_at": now,
            }
            return self._to_detail(ctx, row)

    def add_attachment(
        self,
        ctx: AuthProfileContext,
        complaint_id: UUID,
        attachment_type: AttachmentType,
        filename: str,
        mime_type: str,
        content: bytes,
    ) -> AttachmentItem:
        row = self.complaints.get(complaint_id)
        if not row:
            raise NotFoundError("Complaint not found")
        if row["apartment_id"] != ctx.apartment_id:
            raise ForbiddenError("Cross-apartment attachment upload denied")
        if attachment_type == AttachmentType.ISSUE_PHOTO:
            if ctx.role != AppRole.RESIDENT or row["resident_id"] != ctx.user_id:
                raise ForbiddenError("Only the submitting resident can upload issue photos")
        elif attachment_type == AttachmentType.COMPLETION_PHOTO:
            if (
                ctx.role != AppRole.SERVICE_PROVIDER
                or row["assigned_provider_id"] != ctx.user_id
                or row["status"] not in (ComplaintStatus.IN_PROGRESS, ComplaintStatus.COMPLETED)
            ):
                raise ForbiddenError("Only the assigned provider can upload completion photos")

        att = {
            "id": uuid4(),
            "complaint_id": complaint_id,
            "uploaded_by": ctx.user_id,
            "storage_path": f"{ctx.apartment_id}/{complaint_id}/{uuid4()}_{filename}",
            "attachment_type": attachment_type,
            "mime_type": mime_type,
            "byte_size": len(content),
            "created_at": datetime.now(UTC),
        }
        self.attachments.append(att)
        return AttachmentItem(
            id=att["id"],
            complaint_id=att["complaint_id"],
            uploaded_by=att["uploaded_by"],
            attachment_type=att["attachment_type"],
            mime_type=att["mime_type"],
            byte_size=att["byte_size"],
            signed_url=f"https://storage.local/signed/{att['storage_path']}",
            created_at=att["created_at"],
        )

    def list_notifications(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[NotificationItem], int]:
        rows = [n for n in self.notifications.values() if n["recipient_id"] == ctx.user_id]
        rows.sort(key=lambda n: n["created_at"], reverse=True)
        total = len(rows)
        start = (page - 1) * page_size
        return [NotificationItem(**r) for r in rows[start : start + page_size]], total

    def mark_notification_read(self, ctx: AuthProfileContext, notification_id: UUID) -> NotificationItem:
        n = self.notifications.get(notification_id)
        if not n:
            raise NotFoundError("Notification not found")
        if n["recipient_id"] != ctx.user_id:
            raise ForbiddenError("Cannot modify another user's notification")
        n["is_read"] = True
        n["read_at"] = datetime.now(UTC)
        return NotificationItem(**n)

    def list_announcements(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[AnnouncementItem], int]:
        rows = [a for a in self.announcements.values() if a["apartment_id"] == ctx.apartment_id]
        rows.sort(key=lambda a: (a["is_pinned"], a["published_at"]), reverse=True)
        total = len(rows)
        start = (page - 1) * page_size
        items = [
            AnnouncementItem(
                id=a["id"],
                apartment_id=a["apartment_id"],
                author_id=a["author_id"],
                author_name=self.profiles[a["author_id"]]["full_name"],
                title=a["title"],
                content=a["content"],
                is_pinned=a["is_pinned"],
                published_at=a["published_at"],
                expires_at=a["expires_at"],
            )
            for a in rows[start : start + page_size]
        ]
        return items, total

    def get_admin_dashboard(self, ctx: AuthProfileContext) -> AdminDashboardMetrics:
        rows = [c for c in self.complaints.values() if c["apartment_id"] == ctx.apartment_id]
        counts = {s: 0 for s in ComplaintStatus}
        cat_counts: dict[UUID, int] = {}
        durations: list[float] = []
        for c in rows:
            counts[c["status"]] += 1
            cat_counts[c["category_id"]] = cat_counts.get(c["category_id"], 0) + 1
            if c["completed_at"]:
                durations.append((c["completed_at"] - c["created_at"]).total_seconds() / 3600.0)

        res_list = [r for r in self.residents.values() if r["apartment_id"] == ctx.apartment_id]
        prov_list = [p for p in self.providers.values() if p["apartment_id"] == ctx.apartment_id]

        return AdminDashboardMetrics(
            total_complaints=len(rows),
            pending_count=counts[ComplaintStatus.PENDING],
            accepted_count=counts[ComplaintStatus.ACCEPTED],
            in_progress_count=counts[ComplaintStatus.IN_PROGRESS],
            completed_count=counts[ComplaintStatus.COMPLETED],
            escalated_count=sum(
                1 for c in rows if c["status"] == ComplaintStatus.PENDING and c.get("escalated_at")
            ),
            avg_resolution_hours=round(sum(durations) / len(durations), 2) if durations else None,
            verified_residents_count=sum(
                1 for r in res_list if r["verification_status"] == VerificationStatus.VERIFIED
            ),
            approved_providers_count=sum(
                1 for p in prov_list if p["approval_status"] == ProviderApprovalStatus.APPROVED
            ),
            pending_approvals_count=(
                sum(1 for r in res_list if r["verification_status"] == VerificationStatus.PENDING)
                + sum(1 for p in prov_list if p["approval_status"] == ProviderApprovalStatus.PENDING)
            ),
            by_status=[StatusCount(status=s, count=counts[s]) for s in ComplaintStatus],
            by_category=[
                CategoryCount(
                    category_id=cid,
                    category_name=self.categories[cid]["name"],
                    count=cnt,
                )
                for cid, cnt in cat_counts.items()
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
        rows = [c for c in self.complaints.values() if c["apartment_id"] == ctx.apartment_id]
        if status_filter:
            rows = [c for c in rows if c["status"] == status_filter]
        if category_id:
            rows = [c for c in rows if c["category_id"] == category_id]
        if provider_id:
            rows = [c for c in rows if c["assigned_provider_id"] == provider_id]
        if search:
            q = search.lower().strip()
            rows = [
                c
                for c in rows
                if q in c["title"].lower() or q in c["complaint_code"].lower() or q in c["location_label"].lower()
            ]
        rows.sort(key=lambda c: c["created_at"], reverse=True)
        total = len(rows)
        start = (page - 1) * page_size
        return [self._to_summary(r, True) for r in rows[start : start + page_size]], total

    def list_admin_residents(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[ResidentAdminItem], int]:
        rows = [r for r in self.residents.values() if r["apartment_id"] == ctx.apartment_id]
        total = len(rows)
        start = (page - 1) * page_size
        items: list[ResidentAdminItem] = []
        for r in rows[start : start + page_size]:
            p = self.profiles[r["user_id"]]
            u = self.units[r["unit_id"]]
            b = self.blocks[u["block_id"]]
            items.append(
                ResidentAdminItem(
                    user_id=r["user_id"],
                    email=p["email"],
                    full_name=p["full_name"],
                    phone=p["phone"],
                    unit_id=r["unit_id"],
                    unit_number=u["unit_number"],
                    block_name=b["name"],
                    verification_status=r["verification_status"],
                    is_active=p["is_active"],
                    created_at=r["created_at"],
                )
            )
        return items, total

    def verify_resident(
        self, ctx: AuthProfileContext, resident_user_id: UUID, status_val: VerificationStatus
    ) -> ResidentAdminItem:
        r = self.residents.get(resident_user_id)
        if not r or r["apartment_id"] != ctx.apartment_id:
            raise NotFoundError("Resident not found in your apartment")
        r["verification_status"] = status_val
        p = self.profiles[resident_user_id]
        u = self.units[r["unit_id"]]
        b = self.blocks[u["block_id"]]
        return ResidentAdminItem(
            user_id=r["user_id"],
            email=p["email"],
            full_name=p["full_name"],
            phone=p["phone"],
            unit_id=r["unit_id"],
            unit_number=u["unit_number"],
            block_name=b["name"],
            verification_status=r["verification_status"],
            is_active=p["is_active"],
            created_at=r["created_at"],
        )

    def create_admin_resident(
        self, ctx: AuthProfileContext, payload: AdminCreateResidentRequest
    ) -> ResidentAdminItem:
        u = self.units.get(payload.unit_id)
        if not u or u["apartment_id"] != ctx.apartment_id:
            raise NotFoundError("Selected unit not found in your apartment")
        email = payload.email.strip().lower()
        if any(p["email"].lower() == email for p in self.profiles.values()):
            raise ConflictError("An account with this email address already exists")

        uid = uuid4()
        now = datetime.now(UTC)
        self.profiles[uid] = {
            "id": uid,
            "email": email,
            "full_name": payload.full_name.strip(),
            "phone": payload.phone.strip(),
            "role": AppRole.RESIDENT,
            "apartment_id": ctx.apartment_id,
            "is_active": True,
        }
        self.residents[uid] = {
            "user_id": uid,
            "apartment_id": ctx.apartment_id,
            "unit_id": payload.unit_id,
            "verification_status": payload.verification_status,
            "created_at": now,
        }
        b = self.blocks[u["block_id"]]
        return ResidentAdminItem(
            user_id=uid,
            email=email,
            full_name=payload.full_name.strip(),
            phone=payload.phone.strip(),
            unit_id=payload.unit_id,
            unit_number=u["unit_number"],
            block_name=b["name"],
            verification_status=payload.verification_status,
            is_active=True,
            created_at=now,
        )

    def list_admin_providers(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[ProviderAdminItem], int]:
        rows = [p for p in self.providers.values() if p["apartment_id"] == ctx.apartment_id]
        total = len(rows)
        start = (page - 1) * page_size
        items: list[ProviderAdminItem] = []
        for sp in rows[start : start + page_size]:
            prof = self.profiles[sp["user_id"]]
            cats = [
                {"id": str(cid), "name": self.categories[cid]["name"]}
                for pid, cid in self.provider_categories
                if pid == sp["user_id"] and cid in self.categories
            ]
            prov_ratings = [f["rating"] for f in self.feedback.values() if f["provider_id"] == sp["user_id"]]
            items.append(
                ProviderAdminItem(
                    user_id=sp["user_id"],
                    email=prof["email"],
                    full_name=prof["full_name"],
                    phone=prof["phone"],
                    approval_status=sp["approval_status"],
                    is_available=sp["is_available"],
                    is_active=prof["is_active"],
                    categories=cats,
                    average_rating=round(sum(prov_ratings) / len(prov_ratings), 2) if prov_ratings else None,
                    rating_count=len(prov_ratings),
                    created_at=sp["created_at"],
                )
            )
        return items, total

    def update_provider_approval(
        self,
        ctx: AuthProfileContext,
        provider_user_id: UUID,
        approval_status: ProviderApprovalStatus,
        category_ids: list[UUID] | None,
    ) -> ProviderAdminItem:
        sp = self.providers.get(provider_user_id)
        if not sp or sp["apartment_id"] != ctx.apartment_id:
            raise NotFoundError("Service provider not found in your apartment")
        sp["approval_status"] = approval_status
        if category_ids is not None:
            self.provider_categories = {pair for pair in self.provider_categories if pair[0] != provider_user_id}
            for cid in category_ids:
                self.provider_categories.add((provider_user_id, cid))
        items, _ = self.list_admin_providers(ctx, 1, 100)
        return next(i for i in items if i.user_id == provider_user_id)

    def list_admin_blocks(self, ctx: AuthProfileContext) -> list[BlockItem]:
        return [BlockItem(**b) for b in self.blocks.values() if b["apartment_id"] == ctx.apartment_id]

    def create_admin_block(self, ctx: AuthProfileContext, name: str) -> BlockItem:
        if any(
            b["apartment_id"] == ctx.apartment_id and b["name"].lower() == name.strip().lower()
            for b in self.blocks.values()
        ):
            raise ConflictError("Block with that name already exists")
        bid = uuid4()
        row = {"id": bid, "apartment_id": ctx.apartment_id, "name": name.strip()}
        self.blocks[bid] = row
        return BlockItem(**row)

    def list_admin_units(self, ctx: AuthProfileContext) -> list[UnitAdminItem]:
        return [
            UnitAdminItem(
                id=u["id"],
                apartment_id=u["apartment_id"],
                block_id=u["block_id"],
                block_name=self.blocks[u["block_id"]]["name"],
                unit_number=u["unit_number"],
                floor=u["floor"],
            )
            for u in self.units.values()
            if u["apartment_id"] == ctx.apartment_id
        ]

    def create_admin_unit(
        self, ctx: AuthProfileContext, block_id: UUID, unit_number: str, floor: str
    ) -> UnitAdminItem:
        blk = self.blocks.get(block_id)
        if not blk or blk["apartment_id"] != ctx.apartment_id:
            raise NotFoundError("Block not found in your apartment")
        uid = uuid4()
        row = {
            "id": uid,
            "apartment_id": ctx.apartment_id,
            "block_id": block_id,
            "unit_number": unit_number.strip(),
            "floor": floor.strip(),
        }
        self.units[uid] = row
        return UnitAdminItem(
            id=uid,
            apartment_id=ctx.apartment_id,
            block_id=block_id,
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
        cid = uuid4()
        row = {
            "id": cid,
            "slug": slug.strip(),
            "name": name.strip(),
            "description": description.strip(),
            "icon_name": icon_name.strip(),
            "is_active": True,
            "sort_order": len(self.categories) + 1,
        }
        self.categories[cid] = row
        if actor is not None:
            self._record_audit_log(actor=actor, action="create_category", target_type="category", target_id=str(cid))
        return CategorySummary(**row)

    def update_admin_category(
        self,
        category_id: UUID,
        name: str | None,
        description: str | None,
        icon_name: str | None,
        is_active: bool | None,
        actor: AuthProfileContext | None = None,
    ) -> CategorySummary:
        cat = self.categories.get(category_id)
        if not cat:
            raise NotFoundError("Category not found")
        if name is not None:
            cat["name"] = name.strip()
        if description is not None:
            cat["description"] = description.strip()
        if icon_name is not None:
            cat["icon_name"] = icon_name.strip()
        if is_active is not None:
            cat["is_active"] = is_active
        if actor is not None:
            self._record_audit_log(actor=actor, action="update_category", target_type="category", target_id=str(category_id))
        return CategorySummary(**cat)

    def create_admin_announcement(
        self,
        ctx: AuthProfileContext,
        title: str,
        content: str,
        is_pinned: bool,
        expires_at: datetime | None,
    ) -> AnnouncementItem:
        aid = uuid4()
        now = datetime.now(UTC)
        row = {
            "id": aid,
            "apartment_id": ctx.apartment_id,
            "author_id": ctx.user_id,
            "title": title.strip(),
            "content": content.strip(),
            "is_pinned": is_pinned,
            "published_at": now,
            "expires_at": expires_at,
        }
        self.announcements[aid] = row
        return AnnouncementItem(**row, author_name=ctx.full_name)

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
        self.audit_logs.insert(
            0,
            {
                "id": uuid4(),
                "actor_id": actor.user_id,
                "actor_email": actor.email,
                "actor_role": actor.role.value,
                "apartment_id": apartment_id,
                "action": action,
                "target_type": target_type,
                "target_id": target_id,
                "details": details or {},
                "created_at": datetime.now(UTC),
            },
        )

    def list_public_apartments(self) -> list[ApartmentSummary]:
        return [
            ApartmentSummary(**a)
            for a in self.apartments.values()
            if a.get("is_active", True)
        ]

    def register_apartment_manager(self, payload: ManagerSignupRequest) -> ManagerSignupResponse:
        email = payload.email.strip().lower()
        code = payload.apartment_code.strip().upper()
        if any(p["email"].lower() == email for p in self.profiles.values()):
            raise ConflictError("An account with this email address already exists")
        if any(a["code"].upper() == code for a in self.apartments.values()):
            raise ConflictError("An apartment with this code already exists")

        now = datetime.now(UTC)
        apt_id = uuid4()
        self.apartments[apt_id] = {
            "id": apt_id,
            "name": payload.apartment_name.strip(),
            "code": code,
            "address": payload.address.strip(),
            "city": payload.city.strip(),
            "is_active": False,
            "created_at": now,
        }
        uid = uuid4()
        self.profiles[uid] = {
            "id": uid,
            "email": email,
            "full_name": payload.full_name.strip(),
            "phone": payload.phone.strip(),
            "role": AppRole.APARTMENT_MANAGER,
            "apartment_id": apt_id,
            "is_active": True,
            "created_at": now,
        }
        self.apartment_managers[uid] = {
            "user_id": uid,
            "apartment_id": apt_id,
            "approval_status": ManagerApprovalStatus.PENDING,
            "approved_by": None,
            "approved_at": None,
            "created_at": now,
        }
        return ManagerSignupResponse(
            user_id=uid,
            email=email,
            full_name=payload.full_name.strip(),
            apartment_id=apt_id,
            apartment_code=code,
            approval_status=ManagerApprovalStatus.PENDING,
            message="Registration submitted. Awaiting Super Admin approval.",
        )

    def register_service_provider(self, payload: ProviderSignupRequest) -> ProviderSignupResponse:
        if payload.apartment_id not in self.apartments:
            raise ValidationAppError("Selected apartment complex is invalid or inactive")
        for cid in payload.category_ids:
            if cid not in self.categories or not self.categories[cid]["is_active"]:
                raise ValidationAppError("One or more selected categories are invalid or inactive")
        email = payload.email.strip().lower()
        if any(p["email"].lower() == email for p in self.profiles.values()):
            raise ConflictError("An account with this email address already exists")

        uid = uuid4()
        now = datetime.now(UTC)
        self.profiles[uid] = {
            "id": uid,
            "email": email,
            "full_name": payload.full_name.strip(),
            "phone": payload.phone.strip(),
            "role": AppRole.SERVICE_PROVIDER,
            "apartment_id": payload.apartment_id,
            "is_active": True,
        }
        self.providers[uid] = {
            "user_id": uid,
            "apartment_id": payload.apartment_id,
            "approval_status": ProviderApprovalStatus.PENDING,
            "is_available": True,
            "created_at": now,
        }
        for cid in payload.category_ids:
            self.provider_categories.add((uid, cid))

        return ProviderSignupResponse(
            user_id=uid,
            email=email,
            full_name=payload.full_name.strip(),
            approval_status=ProviderApprovalStatus.PENDING,
            message="Registration submitted. An administrator must approve your account before you can sign in.",
        )

    def get_monthly_complaint_export(
        self, ctx: AuthProfileContext, year: int, month: int
    ) -> tuple[ApartmentSummary, list[ComplaintDetailResponse]]:
        apt = ApartmentSummary(**self.apartments[ctx.apartment_id])
        rows = [
            c
            for c in self.complaints.values()
            if c["apartment_id"] == ctx.apartment_id
            and c["created_at"].year == year
            and c["created_at"].month == month
        ]
        rows.sort(key=lambda c: c["created_at"])
        details = [
            ComplaintDetailResponse(
                **self._to_summary(r, True).model_dump(),
                completion_notes=r["completion_notes"],
                assigned_provider=None,
                resident=None,
                history=[],
                attachments=[],
                feedback=self._to_feedback_item(self.feedback[r["id"]]) if r["id"] in self.feedback else None,
            )
            for r in rows
        ]
        return apt, details

    def submit_feedback(
        self, ctx: AuthProfileContext, complaint_id: UUID, rating: int, comment: str
    ) -> ComplaintFeedbackItem:
        row = self.complaints.get(complaint_id)
        if not row:
            raise NotFoundError("Complaint not found")
        if row["apartment_id"] != ctx.apartment_id or row["resident_id"] != ctx.user_id:
            raise ForbiddenError("Only the submitting resident can rate this complaint")
        if row["status"] != ComplaintStatus.COMPLETED or not row["assigned_provider_id"]:
            raise ConflictError("Feedback can only be submitted after the complaint is completed")
        if complaint_id in self.feedback:
            raise ConflictError("Feedback has already been submitted for this complaint")

        now = datetime.now(UTC)
        fb = {
            "id": uuid4(),
            "complaint_id": complaint_id,
            "apartment_id": ctx.apartment_id,
            "resident_id": ctx.user_id,
            "provider_id": row["assigned_provider_id"],
            "rating": rating,
            "comment": comment.strip(),
            "created_at": now,
        }
        self.feedback[complaint_id] = fb
        nid = uuid4()
        self.notifications[nid] = {
            "id": nid,
            "recipient_id": row["assigned_provider_id"],
            "apartment_id": ctx.apartment_id,
            "complaint_id": complaint_id,
            "event_type": "feedback_received",
            "title": "New Resident Rating",
            "message": f"{ctx.full_name} rated your work on {row['complaint_code']} ({rating}/5).",
            "is_read": False,
            "read_at": None,
            "created_at": now,
        }
        return self._to_feedback_item(fb)

    def list_provider_feedback(
        self, ctx: AuthProfileContext, page: int, page_size: int
    ) -> tuple[list[ComplaintFeedbackItem], int]:
        rows = [f for f in self.feedback.values() if f["provider_id"] == ctx.user_id]
        rows.sort(key=lambda f: f["created_at"], reverse=True)
        total = len(rows)
        start = (page - 1) * page_size
        return [self._to_feedback_item(r) for r in rows[start : start + page_size]], total

    def register_push_token(
        self, ctx: AuthProfileContext, payload: PushTokenRegisterRequest
    ) -> PushTokenItem:
        now = datetime.now(UTC)
        key = (ctx.user_id, payload.token.strip())
        existing = self.push_tokens.get(key)
        if existing:
            existing["platform"] = payload.platform.strip() or "android"
            existing["device_label"] = payload.device_label.strip()
            existing["is_active"] = True
            existing["updated_at"] = now
            row = existing
        else:
            row = {
                "id": uuid4(),
                "user_id": ctx.user_id,
                "platform": payload.platform.strip() or "android",
                "device_label": payload.device_label.strip(),
                "is_active": True,
                "created_at": now,
                "updated_at": now,
            }
            self.push_tokens[key] = row
        return PushTokenItem(**row)

    def _to_activity_entry(self, h: dict[str, Any]) -> ActivityTimelineEntry:
        c = self.complaints[h["complaint_id"]]
        return ActivityTimelineEntry(
            id=h["id"],
            complaint_id=h["complaint_id"],
            complaint_code=c["complaint_code"],
            complaint_title=c["title"],
            old_status=h["old_status"],
            new_status=h["new_status"],
            actor_id=h["actor_id"],
            actor_name=self.profiles[h["actor_id"]]["full_name"],
            actor_role=h["actor_role"],
            remarks=h["remarks"],
            created_at=h["created_at"],
        )

    def get_resident_preview(
        self, ctx: AuthProfileContext, resident_user_id: UUID
    ) -> ResidentPreviewResponse:
        items, _ = self.list_admin_residents(ctx, 1, 100)
        resident = next((r for r in items if r.user_id == resident_user_id), None)
        if not resident:
            raise NotFoundError("Resident not found in your apartment")
        sub_rows = [
            c
            for c in self.complaints.values()
            if c["apartment_id"] == ctx.apartment_id and c["resident_id"] == resident_user_id
        ]
        sub_rows.sort(key=lambda c: c["created_at"], reverse=True)
        submitted = [self._to_summary(r, True, current_user_id=ctx.user_id) for r in sub_rows]
        mt_cids = {cid for cid, uid in self.me_too if uid == resident_user_id}
        mt_rows = [
            c
            for c in self.complaints.values()
            if c["id"] in mt_cids and c["apartment_id"] == ctx.apartment_id
        ]
        me_too_complaints = [self._to_summary(r, True, current_user_id=ctx.user_id) for r in mt_rows]
        feedback_given = [
            self._to_feedback_item(f)
            for f in self.feedback.values()
            if f["resident_id"] == resident_user_id
        ]
        sub_ids = {r["id"] for r in sub_rows}
        recent_activity = [
            self._to_activity_entry(h)
            for h in sorted(self.history, key=lambda x: x["created_at"], reverse=True)
            if h["complaint_id"] in sub_ids
        ][:50]
        return ResidentPreviewResponse(
            resident=resident,
            stats=ResidentActivityStats(
                total_submitted=len(submitted),
                pending_count=sum(1 for c in submitted if c.status == ComplaintStatus.PENDING),
                active_count=sum(
                    1 for c in submitted if c.status in (ComplaintStatus.ACCEPTED, ComplaintStatus.IN_PROGRESS)
                ),
                completed_count=sum(1 for c in submitted if c.status == ComplaintStatus.COMPLETED),
                confirmed_count=sum(1 for c in submitted if c.resident_confirmed_at is not None),
                reopened_count=sum(c.reopen_count for c in submitted),
                me_too_count=len(me_too_complaints),
                feedback_count=len(feedback_given),
            ),
            complaints_submitted=submitted,
            me_too_complaints=me_too_complaints,
            feedback_given=feedback_given,
            recent_activity=recent_activity,
        )

    def get_provider_preview(
        self, ctx: AuthProfileContext, provider_user_id: UUID
    ) -> ProviderPreviewResponse:
        items, _ = self.list_admin_providers(ctx, 1, 100)
        provider = next((p for p in items if p.user_id == provider_user_id), None)
        if not provider:
            raise NotFoundError("Service provider not found in your apartment")
        job_rows = [
            c
            for c in self.complaints.values()
            if c["apartment_id"] == ctx.apartment_id and c["assigned_provider_id"] == provider_user_id
        ]
        job_rows.sort(key=lambda c: c["updated_at"], reverse=True)
        assigned_jobs = [self._to_summary(r, True, current_user_id=ctx.user_id) for r in job_rows]
        feedback_received = [
            self._to_feedback_item(f)
            for f in self.feedback.values()
            if f["provider_id"] == provider_user_id
        ]
        recent_activity = [
            self._to_activity_entry(h)
            for h in sorted(self.history, key=lambda x: x["created_at"], reverse=True)
            if h["actor_id"] == provider_user_id
        ][:50]
        durations = [
            max(0.0, (j["completed_at"] - j["accepted_at"]).total_seconds() / 3600.0)
            for j in job_rows
            if j.get("completed_at") and j.get("accepted_at")
        ]
        return ProviderPreviewResponse(
            provider=provider,
            stats=ProviderActivityStats(
                total_assigned=len(assigned_jobs),
                active_count=sum(
                    1
                    for c in assigned_jobs
                    if c.status in (ComplaintStatus.ACCEPTED, ComplaintStatus.IN_PROGRESS)
                ),
                completed_count=sum(1 for c in assigned_jobs if c.status == ComplaintStatus.COMPLETED),
                confirmed_count=sum(1 for c in assigned_jobs if c.resident_confirmed_at is not None),
                reopened_count=sum(c.reopen_count for c in assigned_jobs),
                avg_resolution_hours=round(sum(durations) / len(durations), 2) if durations else None,
                average_rating=provider.average_rating,
                rating_count=provider.rating_count,
            ),
            assigned_jobs=assigned_jobs,
            feedback_received=feedback_received,
            recent_activity=recent_activity,
        )

    def _to_schedule_item(self, s: dict[str, Any]) -> PreventiveScheduleItem:
        return PreventiveScheduleItem(
            id=s["id"],
            apartment_id=s["apartment_id"],
            category_id=s["category_id"],
            category_name=self.categories[s["category_id"]]["name"],
            title=s["title"],
            description=s["description"],
            location_label=s["location_label"],
            priority=s["priority"],
            frequency=s["frequency"],
            interval_days=s["interval_days"],
            next_run_at=s["next_run_at"],
            last_run_at=s["last_run_at"],
            is_active=s["is_active"],
            created_by=s["created_by"],
            created_at=s["created_at"],
        )

    def list_maintenance_schedules(
        self, ctx: AuthProfileContext, include_inactive: bool = False
    ) -> list[PreventiveScheduleItem]:
        rows = [
            s
            for s in self.schedules.values()
            if s["apartment_id"] == ctx.apartment_id and (include_inactive or s["is_active"])
        ]
        rows.sort(key=lambda s: s["next_run_at"])
        return [self._to_schedule_item(s) for s in rows]

    def create_maintenance_schedule(
        self, ctx: AuthProfileContext, payload: PreventiveScheduleCreateRequest
    ) -> PreventiveScheduleItem:
        cat = self.categories.get(payload.category_id)
        if not cat or not cat["is_active"]:
            raise ValidationAppError("Selected maintenance category is invalid or inactive")
        days_map = {
            RecurrenceFrequency.WEEKLY: 7,
            RecurrenceFrequency.MONTHLY: 30,
            RecurrenceFrequency.QUARTERLY: 90,
            RecurrenceFrequency.YEARLY: 365,
            RecurrenceFrequency.CUSTOM: payload.interval_days,
        }
        sid = uuid4()
        row = {
            "id": sid,
            "apartment_id": ctx.apartment_id,
            "category_id": payload.category_id,
            "title": payload.title.strip(),
            "description": payload.description.strip(),
            "location_label": payload.location_label.strip(),
            "priority": payload.priority,
            "frequency": payload.frequency,
            "interval_days": days_map[payload.frequency],
            "next_run_at": payload.next_run_at.astimezone(UTC),
            "last_run_at": None,
            "is_active": payload.is_active,
            "created_by": ctx.user_id,
            "created_at": datetime.now(UTC),
        }
        self.schedules[sid] = row
        return self._to_schedule_item(row)

    def update_maintenance_schedule(
        self, ctx: AuthProfileContext, schedule_id: UUID, payload: PreventiveScheduleUpdateRequest
    ) -> PreventiveScheduleItem:
        s = self.schedules.get(schedule_id)
        if not s or s["apartment_id"] != ctx.apartment_id:
            raise NotFoundError("Preventive maintenance schedule not found")
        if payload.title is not None:
            s["title"] = payload.title.strip()
        if payload.description is not None:
            s["description"] = payload.description.strip()
        if payload.location_label is not None:
            s["location_label"] = payload.location_label.strip()
        if payload.priority is not None:
            s["priority"] = payload.priority
        if payload.frequency is not None:
            s["frequency"] = payload.frequency
        if payload.interval_days is not None:
            s["interval_days"] = payload.interval_days
        if payload.next_run_at is not None:
            s["next_run_at"] = payload.next_run_at.astimezone(UTC)
        if payload.is_active is not None:
            s["is_active"] = payload.is_active
        return self._to_schedule_item(s)

    def delete_maintenance_schedule(self, ctx: AuthProfileContext, schedule_id: UUID) -> None:
        s = self.schedules.get(schedule_id)
        if not s or s["apartment_id"] != ctx.apartment_id:
            raise NotFoundError("Preventive maintenance schedule not found")
        del self.schedules[schedule_id]

    def run_automation_cycle(self, apartment_id: UUID | None = None) -> MaintenanceRunResult:
        now = datetime.now(UTC)
        created = 0
        advanced = 0
        escalated = 0

        for s in list(self.schedules.values()):
            if apartment_id and s["apartment_id"] != apartment_id:
                continue
            apt_row = self.apartments.get(s["apartment_id"])
            if not apt_row or not apt_row.get("is_active", True):
                continue
            if not s["is_active"] or s["next_run_at"] > now:
                continue
            step = timedelta(days=max(1, s["interval_days"]))
            nxt = s["next_run_at"] + step
            while nxt <= now:
                nxt += step
            s["last_run_at"] = now
            s["next_run_at"] = nxt
            advanced += 1

            self._seq += 1
            cid = uuid4()
            row = {
                "id": cid,
                "complaint_code": f"PM-{now.year}-{self._seq:04d}",
                "apartment_id": s["apartment_id"],
                "unit_id": None,
                "resident_id": s["created_by"],
                "category_id": s["category_id"],
                "title": f"[Scheduled] {s['title']}",
                "description": s["description"],
                "location_label": s["location_label"],
                "priority": s["priority"],
                "status": ComplaintStatus.PENDING,
                "assigned_provider_id": None,
                "completion_notes": None,
                "is_preventive": True,
                "schedule_id": s["id"],
                "created_at": now,
                "accepted_at": None,
                "started_at": None,
                "completed_at": None,
                "updated_at": now,
            }
            self.complaints[cid] = row
            created += 1
            self.history.append(
                {
                    "id": uuid4(),
                    "complaint_id": cid,
                    "old_status": None,
                    "new_status": ComplaintStatus.PENDING,
                    "actor_id": s["created_by"],
                    "actor_role": AppRole.APARTMENT_MANAGER,
                    "remarks": f"Automatic preventive maintenance task ({s['frequency'].value})",
                    "created_at": now,
                }
            )
            self._notify_providers_for_new_complaint(row, now)

        thresholds = {
            ComplaintPriority.URGENT: 30,
            ComplaintPriority.HIGH: 120,
            ComplaintPriority.MEDIUM: 1440,
        }
        for c in self.complaints.values():
            if apartment_id and c["apartment_id"] != apartment_id:
                continue
            apt_row = self.apartments.get(c["apartment_id"])
            if not apt_row or not apt_row.get("is_active", True):
                continue
            if c["status"] != ComplaintStatus.PENDING or c["assigned_provider_id"] is not None:
                continue
            if c.get("escalated_at") or c["priority"] not in thresholds:
                continue
            limit_mins = thresholds[c["priority"]]
            if (now - c["created_at"]) < timedelta(minutes=limit_mins):
                continue
            c["escalated_at"] = now
            c["updated_at"] = now
            escalated += 1
            for pid, p in self.profiles.items():
                if p["apartment_id"] == c["apartment_id"] and p["role"] == AppRole.APARTMENT_MANAGER and p["is_active"]:
                    nid = uuid4()
                    wait_label = f"{limit_mins // 60}h" if limit_mins >= 60 else f"{limit_mins}m"
                    prio_label = c["priority"].value.upper()
                    self.notifications[nid] = {
                        "id": nid,
                        "recipient_id": pid,
                        "apartment_id": c["apartment_id"],
                        "complaint_id": c["id"],
                        "event_type": "complaint_escalated",
                        "title": f"Escalation Alert: {prio_label} Pending",
                        "message": (
                            f"{c['complaint_code']} ({c['title']}) has not been accepted "
                            f"within {wait_label}."
                        ),
                        "is_read": False,
                        "read_at": None,
                        "created_at": now,
                    }

        return MaintenanceRunResult(
            created_complaints=created,
            schedules_advanced=advanced,
            escalated_complaints=escalated,
        )


    # Super Admin in-memory methods
    def _build_mgr_item(self, mgr: dict[str, Any]) -> ManagerAdminItem:
        prof = self.profiles[mgr["user_id"]]
        apt = self.apartments[mgr["apartment_id"]]
        return ManagerAdminItem(
            user_id=mgr["user_id"],
            email=prof["email"],
            full_name=prof["full_name"],
            phone=prof["phone"],
            apartment_id=mgr["apartment_id"],
            apartment_name=apt["name"],
            apartment_code=apt["code"],
            apartment_city=apt["city"],
            apartment_is_active=apt.get("is_active", True),
            approval_status=ManagerApprovalStatus(mgr["approval_status"]),
            is_active=prof["is_active"],
            approved_at=mgr.get("approved_at"),
            created_at=mgr["created_at"],
        )

    def get_super_admin_dashboard(self, ctx: AuthProfileContext) -> SuperAdminDashboardMetrics:
        _ = ctx
        apts = list(self.apartments.values())
        mgrs = list(self.apartment_managers.values())
        comps = list(self.complaints.values())
        rows: list[ApartmentMetricsRow] = []
        for a in apts:
            aid = a["id"]
            ac = [c for c in comps if c["apartment_id"] == aid]
            m = next((x for x in mgrs if x["apartment_id"] == aid), None)
            mp = self.profiles.get(m["user_id"], {}) if m else {}
            rows.append(
                ApartmentMetricsRow(
                    apartment_id=aid,
                    apartment_name=a["name"],
                    apartment_code=a["code"],
                    city=a["city"],
                    is_active=a.get("is_active", True),
                    manager_user_id=m["user_id"] if m else None,
                    manager_name=mp.get("full_name"),
                    manager_email=mp.get("email"),
                    manager_approval_status=ManagerApprovalStatus(m["approval_status"]) if m else None,
                    total_complaints=len(ac),
                    pending_count=sum(1 for c in ac if c["status"] == ComplaintStatus.PENDING),
                    accepted_count=sum(1 for c in ac if c["status"] == ComplaintStatus.ACCEPTED),
                    in_progress_count=sum(1 for c in ac if c["status"] == ComplaintStatus.IN_PROGRESS),
                    completed_count=sum(1 for c in ac if c["status"] == ComplaintStatus.COMPLETED),
                    overdue_count=sum(1 for c in ac if c.get("escalated_at") and c["status"] != ComplaintStatus.COMPLETED),
                    residents_count=sum(1 for r in self.residents.values() if r["apartment_id"] == aid),
                    providers_count=sum(1 for p in self.providers.values() if p["apartment_id"] == aid),
                )
            )
        return SuperAdminDashboardMetrics(
            total_apartments=len(apts),
            active_apartments=sum(1 for a in apts if a.get("is_active", True)),
            total_managers=len(mgrs),
            pending_managers_count=sum(1 for m in mgrs if m["approval_status"] == ManagerApprovalStatus.PENDING),
            total_residents=len(self.residents),
            total_providers=len(self.providers),
            total_complaints=len(comps),
            pending_complaints=sum(1 for c in comps if c["status"] == ComplaintStatus.PENDING),
            accepted_complaints=sum(1 for c in comps if c["status"] == ComplaintStatus.ACCEPTED),
            in_progress_complaints=sum(1 for c in comps if c["status"] == ComplaintStatus.IN_PROGRESS),
            completed_complaints=sum(1 for c in comps if c["status"] == ComplaintStatus.COMPLETED),
            overdue_complaints=sum(1 for c in comps if c.get("escalated_at") and c["status"] != ComplaintStatus.COMPLETED),
            apartments=rows,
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
        items = [self._build_mgr_item(m) for m in self.apartment_managers.values()]
        if approval_status is not None:
            items = [i for i in items if i.approval_status == approval_status]
        if search:
            q = search.lower()
            items = [i for i in items if q in i.full_name.lower() or q in i.email.lower()]
        return items[(page - 1) * page_size : page * page_size], len(items)

    def get_manager_preview(self, ctx: AuthProfileContext, manager_user_id: UUID) -> ManagerPreviewResponse:
        _ = ctx
        m = self.apartment_managers.get(manager_user_id)
        if not m:
            raise NotFoundError("Apartment Manager not found")
        item = self._build_mgr_item(m)
        aid = item.apartment_id
        return ManagerPreviewResponse(
            manager=item,
            total_complaints=sum(1 for c in self.complaints.values() if c["apartment_id"] == aid),
            residents_count=sum(1 for r in self.residents.values() if r["apartment_id"] == aid),
            providers_count=sum(1 for p in self.providers.values() if p["apartment_id"] == aid),
            timeline=[],
        )

    def update_manager_approval(
        self, ctx: AuthProfileContext, manager_user_id: UUID, approval_status: ManagerApprovalStatus
    ) -> ManagerAdminItem:
        m = self.apartment_managers.get(manager_user_id)
        if not m:
            raise NotFoundError("Apartment Manager not found")
        apt_id = m["apartment_id"]
        if approval_status == ManagerApprovalStatus.APPROVED:
            if any(
                x["apartment_id"] == apt_id
                and x["user_id"] != manager_user_id
                and x["approval_status"] == ManagerApprovalStatus.APPROVED
                for x in self.apartment_managers.values()
            ):
                raise ConflictError("Apartment already has an approved manager")
            self.apartments[apt_id]["is_active"] = True
            m["approved_by"] = ctx.user_id
            m["approved_at"] = datetime.now(UTC)
        m["approval_status"] = approval_status
        self._record_audit_log(
            actor=ctx,
            action=f"manager_{approval_status.value}",
            target_type="apartment_manager",
            target_id=str(manager_user_id),
            apartment_id=apt_id,
        )
        return self._build_mgr_item(m)

    def list_super_admin_apartments(self, ctx: AuthProfileContext) -> list[SuperAdminApartmentItem]:
        _ = ctx
        res: list[SuperAdminApartmentItem] = []
        for a in self.apartments.values():
            aid = a["id"]
            m = next((x for x in self.apartment_managers.values() if x["apartment_id"] == aid), None)
            mp = self.profiles.get(m["user_id"], {}) if m else {}
            res.append(
                SuperAdminApartmentItem(
                    id=aid,
                    name=a["name"],
                    code=a["code"],
                    address=a["address"],
                    city=a["city"],
                    is_active=a.get("is_active", True),
                    manager_user_id=m["user_id"] if m else None,
                    manager_name=mp.get("full_name"),
                    manager_email=mp.get("email"),
                    manager_approval_status=ManagerApprovalStatus(m["approval_status"]) if m else None,
                    residents_count=sum(1 for r in self.residents.values() if r["apartment_id"] == aid),
                    providers_count=sum(1 for p in self.providers.values() if p["apartment_id"] == aid),
                    complaints_count=sum(1 for c in self.complaints.values() if c["apartment_id"] == aid),
                    created_at=a.get("created_at", datetime.now(UTC)),
                )
            )
        return res

    def create_super_admin_apartment(
        self, ctx: AuthProfileContext, payload: SuperAdminApartmentCreateRequest
    ) -> SuperAdminApartmentItem:
        code = payload.code.strip().upper()
        if any(a["code"].upper() == code for a in self.apartments.values()):
            raise ConflictError("Apartment code already exists")
        aid = uuid4()
        now = datetime.now(UTC)
        self.apartments[aid] = {
            "id": aid,
            "name": payload.name.strip(),
            "code": code,
            "address": payload.address.strip(),
            "city": payload.city.strip(),
            "is_active": payload.is_active,
            "created_at": now,
        }
        self._record_audit_log(actor=ctx, action="create_apartment", target_type="apartment", target_id=str(aid), apartment_id=aid)
        return next(x for x in self.list_super_admin_apartments(ctx) if x.id == aid)

    def update_super_admin_apartment(
        self, ctx: AuthProfileContext, apartment_id: UUID, payload: SuperAdminApartmentUpdateRequest
    ) -> SuperAdminApartmentItem:
        a = self.apartments.get(apartment_id)
        if not a:
            raise NotFoundError("Apartment not found")
        if payload.name is not None:
            a["name"] = payload.name.strip()
        if payload.code is not None:
            a["code"] = payload.code.strip().upper()
        if payload.address is not None:
            a["address"] = payload.address.strip()
        if payload.city is not None:
            a["city"] = payload.city.strip()
        if payload.is_active is not None:
            a["is_active"] = payload.is_active
        self._record_audit_log(actor=ctx, action="update_apartment", target_type="apartment", target_id=str(apartment_id), apartment_id=apartment_id)
        return next(x for x in self.list_super_admin_apartments(ctx) if x.id == apartment_id)

    def assign_apartment_manager(
        self, ctx: AuthProfileContext, apartment_id: UUID, manager_user_id: UUID
    ) -> SuperAdminApartmentItem:
        if apartment_id not in self.apartments:
            raise NotFoundError("Apartment not found")
        prof = self.profiles.get(manager_user_id)
        if not prof or prof["role"] != AppRole.APARTMENT_MANAGER:
            raise ValidationAppError("Target user must be apartment_manager")
        for x in self.apartment_managers.values():
            if x["apartment_id"] == apartment_id and x["approval_status"] == ManagerApprovalStatus.APPROVED:
                x["approval_status"] = ManagerApprovalStatus.SUSPENDED
        prof["apartment_id"] = apartment_id
        self.apartment_managers[manager_user_id] = {
            "user_id": manager_user_id,
            "apartment_id": apartment_id,
            "approval_status": ManagerApprovalStatus.APPROVED,
            "approved_by": ctx.user_id,
            "approved_at": datetime.now(UTC),
            "created_at": datetime.now(UTC),
        }
        self._record_audit_log(actor=ctx, action="assign_apartment_manager", target_type="apartment", target_id=str(apartment_id), apartment_id=apartment_id)
        return next(x for x in self.list_super_admin_apartments(ctx) if x.id == apartment_id)

    def list_apartment_residents_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID, page: int, page_size: int
    ) -> tuple[list[ResidentAdminItem], int]:
        scoped = AuthProfileContext(
            user_id=ctx.user_id, email=ctx.email, full_name=ctx.full_name, phone=ctx.phone,
            role=AppRole.APARTMENT_MANAGER, apartment_id=apartment_id, is_active=True,
        )
        return self.list_admin_residents(scoped, page, page_size)

    def list_apartment_providers_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID, page: int, page_size: int
    ) -> tuple[list[ProviderAdminItem], int]:
        scoped = AuthProfileContext(
            user_id=ctx.user_id, email=ctx.email, full_name=ctx.full_name, phone=ctx.phone,
            role=AppRole.APARTMENT_MANAGER, apartment_id=apartment_id, is_active=True,
        )
        return self.list_admin_providers(scoped, page, page_size)

    def list_apartment_complaints_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID, page: int, page_size: int
    ) -> tuple[list[ComplaintSummary], int]:
        scoped = AuthProfileContext(
            user_id=ctx.user_id, email=ctx.email, full_name=ctx.full_name, phone=ctx.phone,
            role=AppRole.APARTMENT_MANAGER, apartment_id=apartment_id, is_active=True,
        )
        return self.list_admin_complaints(scoped, None, None, None, None, page, page_size)

    def list_all_providers_readonly(
        self, ctx: AuthProfileContext, apartment_id: UUID | None, page: int, page_size: int
    ) -> tuple[list[ProviderAdminItem], int]:
        if apartment_id is not None:
            return self.list_apartment_providers_readonly(ctx, apartment_id, page, page_size)
        all_items: list[ProviderAdminItem] = []
        for aid in self.apartments:
            items, _ = self.list_apartment_providers_readonly(ctx, aid, 1, 100)
            all_items.extend(items)
        return all_items[(page - 1) * page_size : page * page_size], len(all_items)

    def list_audit_logs(
        self, ctx: AuthProfileContext, apartment_id: UUID | None, page: int, page_size: int
    ) -> tuple[list[AuditLogItem], int]:
        _ = ctx
        logs = self.audit_logs
        if apartment_id is not None:
            logs = [entry for entry in logs if entry.get("apartment_id") == apartment_id]
        return [
            AuditLogItem(**entry)
            for entry in logs[(page - 1) * page_size : page * page_size]
        ], len(logs)
