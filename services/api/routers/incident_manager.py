"""CRUD and aggregate endpoints for centralized incident management."""

from __future__ import annotations

from collections import Counter
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request, status
from pydantic import ValidationError
from tinydb import Query as TinyQuery

from database import get_incidents_database
from models import (
    Incident,
    IncidentCategory,
    IncidentCreate,
    IncidentOrigin,
    IncidentStatus,
    IncidentStatusUpdate,
)

router = APIRouter()
ALLOWED_TRANSITIONS = {
    IncidentStatus.OPEN: {IncidentStatus.IN_PROGRESS, IncidentStatus.DISCARDED},
    IncidentStatus.IN_PROGRESS: {IncidentStatus.RESOLVED, IncidentStatus.DISCARDED},
    IncidentStatus.RESOLVED: set(),
    IncidentStatus.DISCARDED: set(),
}


def _find_incident(incidents_table, incident_id: UUID) -> dict:
    """Find a persisted incident by UUID or raise a clear 404."""
    document = incidents_table.get(TinyQuery().id == str(incident_id))
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró la incidencia {incident_id}.",
        )
    return document


def _validate_incident(document: dict) -> Incident:
    """Convert a database document into a validated response model."""
    try:
        return Incident.model_validate(document)
    except ValidationError as error:
        # Do not leak stored content or internal exception details to clients.
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="No se pudo leer la incidencia por un problema en los datos almacenados.",
        ) from error


def _validation_errors(error: ValidationError) -> list[dict[str, str]]:
    """Return client-safe field errors without echoing submitted values."""
    return [
        {
            "field": ".".join(str(part) for part in item["loc"]),
            "message": _validation_message(item["type"], ".".join(str(part) for part in item["loc"])),
        }
        for item in error.errors()
    ]


def _validation_message(error_type: str, field: str) -> str:
    """Translate common Pydantic validation failures into Spanish messages."""
    if error_type == "missing":
        return f"El campo '{field}' es obligatorio."
    if error_type == "string_too_short":
        return f"El campo '{field}' no puede estar vacío."
    if error_type == "enum":
        return f"El valor del campo '{field}' no está permitido."
    if error_type == "extra_forbidden":
        return f"El campo '{field}' no está permitido en esta solicitud."
    return f"El campo '{field}' no tiene un valor válido."


def _raise_input_error(error: ValidationError) -> None:
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={
            "message": "No se pudo validar la incidencia. Revisa los campos indicados.",
            "errors": _validation_errors(error),
        },
    ) from error


def _raise_invalid_json() -> None:
    """Return a field-specific 400 response for malformed request JSON."""
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={
            "message": "No se pudo interpretar el cuerpo de la solicitud.",
            "errors": [
                {
                    "field": "body",
                    "message": "El cuerpo debe contener un objeto JSON válido.",
                }
            ],
        },
    )


@router.post("", response_model=Incident, status_code=status.HTTP_201_CREATED)
async def create_incident(request: Request) -> Incident:
    """Create an incident; FastAPI validates required fields and enum values."""
    try:
        body = await request.json()
        if not isinstance(body, dict):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El cuerpo de la solicitud debe ser un objeto JSON.",
            )
        payload = IncidentCreate.model_validate(body)
        incident = Incident.model_validate(payload.model_dump())
    except ValidationError as error:
        _raise_input_error(error)
    except (ValueError, UnicodeDecodeError):
        _raise_invalid_json()

    with get_incidents_database() as database:
        incidents = database.table("incidents")
        incidents.insert(incident.model_dump(mode="json"))
    return incident


@router.get("", response_model=list[Incident])
def list_incidents(
    status_filter: IncidentStatus | None = Query(default=None, alias="status"),
    origin: IncidentOrigin | None = None,
    branch: str | None = None,
    category: IncidentCategory | None = None,
) -> list[Incident]:
    """List incidents with optional exact-match filters."""
    with get_incidents_database() as database:
        documents = database.table("incidents").all()

    results: list[Incident] = []
    for document in documents:
        incident = _validate_incident(document)
        if status_filter is not None and incident.status is not status_filter:
            continue
        if origin is not None and incident.origin is not origin:
            continue
        if branch is not None and incident.branch != branch:
            continue
        if category is not None and incident.category is not category:
            continue
        results.append(incident)
    return results


@router.get("/summary")
def incident_summary() -> dict[str, object]:
    """Return counts by status, category, origin, and branch, including empty sets."""
    with get_incidents_database() as database:
        documents = database.table("incidents").all()

    incidents = [_validate_incident(document) for document in documents]
    return {
        "total": len(incidents),
        "by_status": _count_values(incidents, "status", IncidentStatus),
        "by_category": _count_values(incidents, "category", IncidentCategory),
        "by_origin": _count_values(incidents, "origin", IncidentOrigin),
        "by_branch": dict(sorted(Counter(incident.branch for incident in incidents).items())),
    }


def _count_values(incidents: list[Incident], attribute: str, enum_type: type[IncidentStatus] | type[IncidentCategory] | type[IncidentOrigin]) -> dict[str, int]:
    """Include zero-count enum values for stable summary response shapes."""
    counts = Counter(getattr(incident, attribute).value for incident in incidents)
    return {value.value: counts.get(value.value, 0) for value in enum_type}


@router.patch("/{incident_id}/status", response_model=Incident)
async def update_incident_status(
    incident_id: UUID,
    request: Request,
) -> Incident:
    """Change only the status when the transition is allowed by the lifecycle."""
    try:
        body = await request.json()
        if not isinstance(body, dict):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El cuerpo de la solicitud debe ser un objeto JSON.",
            )
        payload = IncidentStatusUpdate.model_validate(body)
    except ValidationError as error:
        _raise_input_error(error)
    except (ValueError, UnicodeDecodeError):
        _raise_invalid_json()

    with get_incidents_database() as database:
        incidents = database.table("incidents")
        document = _find_incident(incidents, incident_id)
        current = _validate_incident(document)

        if payload.status not in ALLOWED_TRANSITIONS[current.status]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"No se puede cambiar el estado de '{current.status.value}' "
                    f"a '{payload.status.value}'."
                ),
            )

        updated = current.model_copy(
            update={"status": payload.status, "updated_at": datetime.now(timezone.utc)}
        )
        incidents.update(updated.model_dump(mode="json"), TinyQuery().id == str(incident_id))
    return updated


@router.get("/{incident_id}", response_model=Incident)
def get_incident(incident_id: UUID) -> Incident:
    """Return one incident by UUID."""
    with get_incidents_database() as database:
        document = _find_incident(database.table("incidents"), incident_id)
    return _validate_incident(document)
