from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.core.store import AuthProfileContext, DataStore
from app.dependencies.auth import get_store, require_approved_provider
from app.schemas.common import ComplaintStatus, PaginatedResponse
from app.schemas.complaints import ComplaintFeedbackItem, ComplaintSummary

router = APIRouter(prefix="/provider", tags=["provider"])


@router.get("/available", response_model=PaginatedResponse[ComplaintSummary])
def list_available_requests(
    category_id: UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_approved_provider),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ComplaintSummary]:
    items, total = store.list_provider_available(ctx=ctx, category_id=category_id, page=page, page_size=page_size)
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/tasks", response_model=PaginatedResponse[ComplaintSummary])
def list_provider_tasks(
    status_filter: ComplaintStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_approved_provider),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ComplaintSummary]:
    items, total = store.list_provider_tasks(ctx=ctx, status_filter=status_filter, page=page, page_size=page_size)
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/feedback", response_model=PaginatedResponse[ComplaintFeedbackItem])
def list_provider_feedback(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_approved_provider),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ComplaintFeedbackItem]:
    items, total = store.list_provider_feedback(ctx=ctx, page=page, page_size=page_size)
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )
