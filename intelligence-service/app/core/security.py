import hmac

from fastapi import Depends, HTTPException, Security, status
from fastapi.security import APIKeyHeader

from app.core.config import Settings, get_settings

internal_token_header = APIKeyHeader(
    name="X-Internal-Token",
    auto_error=False,
    description="Shared internal authentication token between Express and FastAPI.",
)


def verify_internal_token(
    provided_token: str | None = Security(internal_token_header),
    settings: Settings = Depends(get_settings),
) -> None:
    """Validates the shared internal token using constant-time comparison."""
    if not provided_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing internal service token",
        )

    expected_token = settings.INTERNAL_SERVICE_TOKEN.get_secret_value()
    if not hmac.compare_digest(provided_token.strip(), expected_token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid internal service token",
        )
