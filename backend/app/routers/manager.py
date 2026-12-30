from __future__ import annotations

from datetime import UTC, datetime
from io import BytesIO
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import StreamingResponse

from app.core.errors import ValidationAppError
from app.core.store import AuthProfileContext, DataStore
from app.dependencies.auth import get_store, require_apartment_manager
from app.schemas.admin import (
    AdminCreateResidentRequest,
    AdminDashboardMetrics,
    AnnouncementCreateRequest,
    AnnouncementItem,
    BlockCreateRequest,
    BlockItem,
    MaintenanceRunResult,
    PreventiveScheduleCreateRequest,
    PreventiveScheduleItem,
    PreventiveScheduleUpdateRequest,
    ProviderAdminItem,
    ProviderApprovalRequest,
    ProviderPreviewResponse,
    ResidentAdminItem,
    ResidentPreviewResponse,
    ResidentVerifyRequest,
    UnitAdminItem,
    UnitCreateRequest,
)
from app.schemas.common import ComplaintStatus, PaginatedResponse
from app.schemas.complaints import ComplaintSummary
from app.services.excel_report import build_monthly_complaints_workbook

router = APIRouter(prefix="/manager", tags=["apartment-manager"])


@router.get("/dashboard", response_model=AdminDashboardMetrics)
def get_dashboard_metrics(
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> AdminDashboardMetrics:
    return store.get_admin_dashboard(ctx)


@router.get("/complaints", response_model=PaginatedResponse[ComplaintSummary])
def list_manager_complaints(
    status_filter: ComplaintStatus | None = Query(default=None, alias="status"),
    category_id: UUID | None = Query(default=None),
    provider_id: UUID | None = Query(default=None),
    search: str | None = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ComplaintSummary]:
    items, total = store.list_admin_complaints(
        ctx=ctx,
        status_filter=status_filter,
        category_id=category_id,
        provider_id=provider_id,
        search=search,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse[ComplaintSummary](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/complaints/export")
def export_monthly_complaints_report(
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> StreamingResponse:
    now = datetime.now(UTC)
    month_str = month or f"{now.year:04d}-{now.month:02d}"
    year_s, mon_s = month_str.split("-")
    year_i, mon_i = int(year_s), int(mon_s)
    if mon_i < 1 or mon_i > 12:
        raise ValidationAppError("Month must be between 01 and 12")
    apartment, complaints = store.get_monthly_complaint_export(
        ctx=ctx, year=year_i, month=mon_i
    )
    workbook_bytes = build_monthly_complaints_workbook(
        apartment=apartment,
        month_str=month_str,
        complaints=complaints,
    )
    filename = f"CivicSolu_Complaints_{month_str}.xlsx"
    return StreamingResponse(
        BytesIO(workbook_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/residents", response_model=PaginatedResponse[ResidentAdminItem])
def list_residents(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ResidentAdminItem]:
    items, total = store.list_admin_residents(ctx=ctx, page=page, page_size=page_size)
    return PaginatedResponse[ResidentAdminItem](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.post("/residents", response_model=ResidentAdminItem, status_code=status.HTTP_201_CREATED)
def create_resident(
    payload: AdminCreateResidentRequest,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> ResidentAdminItem:
    return store.create_admin_resident(ctx=ctx, payload=payload)


@router.get("/residents/{resident_id}/preview", response_model=ResidentPreviewResponse)
def get_resident_preview(
    resident_id: UUID,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> ResidentPreviewResponse:
    return store.get_resident_preview(ctx=ctx, resident_user_id=resident_id)


@router.patch("/residents/{resident_id}/verify", response_model=ResidentAdminItem)
def verify_resident(
    resident_id: UUID,
    payload: ResidentVerifyRequest,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> ResidentAdminItem:
    return store.verify_resident(
        ctx=ctx,
        resident_user_id=resident_id,
        status_val=payload.verification_status,
    )


@router.get("/providers", response_model=PaginatedResponse[ProviderAdminItem])
def list_providers(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ProviderAdminItem]:
    items, total = store.list_admin_providers(ctx=ctx, page=page, page_size=page_size)
    return PaginatedResponse[ProviderAdminItem](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/providers/{provider_id}/preview", response_model=ProviderPreviewResponse)
def get_provider_preview(
    provider_id: UUID,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> ProviderPreviewResponse:
    return store.get_provider_preview(ctx=ctx, provider_user_id=provider_id)


@router.patch("/providers/{provider_id}/approval", response_model=ProviderAdminItem)
def approve_provider(
    provider_id: UUID,
    payload: ProviderApprovalRequest,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> ProviderAdminItem:
    return store.update_provider_approval(
        ctx=ctx,
        provider_user_id=provider_id,
        approval_status=payload.approval_status,
        category_ids=payload.category_ids,
    )


@router.get("/blocks", response_model=list[BlockItem])
def list_blocks(
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> list[BlockItem]:
    return store.list_admin_blocks(ctx)


@router.post("/blocks", response_model=BlockItem, status_code=status.HTTP_201_CREATED)
def create_block(
    payload: BlockCreateRequest,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> BlockItem:
    return store.create_admin_block(ctx, payload.name)


@router.get("/units", response_model=list[UnitAdminItem])
def list_units(
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> list[UnitAdminItem]:
    return store.list_admin_units(ctx)


@router.post("/units", response_model=UnitAdminItem, status_code=status.HTTP_201_CREATED)
def create_unit(
    payload: UnitCreateRequest,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> UnitAdminItem:
    return store.create_admin_unit(ctx, payload.block_id, payload.unit_number, payload.floor)


@router.post("/announcements", response_model=AnnouncementItem, status_code=status.HTTP_201_CREATED)
def create_announcement(
    payload: AnnouncementCreateRequest,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> AnnouncementItem:
    return store.create_admin_announcement(
        ctx=ctx,
        title=payload.title,
        content=payload.content,
        is_pinned=payload.is_pinned,
        expires_at=payload.expires_at,
    )


@router.get("/maintenance/schedules", response_model=list[PreventiveScheduleItem])
def list_manager_maintenance_schedules(
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> list[PreventiveScheduleItem]:
    return store.list_maintenance_schedules(ctx, include_inactive=True)


@router.post(
    "/maintenance/schedules",
    response_model=PreventiveScheduleItem,
    status_code=status.HTTP_201_CREATED,
)
def create_manager_maintenance_schedule(
    payload: PreventiveScheduleCreateRequest,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> PreventiveScheduleItem:
    return store.create_maintenance_schedule(ctx, payload)


@router.patch("/maintenance/schedules/{schedule_id}", response_model=PreventiveScheduleItem)
def update_manager_maintenance_schedule(
    schedule_id: UUID,
    payload: PreventiveScheduleUpdateRequest,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> PreventiveScheduleItem:
    return store.update_maintenance_schedule(ctx, schedule_id, payload)


@router.delete("/maintenance/schedules/{schedule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_manager_maintenance_schedule(
    schedule_id: UUID,
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> None:
    store.delete_maintenance_schedule(ctx, schedule_id)


@router.post("/maintenance/run-due", response_model=MaintenanceRunResult)
def trigger_manager_automation_cycle(
    ctx: AuthProfileContext = Depends(require_apartment_manager),
    store: DataStore = Depends(get_store),
) -> MaintenanceRunResult:
    return store.run_automation_cycle(apartment_id=ctx.apartment_id)
