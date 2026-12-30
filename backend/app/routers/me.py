from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.store import AuthProfileContext, DataStore
from app.dependencies.auth import get_current_user, get_store, require_active_apartment_user
from app.schemas.admin import (
    AnnouncementItem,
    NotificationItem,
    PreventiveScheduleItem,
    PushTokenItem,
    PushTokenRegisterRequest,
)
from app.schemas.auth import CategorySummary, MeResponse
from app.schemas.common import PaginatedResponse

router = APIRouter(tags=["identity"])


@router.get("/me", response_model=MeResponse)
def get_me(
    ctx: AuthProfileContext = Depends(get_current_user),
    store: DataStore = Depends(get_store),
) -> MeResponse:
    return store.get_me(ctx)


@router.get("/categories", response_model=list[CategorySummary])
def list_categories(
    ctx: AuthProfileContext = Depends(require_active_apartment_user),
    store: DataStore = Depends(get_store),
) -> list[CategorySummary]:
    _ = ctx
    return store.list_categories(include_inactive=False)


@router.get("/notifications", response_model=PaginatedResponse[NotificationItem])
def list_notifications(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_active_apartment_user),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[NotificationItem]:
    items, total = store.list_notifications(ctx, page=page, page_size=page_size)
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.patch("/notifications/{notification_id}/read", response_model=NotificationItem)
def mark_notification_read(
    notification_id: UUID,
    ctx: AuthProfileContext = Depends(require_active_apartment_user),
    store: DataStore = Depends(get_store),
) -> NotificationItem:
    return store.mark_notification_read(ctx, notification_id)


@router.get("/announcements", response_model=PaginatedResponse[AnnouncementItem])
def list_announcements(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_active_apartment_user),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[AnnouncementItem]:
    items, total = store.list_announcements(ctx, page=page, page_size=page_size)
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/maintenance/schedules", response_model=list[PreventiveScheduleItem])
def list_public_apartment_maintenance_schedules(
    ctx: AuthProfileContext = Depends(require_active_apartment_user),
    store: DataStore = Depends(get_store),
) -> list[PreventiveScheduleItem]:
    return store.list_maintenance_schedules(ctx, include_inactive=False)


@router.post("/me/push-tokens", response_model=PushTokenItem, status_code=status.HTTP_201_CREATED)
def register_push_token(
    payload: PushTokenRegisterRequest,
    ctx: AuthProfileContext = Depends(require_active_apartment_user),
    store: DataStore = Depends(get_store),
) -> PushTokenItem:
    return store.register_push_token(ctx, payload)
