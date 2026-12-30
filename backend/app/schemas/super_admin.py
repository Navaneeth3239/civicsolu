from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.admin import ActivityTimelineEntry
from app.schemas.common import ManagerApprovalStatus


class ApartmentMetricsRow(BaseModel):
    apartment_id: UUID
    apartment_name: str
    apartment_code: str
    city: str
    is_active: bool
    manager_user_id: UUID | None = None
    manager_name: str | None = None
    manager_email: str | None = None
    manager_approval_status: ManagerApprovalStatus | None = None
    total_complaints: int = 0
    pending_count: int = 0
    accepted_count: int = 0
    in_progress_count: int = 0
    completed_count: int = 0
    overdue_count: int = 0
    avg_resolution_hours: float | None = None
    average_rating: float | None = None
    residents_count: int = 0
    providers_count: int = 0


class SuperAdminDashboardMetrics(BaseModel):
    total_apartments: int
    active_apartments: int
    total_managers: int
    pending_managers_count: int
    total_residents: int
    total_providers: int
    total_complaints: int
    pending_complaints: int
    accepted_complaints: int
    in_progress_complaints: int
    completed_complaints: int
    overdue_complaints: int
    avg_resolution_hours: float | None = None
    average_rating: float | None = None
    apartments: list[ApartmentMetricsRow] = []


class ManagerAdminItem(BaseModel):
    user_id: UUID
    email: str
    full_name: str
    phone: str
    apartment_id: UUID
    apartment_name: str
    apartment_code: str
    apartment_city: str
    apartment_is_active: bool
    approval_status: ManagerApprovalStatus
    is_active: bool
    approved_at: datetime | None = None
    created_at: datetime


class ManagerApprovalRequest(BaseModel):
    approval_status: ManagerApprovalStatus


class ManagerPreviewResponse(BaseModel):
    manager: ManagerAdminItem
    total_complaints: int = 0
    residents_count: int = 0
    providers_count: int = 0
    timeline: list[ActivityTimelineEntry] = []


class SuperAdminApartmentItem(BaseModel):
    id: UUID
    name: str
    code: str
    address: str
    city: str
    is_active: bool
    manager_user_id: UUID | None = None
    manager_name: str | None = None
    manager_email: str | None = None
    manager_approval_status: ManagerApprovalStatus | None = None
    residents_count: int = 0
    providers_count: int = 0
    complaints_count: int = 0
    created_at: datetime


class SuperAdminApartmentCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    code: str = Field(min_length=2, max_length=40)
    address: str = Field(min_length=3, max_length=240)
    city: str = Field(min_length=2, max_length=80)
    is_active: bool = True


class SuperAdminApartmentUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    code: str | None = Field(default=None, min_length=2, max_length=40)
    address: str | None = Field(default=None, min_length=3, max_length=240)
    city: str | None = Field(default=None, min_length=2, max_length=80)
    is_active: bool | None = None


class AssignManagerRequest(BaseModel):
    manager_user_id: UUID


class AuditLogItem(BaseModel):
    id: UUID
    actor_id: UUID | None = None
    actor_email: str
    actor_role: str
    apartment_id: UUID | None = None
    action: str
    target_type: str
    target_id: str
    details: dict[str, Any] = {}
    created_at: datetime
