from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.security import verify_internal_token
from app.schemas.health import HealthResponse

router = APIRouter(prefix="/health", tags=["Internal Health"])


@router.get(
    "",
    response_model=HealthResponse,
    dependencies=[Depends(verify_internal_token)],
    summary="Internal service health check",
)
def get_internal_health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Returns internal service health metadata for authorized callers."""
    return HealthResponse(
        service=settings.SERVICE_NAME,
        status="ok",
        version=settings.API_VERSION,
        environment=settings.ENVIRONMENT,
    )
