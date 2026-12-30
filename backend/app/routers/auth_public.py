from __future__ import annotations

from fastapi import APIRouter, Depends, status

from app.core.store import DataStore
from app.dependencies.auth import get_store
from app.schemas.auth import (
    ApartmentSummary,
    CategorySummary,
    ManagerSignupRequest,
    ManagerSignupResponse,
    ProviderSignupRequest,
    ProviderSignupResponse,
)

router = APIRouter(tags=["public-auth"])


@router.get("/public/apartments", response_model=list[ApartmentSummary])
def list_public_apartments(store: DataStore = Depends(get_store)) -> list[ApartmentSummary]:
    return store.list_public_apartments()


@router.get("/public/categories", response_model=list[CategorySummary])
def list_public_categories(store: DataStore = Depends(get_store)) -> list[CategorySummary]:
    return store.list_categories(include_inactive=False)


@router.post(
    "/auth/provider-signup",
    response_model=ProviderSignupResponse,
    status_code=status.HTTP_201_CREATED,
)
def signup_service_provider(
    payload: ProviderSignupRequest,
    store: DataStore = Depends(get_store),
) -> ProviderSignupResponse:
    return store.register_service_provider(payload)


@router.post(
    "/auth/manager-signup",
    response_model=ManagerSignupResponse,
    status_code=status.HTTP_201_CREATED,
)
def signup_apartment_manager(
    payload: ManagerSignupRequest,
    store: DataStore = Depends(get_store),
) -> ManagerSignupResponse:
    return store.register_apartment_manager(payload)
