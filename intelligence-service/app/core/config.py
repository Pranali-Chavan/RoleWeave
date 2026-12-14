from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ENVIRONMENT: Literal["development", "test", "production"] = "development"
    SERVICE_NAME: str = "roleweave-intelligence"
    API_VERSION: str = "v1"
    HOST: str = "127.0.0.1"
    PORT: int = Field(default=8000, ge=1, le=65535)
    INTERNAL_SERVICE_TOKEN: SecretStr

    @field_validator("INTERNAL_SERVICE_TOKEN")
    @classmethod
    def validate_internal_token(cls, value: SecretStr) -> SecretStr:
        raw = value.get_secret_value().strip()
        if len(raw) < 16:
            raise ValueError(
                "INTERNAL_SERVICE_TOKEN must be at least 16 characters long"
            )
        return SecretStr(raw)


@lru_cache
def get_settings() -> Settings:
    """Returns cached application settings."""
    return Settings()
