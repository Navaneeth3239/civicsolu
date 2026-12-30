from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.store import AuthProfileContext, DataStore
from app.dependencies.auth import get_store, require_super_admin
from app.schemas.admin import (
    CategoryCreateRequest,
    CategoryUpdateRequest,
    ProviderAdminItem,
    ResidentAdminItem,
)
from app.schemas.auth import CategorySummary
from app.schemas.common import ManagerApprovalStatus, PaginatedResponse
from app.schemas.complaints import ComplaintSummary
from app.schemas.super_admin import (
    AssignManagerRequest,
    AuditLogItem,
    ManagerAdminItem,
    ManagerApprovalRequest,
    ManagerPreviewResponse,
    SuperAdminApartmentCreateRequest,
    SuperAdminApartmentItem,
    SuperAdminApartmentUpdateRequest,
    SuperAdminDashboardMetrics,
)

router = APIRouter(prefix="/super-admin", tags=["super-admin"])


@router.get("/dashboard", response_model=SuperAdminDashboardMetrics)
def get_super_admin_dashboard(
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> SuperAdminDashboardMetrics:
    return store.get_super_admin_dashboard(ctx)


@router.get("/managers", response_model=PaginatedResponse[ManagerAdminItem])
def list_managers(
    approval_status: ManagerApprovalStatus | None = Query(default=None),
    search: str | None = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ManagerAdminItem]:
    items, total = store.list_managers(
        ctx=ctx,
        approval_status=approval_status,
        search=search,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse[ManagerAdminItem](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/managers/{user_id}/preview", response_model=ManagerPreviewResponse)
def get_manager_preview(
    user_id: UUID,
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> ManagerPreviewResponse:
    return store.get_manager_preview(ctx=ctx, manager_user_id=user_id)


@router.patch("/managers/{user_id}/approval", response_model=ManagerAdminItem)
def update_manager_approval(
    user_id: UUID,
    payload: ManagerApprovalRequest,
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> ManagerAdminItem:
    return store.update_manager_approval(
        ctx=ctx,
        manager_user_id=user_id,
        approval_status=payload.approval_status,
    )


@router.get("/apartments", response_model=list[SuperAdminApartmentItem])
def list_apartments(
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> list[SuperAdminApartmentItem]:
    return store.list_super_admin_apartments(ctx)


@router.post(
    "/apartments",
    response_model=SuperAdminApartmentItem,
    status_code=status.HTTP_201_CREATED,
)
def create_apartment(
    payload: SuperAdminApartmentCreateRequest,
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> SuperAdminApartmentItem:
    return store.create_super_admin_apartment(ctx, payload)


@router.patch("/apartments/{apartment_id}", response_model=SuperAdminApartmentItem)
def update_apartment(
    apartment_id: UUID,
    payload: SuperAdminApartmentUpdateRequest,
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> SuperAdminApartmentItem:
    return store.update_super_admin_apartment(ctx, apartment_id, payload)


@router.post("/apartments/{apartment_id}/assign-manager", response_model=SuperAdminApartmentItem)
def assign_manager(
    apartment_id: UUID,
    payload: AssignManagerRequest,
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> SuperAdminApartmentItem:
    return store.assign_apartment_manager(ctx, apartment_id, payload.manager_user_id)


@router.get(
    "/apartments/{apartment_id}/residents",
    response_model=PaginatedResponse[ResidentAdminItem],
)
def list_apartment_residents_readonly(
    apartment_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ResidentAdminItem]:
    items, total = store.list_apartment_residents_readonly(
        ctx=ctx, apartment_id=apartment_id, page=page, page_size=page_size
    )
    return PaginatedResponse[ResidentAdminItem](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get(
    "/apartments/{apartment_id}/providers",
    response_model=PaginatedResponse[ProviderAdminItem],
)
def list_apartment_providers_readonly(
    apartment_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ProviderAdminItem]:
    items, total = store.list_apartment_providers_readonly(
        ctx=ctx, apartment_id=apartment_id, page=page, page_size=page_size
    )
    return PaginatedResponse[ProviderAdminItem](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get(
    "/apartments/{apartment_id}/complaints",
    response_model=PaginatedResponse[ComplaintSummary],
)
def list_apartment_complaints_readonly(
    apartment_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ComplaintSummary]:
    items, total = store.list_apartment_complaints_readonly(
        ctx=ctx, apartment_id=apartment_id, page=page, page_size=page_size
    )
    return PaginatedResponse[ComplaintSummary](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/providers", response_model=PaginatedResponse[ProviderAdminItem])
def list_all_providers_readonly(
    apartment_id: UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ProviderAdminItem]:
    items, total = store.list_all_providers_readonly(
        ctx=ctx, apartment_id=apartment_id, page=page, page_size=page_size
    )
    return PaginatedResponse[ProviderAdminItem](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/categories", response_model=list[CategorySummary])
def list_categories_super_admin(
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> list[CategorySummary]:
    _ = ctx
    return store.list_categories(include_inactive=True)


@router.post("/categories", response_model=CategorySummary, status_code=status.HTTP_201_CREATED)
def create_category_super_admin(
    payload: CategoryCreateRequest,
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> CategorySummary:
    return store.create_admin_category(
        slug=payload.slug,
        name=payload.name,
        description=payload.description,
        icon_name=payload.icon_name,
        actor=ctx,
    )


@router.patch("/categories/{category_id}", response_model=CategorySummary)
def update_category_super_admin(
    category_id: UUID,
    payload: CategoryUpdateRequest,
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> CategorySummary:
    return store.update_admin_category(
        category_id=category_id,
        name=payload.name,
        description=payload.description,
        icon_name=payload.icon_name,
        is_active=payload.is_active,
        actor=ctx,
    )


@router.get("/audit-logs", response_model=PaginatedResponse[AuditLogItem])
def list_audit_logs(
    apartment_id: UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_super_admin),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[AuditLogItem]:
    items, total = store.list_audit_logs(
        ctx=ctx, apartment_id=apartment_id, page=page, page_size=page_size
    )
    return PaginatedResponse[AuditLogItem](
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )
