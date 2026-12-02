from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID

import jwt
from jwt import InvalidTokenError, PyJWKClient

from app.core.config import Settings
from app.core.errors import UnauthorizedError


@dataclass(frozen=True)
class VerifiedClaims:
    user_id: UUID
    email: str | None
    issuer: str | None


class JWTVerifier:
    """Verifies Supabase Auth JWTs (signature, issuer, audience, and expiration)."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._jwks_client: PyJWKClient | None = (
            PyJWKClient(settings.jwks_url, cache_keys=True) if settings.jwks_url else None
        )

    def verify_token(self, token: str) -> VerifiedClaims:
        if not token:
            raise UnauthorizedError("Missing bearer token")

        try:
            header = jwt.get_unverified_header(token)
        except InvalidTokenError as exc:
            raise UnauthorizedError("Malformed authentication token") from exc

        alg = header.get("alg", "")
        key: object
        algorithms: list[str]

        if alg.startswith("HS"):
            if not self._settings.supabase_jwt_secret:
                raise UnauthorizedError("Symmetric JWT verification is not configured on server")
            key = self._settings.supabase_jwt_secret
            algorithms = [alg]
        elif alg in {"RS256", "ES256", "EdDSA"}:
            if not self._jwks_client:
                raise UnauthorizedError("JWKS endpoint is not configured on server")
            try:
                key = self._jwks_client.get_signing_key_from_jwt(token).key
            except Exception as exc:
                raise UnauthorizedError("Unable to verify token signing key") from exc
            algorithms = [alg]
        else:
            raise UnauthorizedError("Unsupported token signing algorithm")

        decode_kwargs: dict[str, object] = {
            "algorithms": algorithms,
            "audience": self._settings.supabase_jwt_audience,
            "options": {"require": ["exp", "sub"]},
        }
        if self._settings.jwt_issuer:
            decode_kwargs["issuer"] = self._settings.jwt_issuer

        try:
            payload = jwt.decode(token, key=key, **decode_kwargs)  # type: ignore[arg-type]
        except jwt.ExpiredSignatureError as exc:
            raise UnauthorizedError("Session expired. Please sign in again.", code="token_expired") from exc
        except InvalidTokenError as exc:
            raise UnauthorizedError("Invalid authentication token") from exc

        sub = payload.get("sub")
        try:
            user_id = UUID(str(sub))
        except (ValueError, TypeError) as exc:
            raise UnauthorizedError("Token subject is not a valid user ID") from exc

        return VerifiedClaims(
            user_id=user_id,
            email=payload.get("email"),
            issuer=payload.get("iss"),
        )
