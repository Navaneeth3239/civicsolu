from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import AppRole, AttachmentType, ComplaintPriority, ComplaintStatus


class ComplaintCreateRequest(BaseModel):
    category_id: UUID
    title: str = Field(min_length=4, max_length=120)
    description: str = Field(min_length=8, max_length=2000)
    location_label: str = Field(min_length=2, max_length=160)
    priority: ComplaintPriority = ComplaintPriority.MEDIUM


class ComplaintTransitionRequest(BaseModel):
    remarks: str | None = Field(default=None, max_length=1000)


class ComplaintCompleteRequest(BaseModel):
    completion_notes: str = Field(min_length=3, max_length=1000)


class ComplaintConfirmRequest(BaseModel):
    remarks: str | None = Field(default=None, max_length=500)


class ComplaintReopenRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=1000)
    reassign: bool = False


class MeTooResponse(BaseModel):
    complaint_id: UUID
    me_too_count: int
    has_me_too: bool


class ComplaintFeedbackCreateRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=1000)


class ComplaintFeedbackItem(BaseModel):
    id: UUID
    complaint_id: UUID
    resident_id: UUID
    resident_name: str
    provider_id: UUID
    provider_name: str
    rating: int
    comment: str
    created_at: datetime


class ProviderPublicSummary(BaseModel):
    id: UUID
    full_name: str
    phone: str | None = None


class ResidentBrief(BaseModel):
    id: UUID
    full_name: str
    unit_number: str | None = None
    block_name: str | None = None


class StatusHistoryItem(BaseModel):
    id: UUID
    old_status: ComplaintStatus | None
    new_status: ComplaintStatus
    actor_id: UUID
    actor_name: str
    actor_role: AppRole
    remarks: str | None
    created_at: datetime


class AttachmentItem(BaseModel):
    id: UUID
    complaint_id: UUID
    uploaded_by: UUID
    attachment_type: AttachmentType
    mime_type: str
    byte_size: int
    signed_url: str | None = None
    created_at: datetime


class ComplaintSummary(BaseModel):
    id: UUID
    complaint_code: str
    apartment_id: UUID
    category_id: UUID
    category_name: str
    category_slug: str
    title: str
    description: str
    location_label: str
    priority: ComplaintPriority
    status: ComplaintStatus
    assigned_provider_id: UUID | None = None
    assigned_provider_name: str | None = None
    resident_name: str | None = None
    unit_number: str | None = None
    me_too_count: int = 0
    has_me_too: bool = False
    resident_confirmed_at: datetime | None = None
    reopen_count: int = 0
    last_reopened_at: datetime | None = None
    escalated_at: datetime | None = None
    is_preventive: bool = False
    schedule_id: UUID | None = None
    is_own_complaint: bool | None = None
    created_at: datetime
    accepted_at: datetime | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    updated_at: datetime


class ComplaintDetailResponse(ComplaintSummary):
    completion_notes: str | None = None
    assigned_provider: ProviderPublicSummary | None = None
    resident: ResidentBrief | None = None
    history: list[StatusHistoryItem] = []
    attachments: list[AttachmentItem] = []
    feedback: ComplaintFeedbackItem | None = None
