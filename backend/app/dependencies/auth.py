from __future__ import annotations

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.errors import ForbiddenError, UnauthorizedError
from app.core.security import JWTVerifier
from app.core.store import AuthProfileContext, DataStore
from app.schemas.common import (
    AppRole,
    ManagerApprovalStatus,
    ProviderApprovalStatus,
    VerificationStatus,
)

bearer_scheme = HTTPBearer(auto_error=False)


def get_store(request: Request) -> DataStore:
    return request.app.state.store


def get_jwt_verifier(request: Request) -> JWTVerifier:
    return request.app.state.jwt_verifier


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    verifier: JWTVerifier = Depends(get_jwt_verifier),
    store: DataStore = Depends(get_store),
) -> AuthProfileContext:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Missing Bearer authentication token")

    claims = verifier.verify_token(credentials.credentials)
    ctx = store.get_auth_context(claims.user_id)
    if ctx is None:
        raise ForbiddenError("No server profile provisioned for this account")
    if not ctx.is_active:
        raise ForbiddenError("Account has been deactivated")
    return ctx


def require_active_apartment_user(
    ctx: AuthProfileContext = Depends(get_current_user),
) -> AuthProfileContext:
    if ctx.role != AppRole.SUPER_ADMIN and not ctx.apartment_is_active:
        raise ForbiddenError("This apartment is currently inactive or awaiting Super Admin approval")
    return ctx


def require_verified_resident(
    ctx: AuthProfileContext = Depends(require_active_apartment_user),
) -> AuthProfileContext:
    if ctx.role != AppRole.RESIDENT:
        raise ForbiddenError("Resident role required for this action")
    if ctx.verification_status != VerificationStatus.VERIFIED:
        raise ForbiddenError("Resident unit membership is pending Apartment Manager verification")
    return ctx


def require_approved_provider(
    ctx: AuthProfileContext = Depends(require_active_apartment_user),
) -> AuthProfileContext:
    if ctx.role != AppRole.SERVICE_PROVIDER:
        raise ForbiddenError("Service provider role required for this action")
    if ctx.approval_status != ProviderApprovalStatus.APPROVED:
        raise ForbiddenError("Service provider account is awaiting Apartment Manager approval")
    return ctx


def require_apartment_manager(
    ctx: AuthProfileContext = Depends(get_current_user),
) -> AuthProfileContext:
    if ctx.role != AppRole.APARTMENT_MANAGER:
        raise ForbiddenError("Apartment Manager role required for this action")
    if ctx.manager_approval_status != ManagerApprovalStatus.APPROVED:
        status_label = (
            ctx.manager_approval_status.value
            if ctx.manager_approval_status
            else "pending"
        )
        raise ForbiddenError(
            f"Apartment Manager account is {status_label} Super Admin approval"
        )
    if not ctx.apartment_is_active or ctx.apartment_id is None:
        raise ForbiddenError("Assigned apartment is currently inactive")
    return ctx


def require_super_admin(
    ctx: AuthProfileContext = Depends(get_current_user),
) -> AuthProfileContext:
    if ctx.role != AppRole.SUPER_ADMIN:
        raise ForbiddenError("Super Admin role required for this action")
    return ctx
