"""Consistent, client-safe error responses for the FastAPI application."""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)


_VALIDATION_MESSAGES = {
    "missing": "Este campo es obligatorio.",
    "string_too_short": "El texto no puede estar vacío.",
    "string_too_long": "El texto supera la longitud permitida.",
    "enum": "El valor no está entre las opciones permitidas.",
    "greater_than": "El valor debe ser mayor que el mínimo permitido.",
    "greater_than_equal": "El valor es menor que el mínimo permitido.",
    "less_than": "El valor debe ser menor que el máximo permitido.",
    "less_than_equal": "El valor supera el máximo permitido.",
    "int_parsing": "El valor debe ser un número entero válido.",
    "float_parsing": "El valor debe ser un número válido.",
    "bool_parsing": "El valor debe ser verdadero o falso.",
    "datetime_parsing": "La fecha y hora no tienen un formato válido.",
    "date_from_datetime_parsing": "La fecha no tiene un formato válido.",
    "uuid_parsing": "El identificador no tiene un formato válido.",
    "extra_forbidden": "Este campo no está permitido.",
    "json_invalid": "El cuerpo de la solicitud no contiene JSON válido.",
    "model_attributes_type": "El cuerpo debe ser un objeto JSON.",
    "model_type": "El cuerpo debe ser un objeto JSON.",
}


def _field_name(location: tuple[Any, ...] | list[Any]) -> str:
    """Format a Pydantic location as a safe, user-facing field path."""
    parts = [str(part) for part in location if part not in {"body", "query", "path", "header", "cookie"}]
    if parts:
        return ".".join(parts)
    if location and location[0] == "query":
        return "query"
    if location and location[0] == "path":
        return "path"
    return "body"


def _validation_response(errors: list[dict[str, Any]]) -> JSONResponse:
    """Build a validation response without echoing values or Pydantic internals."""
    safe_errors = [
        {
            "field": _field_name(error.get("loc", ())),
            "message": _VALIDATION_MESSAGES.get(
                error.get("type", ""), "El valor no es válido."
            ),
        }
        for error in errors
    ]
    return JSONResponse(
        status_code=422,
        content={
            "detail": {
                "message": "La solicitud contiene datos no válidos.",
                "errors": safe_errors,
            }
        },
    )


def register_error_handlers(app: FastAPI) -> None:
    """Install application-wide validation and unexpected-error handlers."""

    @app.exception_handler(RequestValidationError)
    async def handle_request_validation_error(
        request: Request, exception: RequestValidationError
    ) -> JSONResponse:
        del request  # The response intentionally does not expose request data.
        return _validation_response(exception.errors())

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(
        request: Request, exception: StarletteHTTPException
    ) -> JSONResponse:
        del request
        detail = exception.detail
        if isinstance(detail, dict) and isinstance(detail.get("message"), str):
            safe_detail = detail
        elif isinstance(detail, str):
            safe_detail = {"message": detail, "errors": []}
        else:
            safe_detail = {
                "message": "No se pudo completar la solicitud.",
                "errors": [],
            }
        return JSONResponse(
            status_code=exception.status_code,
            content={"detail": safe_detail},
            headers=exception.headers,
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exception: Exception) -> JSONResponse:
        # Keep diagnostic details in server logs only; never return exception text or tracebacks.
        route = request.scope.get("route")
        route_path = getattr(route, "path", "unknown")
        logger.exception("Unhandled API exception for %s %s", request.method, route_path)
        return JSONResponse(
            status_code=500,
            content={
                "detail": {
                    "message": "Ha ocurrido un error interno. Inténtalo de nuevo más tarde.",
                    "errors": [],
                }
            },
        )
