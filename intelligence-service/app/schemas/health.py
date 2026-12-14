from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Structured response payload for internal health monitoring."""

    service: str
    status: str
    version: str
    environment: str
