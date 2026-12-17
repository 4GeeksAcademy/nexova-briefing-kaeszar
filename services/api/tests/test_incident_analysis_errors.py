"""Safe input error responses for CSV analysis endpoints."""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from error_handlers import register_error_handlers
from routers.incidents import router


def test_malformed_csv_returns_safe_field_error() -> None:
    app = FastAPI()
    register_error_handlers(app)
    app.include_router(router, prefix="/api/incidents")
    client = TestClient(app)

    response = client.post(
        "/api/incidents/analyze",
        files={"file": ("incidents.csv", b"not,a,valid,incident,csv\nvalue", "text/csv")},
    )

    assert response.status_code == 400
    error = response.json()["detail"]["errors"][0]
    assert error["field"] == "file"
    assert error["message"]
    assert "Traceback" not in response.text