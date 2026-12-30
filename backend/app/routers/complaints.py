from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, Request, UploadFile, status

from app.core.errors import AppError, ValidationAppError
from app.core.store import AuthProfileContext, DataStore
from app.dependencies.auth import (
    get_store,
    require_active_apartment_user,
    require_approved_provider,
    require_verified_resident,
)
from app.schemas.common import AttachmentType, ComplaintStatus, PaginatedResponse
from app.schemas.complaints import (
    AttachmentItem,
    ComplaintCompleteRequest,
    ComplaintConfirmRequest,
    ComplaintCreateRequest,
    ComplaintDetailResponse,
    ComplaintFeedbackCreateRequest,
    ComplaintFeedbackItem,
    ComplaintReopenRequest,
    ComplaintSummary,
    ComplaintTransitionRequest,
    MeTooResponse,
)

router = APIRouter(prefix="/complaints", tags=["complaints"])

ALLOWED_IMAGE_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}


@router.post("", response_model=ComplaintDetailResponse, status_code=status.HTTP_201_CREATED)
def create_complaint(
    payload: ComplaintCreateRequest,
    ctx: AuthProfileContext = Depends(require_verified_resident),
    store: DataStore = Depends(get_store),
) -> ComplaintDetailResponse:
    return store.create_complaint(
        ctx=ctx,
        category_id=payload.category_id,
        title=payload.title,
        description=payload.description,
        location_label=payload.location_label,
        priority=payload.priority,
    )


# Static route MUST come before /{complaint_id}
@router.get("/me", response_model=PaginatedResponse[ComplaintSummary])
def list_my_complaints(
    status_filter: ComplaintStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=80),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_verified_resident),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ComplaintSummary]:
    items, total = store.list_resident_complaints(
        ctx=ctx,
        status_filter=status_filter,
        search=search,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/apartment", response_model=PaginatedResponse[ComplaintSummary])
def list_apartment_complaints(
    status_filter: ComplaintStatus | None = Query(default=None, alias="status"),
    category_id: UUID | None = Query(default=None),
    search: str | None = Query(default=None, max_length=80),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
    ctx: AuthProfileContext = Depends(require_verified_resident),
    store: DataStore = Depends(get_store),
) -> PaginatedResponse[ComplaintSummary]:
    items, total = store.list_apartment_complaints(
        ctx=ctx,
        status_filter=status_filter,
        category_id=category_id,
        search=search,
        page=page,
        page_size=page_size,
    )
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page * page_size) < total,
    )


@router.get("/{complaint_id}", response_model=ComplaintDetailResponse)
def get_complaint_detail(
    complaint_id: UUID,
    ctx: AuthProfileContext = Depends(require_active_apartment_user),
    store: DataStore = Depends(get_store),
) -> ComplaintDetailResponse:
    return store.get_complaint_detail(ctx, complaint_id)


@router.post("/{complaint_id}/accept", response_model=ComplaintDetailResponse)
def accept_complaint(
    complaint_id: UUID,
    ctx: AuthProfileContext = Depends(require_approved_provider),
    store: DataStore = Depends(get_store),
) -> ComplaintDetailResponse:
    return store.accept_complaint(ctx, complaint_id)


@router.post("/{complaint_id}/start", response_model=ComplaintDetailResponse)
def start_complaint(
    complaint_id: UUID,
    payload: ComplaintTransitionRequest | None = None,
    ctx: AuthProfileContext = Depends(require_approved_provider),
    store: DataStore = Depends(get_store),
) -> ComplaintDetailResponse:
    remarks = payload.remarks if payload else None
    return store.start_complaint(ctx, complaint_id, remarks=remarks)


@router.post("/{complaint_id}/complete", response_model=ComplaintDetailResponse)
def complete_complaint(
    complaint_id: UUID,
    payload: ComplaintCompleteRequest,
    ctx: AuthProfileContext = Depends(require_approved_provider),
    store: DataStore = Depends(get_store),
) -> ComplaintDetailResponse:
    return store.complete_complaint(ctx, complaint_id, completion_notes=payload.completion_notes)


@router.post("/{complaint_id}/me-too", response_model=MeTooResponse)
def toggle_complaint_me_too(
    complaint_id: UUID,
    ctx: AuthProfileContext = Depends(require_verified_resident),
    store: DataStore = Depends(get_store),
) -> MeTooResponse:
    return store.toggle_me_too(ctx, complaint_id)


@router.post("/{complaint_id}/confirm", response_model=ComplaintDetailResponse)
def confirm_complaint_resolution(
    complaint_id: UUID,
    payload: ComplaintConfirmRequest | None = None,
    ctx: AuthProfileContext = Depends(require_verified_resident),
    store: DataStore = Depends(get_store),
) -> ComplaintDetailResponse:
    remarks = payload.remarks if payload else None
    return store.confirm_complaint(ctx, complaint_id, remarks=remarks)


@router.post("/{complaint_id}/reopen", response_model=ComplaintDetailResponse)
def reopen_complaint(
    complaint_id: UUID,
    payload: ComplaintReopenRequest,
    ctx: AuthProfileContext = Depends(require_verified_resident),
    store: DataStore = Depends(get_store),
) -> ComplaintDetailResponse:
    return store.reopen_complaint(ctx, complaint_id, reason=payload.reason, reassign=payload.reassign)


@router.post(
    "/{complaint_id}/feedback",
    response_model=ComplaintFeedbackItem,
    status_code=status.HTTP_201_CREATED,
)
def submit_complaint_feedback(
    complaint_id: UUID,
    payload: ComplaintFeedbackCreateRequest,
    ctx: AuthProfileContext = Depends(require_verified_resident),
    store: DataStore = Depends(get_store),
) -> ComplaintFeedbackItem:
    return store.submit_feedback(
        ctx=ctx, complaint_id=complaint_id, rating=payload.rating, comment=payload.comment
    )


@router.post(
    "/{complaint_id}/attachments",
    response_model=AttachmentItem,
    status_code=status.HTTP_201_CREATED,
)
async def upload_attachment(
    complaint_id: UUID,
    request: Request,
    file: UploadFile = File(...),
    attachment_type: AttachmentType = Form(default=AttachmentType.ISSUE_PHOTO),
    ctx: AuthProfileContext = Depends(require_active_apartment_user),
    store: DataStore = Depends(get_store),
) -> AttachmentItem:
    mime_type = (file.content_type or "").lower()
    if mime_type not in ALLOWED_IMAGE_MIME_TYPES:
        raise AppError(
            code="unsupported_media_type",
            message="Only JPEG, PNG, and WebP images are allowed",
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        )

    content = await file.read()
    max_bytes = request.app.state.settings.max_upload_bytes
    if len(content) == 0:
        raise ValidationAppError("Uploaded file is empty")
    if len(content) > max_bytes:
        raise AppError(
            code="payload_too_large",
            message=f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB",
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
        )

    return store.add_attachment(
        ctx=ctx,
        complaint_id=complaint_id,
        attachment_type=attachment_type,
        filename=file.filename or "upload.jpg",
        mime_type=mime_type,
        content=content,
    )
