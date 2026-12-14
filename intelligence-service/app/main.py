from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import Settings, get_settings

logger = logging.getLogger("roleweave.intelligence")


def create_app(settings_override: Settings | None = None) -> FastAPI:
    """Creates and configures the FastAPI intelligence service application."""
    settings = settings_override or get_settings()

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        logger.info(
            "Starting %s (env=%s, version=%s)",
            settings.SERVICE_NAME,
            settings.ENVIRONMENT,
            settings.API_VERSION,
        )
        yield
        logger.info("Shutting down %s", settings.SERVICE_NAME)

    is_development = settings.ENVIRONMENT == "development"

    application = FastAPI(
        title="RoleWeave Intelligence Service",
        version=settings.API_VERSION,
        docs_url="/docs" if is_development else None,
        redoc_url=None,
        openapi_url="/openapi.json" if is_development else None,
        lifespan=lifespan,
    )

    if settings_override is not None:
        application.dependency_overrides[get_settings] = lambda: settings_override

    @application.exception_handler(HTTPException)
    async def http_exception_handler(
        _request: Request, exc: HTTPException
    ) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request failed"
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "success": False,
                "message": message,
                "errors": None,
            },
        )

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        formatted_errors = [
            {
                "field": ".".join(str(part) for part in err.get("loc", [])),
                "message": err.get("msg", "Invalid value"),
            }
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "success": False,
                "message": "Request validation failed",
                "errors": formatted_errors,
            },
        )

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(
        _request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception("Unhandled error in intelligence service: %s", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "success": False,
                "message": "Internal intelligence service error",
                "errors": None,
            },
        )

    @application.get("/health", tags=["Monitoring"], summary="Service liveness probe")
    def get_public_liveness() -> dict:
        """Unauthenticated liveness endpoint exposing no sensitive configuration."""
        return {
            "success": True,
            "message": "Intelligence service is alive",
            "data": {
                "service": settings.SERVICE_NAME,
                "status": "ok",
            },
        }

    application.include_router(api_router)
    return application


app = create_app()
