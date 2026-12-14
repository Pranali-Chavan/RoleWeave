import os

import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient
from pydantic import ValidationError

os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("INTERNAL_SERVICE_TOKEN", "test-internal-service-token-123456")

from app.core.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402


def build_test_client() -> TestClient:
    settings = Settings(
        ENVIRONMENT="test",
        SERVICE_NAME="roleweave-intelligence",
        API_VERSION="v1",
        INTERNAL_SERVICE_TOKEN="test-internal-service-token-123456",
    )
    application = create_app(settings_override=settings)
    return TestClient(application, raise_server_exceptions=False)


def test_public_health_endpoint():
    client = build_test_client()
    response = client.get("/health")

    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["status"] == "ok"
    assert "INTERNAL_SERVICE_TOKEN" not in response.text


def test_internal_health_with_valid_token():
    client = build_test_client()
    response = client.get(
        "/internal/v1/health",
        headers={"X-Internal-Token": "test-internal-service-token-123456"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "service": "roleweave-intelligence",
        "status": "ok",
        "version": "v1",
        "environment": "test",
    }


def test_internal_health_rejects_missing_token():
    client = build_test_client()
    response = client.get("/internal/v1/health")

    assert response.status_code == 401
    assert response.json() == {
        "success": False,
        "message": "Missing internal service token",
        "errors": None,
    }


def test_internal_health_rejects_invalid_token():
    client = build_test_client()
    response = client.get(
        "/internal/v1/health",
        headers={"X-Internal-Token": "wrong-token-value"},
    )

    assert response.status_code == 403
    assert response.json() == {
        "success": False,
        "message": "Invalid internal service token",
        "errors": None,
    }


def test_standard_error_handling_for_not_found_and_unexpected_errors():
    settings = Settings(
        ENVIRONMENT="test",
        SERVICE_NAME="roleweave-intelligence",
        API_VERSION="v1",
        INTERNAL_SERVICE_TOKEN="test-internal-service-token-123456",
    )
    application = create_app(settings_override=settings)

    boom_router = APIRouter()

    @boom_router.get("/internal/v1/test-error")
    def trigger_error():
        raise RuntimeError("boom")

    application.include_router(boom_router)
    client = TestClient(application, raise_server_exceptions=False)

    not_found_res = client.get("/internal/v1/does-not-exist")
    assert not_found_res.status_code == 404
    assert not_found_res.json() == {
        "success": False,
        "message": "Not Found",
        "errors": None,
    }

    server_err_res = client.get("/internal/v1/test-error")
    assert server_err_res.status_code == 500
    assert server_err_res.json() == {
        "success": False,
        "message": "Internal intelligence service error",
        "errors": None,
    }


def test_settings_rejects_short_internal_token():
    with pytest.raises(ValidationError):
        Settings(INTERNAL_SERVICE_TOKEN="too-short")
