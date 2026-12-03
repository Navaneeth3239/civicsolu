from __future__ import annotations

import threading
from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

from app.core.errors import ConflictError, ForbiddenError, NotFoundError, ValidationAppError
from app.core.store import AuthProfileContext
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

    def health_check(self) -> bool:
        return True

    def get_auth_context(self, user_id: UUID) -> AuthProfileContext | None:
        prof = self.profiles.get(user_id)
        if not prof:
            return None
        role = AppRole(prof["role"])
        verification_status = None
        unit_id = None
        approval_status = None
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

        return AuthProfileContext(
            user_id=user_id,
            email=prof["email"],
            full_name=prof["full_name"],
            phone=prof["phone"],
            role=role,
            apartment_id=prof["apartment_id"],
            is_active=prof["is_active"],
            verification_status=verification_status,
            unit_id=unit_id,
            approval_status=approval_status,
            is_available=is_available,
            eligible_category_ids=eligible,
        )

    def get_me(self, ctx: AuthProfileContext) -> MeResponse:
        apt = self.apartments[ctx.apartment_id]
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
            apartment=ApartmentSummary(**apt),
            unit=unit_summary,
            verification_status=ctx.verification_status,
            approval_status=ctx.approval_status,
            is_available=ctx.is_available,
            eligible_categories=eligible,
            average_rating=round(sum(prov_ratings) / len(prov_ratings), 2) if prov_ratings else None,
            rating_count=len(prov_ratings),
        )

    def list_categories(self, include_inactive: bool = False) -> list[CategorySummary]:
        rows = [CategorySummary(**c) for c in self.categories.values() if include_inactive or c["is_active"]]
        return sorted(rows, key=lambda x: x.sort_order)

    def _to_summary(self, row: dict[str, Any], include_resident_pii: bool) -> ComplaintSummary:
        cat = self.categories[row["category_id"]]
        prov = self.profiles.get(row["assigned_provider_id"]) if row["assigned_provider_id"] else None
        res_prof = self.profiles.get(row["resident_id"]) if include_resident_pii else None
        unit = self.units.get(row["unit_id"]) if (include_resident_pii and row["unit_id"]) else None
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
            created_at=row["created_at"],
            accepted_at=row["accepted_at"],
            started_at=row["started_at"],
            completed_at=row["completed_at"],
            updated_at=row["updated_at"],
        )

    def _to_detail(self, ctx: AuthProfileContext, row: dict[str, Any]) -> ComplaintDetailResponse:
        include_resident_pii = ctx.role in (AppRole.RESIDENT, AppRole.ADMIN) or (
            ctx.role == AppRole.SERVICE_PROVIDER and row["assigned_provider_id"] == ctx.user_id
        )
        summary = self._to_summary(row, include_resident_pii=include_resident_pii)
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
            return self._to_detail(ctx, row)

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
        if ctx.role == AppRole.RESIDENT and row["resident_id"] != ctx.user_id:
            raise ForbiddenError("You are not authorized to view this complaint")
        if ctx.role == AppRole.SERVICE_PROVIDER:
            is_assigned = row["assigned_provider_id"] == ctx.user_id
            is_eligible_pending = (
                row["status"] == ComplaintStatus.PENDING and row["category_id"] in ctx.eligible_category_ids
            )
            if not (is_assigned or is_eligible_pending):
                raise ForbiddenError("You are not authorized to view this complaint")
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

    def create_admin_category(self, slug: str, name: str, description: str, icon_name: str) -> CategorySummary:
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
        return CategorySummary(**row)

    def update_admin_category(
        self,
        category_id: UUID,
        name: str | None,
        description: str | None,
        icon_name: str | None,
        is_active: bool | None,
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

    def list_public_apartments(self) -> list[ApartmentSummary]:
        return [ApartmentSummary(**a) for a in self.apartments.values()]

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
