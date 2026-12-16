from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(_BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    log_level: str = "INFO"

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_secret_key: str = ""
    supabase_jwt_secret: str = ""
    supabase_jwt_audience: str = "authenticated"

    cors_origins: str = "http://localhost:5173,http://localhost:5174,capacitor://localhost,http://localhost,https://civicsolu.vercel.app"

    storage_bucket: str = "complaint-attachments"
    max_upload_bytes: int = 5 * 1024 * 1024
    rate_limit_requests_per_minute: int = 120

    # Escalation timers (minutes) and preventive scheduler
    urgent_escalation_minutes: int = 30
    high_escalation_minutes: int = 120
    medium_escalation_minutes: int = 1440
    automation_poll_seconds: int = 60

    # Optional Firebase Cloud Messaging (FCM HTTP v1) credentials for native closed-app push
    fcm_project_id: str = ""
    fcm_service_account_json: str = ""

    @field_validator("supabase_url")
    @classmethod
    def strip_trailing_slash(cls, v: str) -> str:
        return v.rstrip("/")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def jwt_issuer(self) -> str:
        if not self.supabase_url:
            return ""
        return f"{self.supabase_url}/auth/v1"

    @property
    def jwks_url(self) -> str:
        if not self.supabase_url:
            return ""
        return f"{self.supabase_url}/auth/v1/.well-known/jwks.json"


@lru_cache
def get_settings() -> Settings:
    return Settings()
