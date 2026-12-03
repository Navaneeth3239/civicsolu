from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import ComplaintStatus, ProviderApprovalStatus, VerificationStatus


class StatusCount(BaseModel):
    status: ComplaintStatus
    count: int


class CategoryCount(BaseModel):
    category_id: UUID
    category_name: str
    count: int


class AdminDashboardMetrics(BaseModel):
    total_complaints: int
    pending_count: int
    accepted_count: int
    in_progress_count: int
    completed_count: int
    avg_resolution_hours: float | None = None
    verified_residents_count: int
    approved_providers_count: int
    pending_approvals_count: int
    by_status: list[StatusCount]
    by_category: list[CategoryCount]


class ResidentAdminItem(BaseModel):
    user_id: UUID
    email: str
    full_name: str
    phone: str
    unit_id: UUID
    unit_number: str
    block_name: str
    verification_status: VerificationStatus
    is_active: bool
    created_at: datetime


class ResidentVerifyRequest(BaseModel):
    verification_status: VerificationStatus


class AdminCreateResidentRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=160)
    phone: str = Field(min_length=7, max_length=24)
    unit_id: UUID
    password: str = Field(min_length=8, max_length=72)
    verification_status: VerificationStatus = VerificationStatus.VERIFIED


class ProviderAdminItem(BaseModel):
    user_id: UUID
    email: str
    full_name: str
    phone: str
    approval_status: ProviderApprovalStatus
    is_available: bool
    is_active: bool
    categories: list[dict[str, str]]
    average_rating: float | None = None
    rating_count: int = 0
    created_at: datetime


class ProviderApprovalRequest(BaseModel):
    approval_status: ProviderApprovalStatus
    category_ids: list[UUID] | None = None


class BlockCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=60)


class BlockItem(BaseModel):
    id: UUID
    apartment_id: UUID
    name: str


class UnitCreateRequest(BaseModel):
    block_id: UUID
    unit_number: str = Field(min_length=1, max_length=40)
    floor: str = Field(default="", max_length=40)


class UnitAdminItem(BaseModel):
    id: UUID
    apartment_id: UUID
    block_id: UUID
    block_name: str
    unit_number: str
    floor: str


class CategoryCreateRequest(BaseModel):
    slug: str = Field(min_length=2, max_length=40, pattern=r"^[a-z0-9-]+$")
    name: str = Field(min_length=2, max_length=60)
    description: str = Field(default="", max_length=240)
    icon_name: str = Field(default="Wrench", max_length=40)


class CategoryUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=60)
    description: str | None = Field(default=None, max_length=240)
    icon_name: str | None = Field(default=None, max_length=40)
    is_active: bool | None = None


class AnnouncementCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=140)
    content: str = Field(min_length=5, max_length=3000)
    is_pinned: bool = False
    expires_at: datetime | None = None


class AnnouncementItem(BaseModel):
    id: UUID
    apartment_id: UUID
    author_id: UUID
    author_name: str
    title: str
    content: str
    is_pinned: bool
    published_at: datetime
    expires_at: datetime | None = None


class NotificationItem(BaseModel):
    id: UUID
    recipient_id: UUID
    complaint_id: UUID | None = None
    event_type: str
    title: str
    message: str
    is_read: bool
    read_at: datetime | None = None
    created_at: datetime
