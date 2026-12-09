from __future__ import annotations

import json
import logging
import time
from pathlib import Path
from typing import Any

import httpx
import jwt

from app.core.config import Settings

logger = logging.getLogger("civicsolu.push")


class PushDispatcher:
    """Dispatches FCM HTTP v1 push notifications when configured; safe no-op otherwise."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._cached_sa: dict[str, Any] | None = None
        self._cached_token: str | None = None
        self._cached_token_exp: float = 0.0

    def _load_service_account(self) -> dict[str, Any] | None:
        if self._cached_sa is not None:
            return self._cached_sa
        raw = (self._settings.fcm_service_account_json or "").strip()
        if not raw:
            return None
        try:
            if raw.startswith("{"):
                self._cached_sa = json.loads(raw)
            else:
                path = Path(raw)
                if path.exists():
                    self._cached_sa = json.loads(path.read_text(encoding="utf-8"))
        except Exception as exc:
            logger.warning("Failed to load FCM service account config: %s", exc)
            return None
        return self._cached_sa

    def _get_fcm_access_token(self, sa: dict[str, Any]) -> str | None:
        now = time.time()
        if self._cached_token and now < self._cached_token_exp - 60:
            return self._cached_token

        private_key = sa.get("private_key")
        client_email = sa.get("client_email")
        token_uri = sa.get("token_uri") or "https://oauth2.googleapis.com/token"
        if not private_key or not client_email:
            return None

        assertion = jwt.encode(
            {
                "iss": client_email,
                "scope": "https://www.googleapis.com/auth/firebase.messaging",
                "aud": token_uri,
                "iat": int(now),
                "exp": int(now + 3600),
            },
            private_key,
            algorithm="RS256",
        )
        try:
            resp = httpx.post(
                token_uri,
                data={
                    "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
                    "assertion": assertion,
                },
                timeout=8.0,
            )
            resp.raise_for_status()
            payload = resp.json()
            self._cached_token = payload.get("access_token")
            self._cached_token_exp = now + float(payload.get("expires_in", 3600))
            return self._cached_token
        except Exception as exc:
            logger.warning("Failed to obtain FCM access token: %s", exc)
            return None

    def send_to_tokens(
        self,
        tokens: list[dict[str, Any]],
        *,
        title: str,
        body: str,
        data: dict[str, str] | None = None,
    ) -> int:
        """Send push notification to FCM device tokens. Returns number of delivered messages."""
        if not tokens:
            return 0
        sa = self._load_service_account()
        project_id = (self._settings.fcm_project_id or (sa or {}).get("project_id") or "").strip()
        if not sa or not project_id:
            return 0

        access_token = self._get_fcm_access_token(sa)
        if not access_token:
            return 0

        endpoint = f"https://fcm.googleapis.com/v1/projects/{project_id}/messages:send"
        headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }
        sent = 0
        for row in tokens:
            tok = row.get("token")
            if not tok or tok.startswith("local:") or tok.startswith("web:"):
                continue
            message_payload: dict[str, Any] = {
                "message": {
                    "token": tok,
                    "notification": {"title": title, "body": body},
                    "data": {k: str(v) for k, v in (data or {}).items()},
                    "android": {
                        "priority": "HIGH",
                        "notification": {
                            "channel_id": "civicsolu_jobs",
                            "sound": "default",
                        },
                    },
                }
            }
            try:
                res = httpx.post(endpoint, headers=headers, json=message_payload, timeout=5.0)
                if res.status_code < 300:
                    sent += 1
            except Exception as exc:
                logger.debug("FCM send error for token: %s", exc)
        return sent
