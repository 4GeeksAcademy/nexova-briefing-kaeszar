"""Application-wide API error response tests."""

from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import BaseModel

from error_handlers import register_error_handlers


class SamplePayload(BaseModel):
    title: str
    status: str


def make_app() -> FastAPI:
    app = FastAPI()
    register_error_handlers(app)

    @app.post("/validate")
    def validate_payload(payload: SamplePayload) -> dict[str, str]:
        return payload.model_dump()

    @app.get("/unexpected")
    def unexpected_error() -> None:
        raise RuntimeError("secret database detail and traceback marker")

    return app


def test_validation_error_returns_400_with_safe_field_details() -> None:
    client = TestClient(make_app())

    response = client.post("/validate", json={"title": "Incident", "status": 24})

    assert response.status_code == 422
    errors = response.json()["detail"]["errors"]
    assert errors
    assert {error["field"] for error in errors} == {"status"}
    assert all(error["message"] for error in errors)
    assert "secret" not in response.text


def test_unhandled_exception_returns_generic_500_without_exception_details() -> None:
    client = TestClient(make_app(), raise_server_exceptions=False)

    response = client.get("/unexpected")

    assert response.status_code == 500
    assert response.json() == {
        "detail": {
            "message": "Ha ocurrido un error interno. Inténtalo de nuevo más tarde.",
            "errors": [],
        }
    }
    assert "RuntimeError" not in response.text
    assert "traceback" not in response.text
    assert "secret database detail" not in response.text
