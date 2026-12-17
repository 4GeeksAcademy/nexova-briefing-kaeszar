"""Tests for the centralized incident management API."""

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from tinydb import TinyDB

import routers.incident_manager as incident_manager
from error_handlers import register_error_handlers


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    """Build an unauthenticated test app backed by an isolated TinyDB file."""
    database_path = tmp_path / "incidents.json"

    def get_test_database() -> TinyDB:
        return TinyDB(database_path)

    monkeypatch.setattr(incident_manager, "get_incidents_database", get_test_database)
    app = FastAPI()
    register_error_handlers(app)
    app.include_router(incident_manager.router, prefix="/api/incidents")
    with TestClient(app) as test_client:
        yield test_client


def incident_payload(**overrides: str) -> dict[str, str]:
    """Return a valid incident payload with optional field overrides."""
    return {
        "title": "Caja no acepta tarjeta",
        "description": "El pago con tarjeta falla en la caja de la sede.",
        "category": "BILLING",
        "status": "open",
        "origin": "branch",
        "branch": "Valencia",
        **overrides,
    }


def test_create_rejects_missing_and_invalid_fields_with_field_errors(client: TestClient) -> None:
    missing = client.post("/api/incidents", json={"description": "Descripción"})
    assert missing.status_code == 400
    missing_errors = missing.json()["detail"]["errors"]
    assert {error["field"] for error in missing_errors} >= {
        "title",
        "category",
        "origin",
        "branch",
    }

    invalid = client.post("/api/incidents", json=incident_payload(category="WRONG"))
    assert invalid.status_code == 400
    assert invalid.json()["detail"]["errors"][0]["field"] == "category"


def test_create_list_filters_and_get_missing_incident(client: TestClient) -> None:
    created = client.post("/api/incidents", json=incident_payload())
    assert created.status_code == 201
    incident = created.json()

    filtered = client.get("/api/incidents", params={"status": "open", "branch": "Valencia"})
    assert filtered.status_code == 200
    assert [item["id"] for item in filtered.json()] == [incident["id"]]
    assert client.get(f"/api/incidents/{incident['id']}").json()["title"] == incident["title"]

    missing = client.get("/api/incidents/00000000-0000-0000-0000-000000000000")
    assert missing.status_code == 404


def test_lifecycle_transitions_and_summary(client: TestClient) -> None:
    created = client.post("/api/incidents", json=incident_payload())
    incident_id = created.json()["id"]

    progress = client.patch(
        f"/api/incidents/{incident_id}/status", json={"status": "in_progress"}
    )
    assert progress.status_code == 200
    resolved = client.patch(
        f"/api/incidents/{incident_id}/status", json={"status": "resolved"}
    )
    assert resolved.status_code == 200
    invalid_transition = client.patch(
        f"/api/incidents/{incident_id}/status", json={"status": "discarded"}
    )
    assert invalid_transition.status_code == 400

    summary = client.get("/api/incidents/summary").json()
    assert summary["total"] == 1
    assert summary["by_status"]["resolved"] == 1
    assert summary["by_category"]["BILLING"] == 1
    assert summary["by_origin"]["branch"] == 1
    assert summary["by_branch"] == {"Valencia": 1}


def test_empty_summary_has_zero_counts(client: TestClient) -> None:
    empty_list = client.get("/api/incidents")
    assert empty_list.status_code == 200
    assert empty_list.json() == []

    response = client.get("/api/incidents/summary")
    assert response.status_code == 200
    summary = response.json()
    assert summary["total"] == 0
    assert all(count == 0 for group in summary.values() if isinstance(group, dict) for count in group.values())


def test_invalid_query_filter_returns_field_specific_400(client: TestClient) -> None:
    response = client.get("/api/incidents", params={"status": "unknown"})

    assert response.status_code == 400
    error = response.json()["detail"]["errors"][0]
    assert error["field"] == "status"
    assert error["message"]