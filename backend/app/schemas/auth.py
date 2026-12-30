from __future__ import annotations

from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.common import (
    AppRole,
    ManagerApprovalStatus,
    ProviderApprovalStatus,
    VerificationStatus,
)


class ApartmentSummary(BaseModel):
    id: UUID
    name: str
    code: str
    address: str
    city: str
    is_active: bool = True


class UnitSummary(BaseModel):
    id: UUID
    block_id: UUID
    block_name: str
    unit_number: str
    floor: str


class CategorySummary(BaseModel):
    id: UUID
    slug: str
    name: str
    description: str
    icon_name: str
    is_active: bool
    sort_order: int


class MeResponse(BaseModel):
    id: UUID
    email: str
    full_name: str
    phone: str
    role: AppRole
    is_active: bool
    apartment: ApartmentSummary | None = None
    unit: UnitSummary | None = None
    verification_status: VerificationStatus | None = None
    approval_status: ProviderApprovalStatus | None = None
    manager_approval_status: ManagerApprovalStatus | None = None
    is_available: bool | None = None
    eligible_categories: list[CategorySummary] = []
    average_rating: float | None = None
    rating_count: int = 0


class ProviderSignupRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=160)
    phone: str = Field(default="", max_length=24)
    password: str = Field(min_length=8, max_length=72)
    apartment_id: UUID
    category_ids: list[UUID] = Field(min_length=1)


class ProviderSignupResponse(BaseModel):
    user_id: UUID
    email: str
    full_name: str
    approval_status: ProviderApprovalStatus
    message: str


class ManagerSignupRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=160)
    phone: str = Field(default="", max_length=24)
    password: str = Field(min_length=8, max_length=72)
    apartment_name: str = Field(min_length=2, max_length=120)
    apartment_code: str = Field(min_length=2, max_length=40)
    address: str = Field(min_length=3, max_length=240)
    city: str = Field(min_length=2, max_length=80)


class ManagerSignupResponse(BaseModel):
    user_id: UUID
    email: str
    full_name: str
    apartment_id: UUID
    apartment_code: str
    approval_status: ManagerApprovalStatus
    message: str
