"""Load the legacy customer incident CSV into the API's TinyDB incident store.

The loader reuses the shared CSV validator, validates transformed data against
 the API's Incident model, and records the source ticket ID for idempotency.
"""

from __future__ import annotations

import argparse
import csv
import sys
from collections import Counter
from datetime import date, datetime, time, timezone
from pathlib import Path
from typing import TextIO
from uuid import NAMESPACE_URL, uuid5

from pydantic import ValidationError
from tinydb import Query, TinyDB

ROOT = Path(__file__).resolve().parents[1]
SHARED_PYTHON = ROOT / "packages" / "shared" / "python"
API_DIRECTORY = ROOT / "services" / "api"
sys.path.insert(0, str(SHARED_PYTHON))
sys.path.insert(0, str(API_DIRECTORY))

from models import Incident, IncidentCategory, IncidentOrigin, IncidentStatus  # noqa: E402
from nexova_incidents import validate_record  # noqa: E402
from nexova_incidents.analyzer import EXPECTED_FIELDS  # noqa: E402

DEFAULT_CSV = ROOT / "incidents-nexova.csv"
DEFAULT_DATABASE = API_DIRECTORY / "incidents.json"
INCIDENTS_TABLE = "incidents"

STATUS_MAP = {
    "OPEN": IncidentStatus.OPEN,
    "CLOSED": IncidentStatus.RESOLVED,
    "DISCARDED": IncidentStatus.DISCARDED,
}
CATEGORY_MAP = {category.value: category for category in IncidentCategory}
TITLE_MAX_LENGTH = 80


def _parse_created_at(value: str) -> datetime:
    """Convert the CSV's YYYY-MM-DD date into a UTC midnight timestamp."""
    parsed_date = date.fromisoformat(value.strip())
    return datetime.combine(parsed_date, time.min, tzinfo=timezone.utc)


def _model_error_reasons(error: ValidationError) -> list[str]:
    """Return safe field-level error labels without echoing source values."""
    return [
        f"invalid_model_field:{'.'.join(str(part) for part in issue['loc'])}"
        for issue in error.errors()
    ]


def _transformed_incident(record: dict[str | None, str | list[str] | None]) -> Incident:
    """Map a validated legacy CSV row to the current incident schema."""
    description = str(record["description"]).strip()
    category_value = str(record["category"]).strip()
    status_value = str(record["status"]).strip()

    source_ticket_id = str(record["ticket_id"]).strip()
    return Incident(
        id=uuid5(NAMESPACE_URL, f"nexova-legacy-incident:{source_ticket_id}"),
        title=description[:TITLE_MAX_LENGTH].rstrip(),
        description=description,
        category=CATEGORY_MAP[category_value],
        status=STATUS_MAP[status_value],
        origin=IncidentOrigin.CUSTOMER,
        branch="central",
        created_at=_parse_created_at(str(record["date"])),
    )


def _load_csv_rows(csv_file: TextIO) -> tuple[list[dict[str | None, str | list[str] | None]], list[dict[str, object]]]:
    """Read and validate rows, retaining invalid row numbers and safe reasons."""
    reader = csv.DictReader(csv_file)
    if not reader.fieldnames:
        raise ValueError("El CSV está vacío o no contiene encabezados.")
    if len(reader.fieldnames) != len(set(reader.fieldnames)):
        raise ValueError("El CSV contiene encabezados duplicados.")

    missing_headers = [field for field in EXPECTED_FIELDS if field not in reader.fieldnames]
    if missing_headers:
        raise ValueError("Faltan columnas requeridas: " + ", ".join(missing_headers))

    valid_rows: list[dict[str | None, str | list[str] | None]] = []
    invalid_rows: list[dict[str, object]] = []
    for row_number, record in enumerate(reader, start=2):
        issues = validate_record(record)
        if issues:
            invalid_rows.append({"row_number": row_number, "reasons": issues})
            continue
        valid_rows.append(record)

    return valid_rows, invalid_rows


def seed_incidents(csv_path: Path = DEFAULT_CSV, database_path: Path = DEFAULT_DATABASE) -> dict[str, object]:
    """Validate, transform, and idempotently insert legacy incident records."""
    if not csv_path.is_file():
        raise ValueError("El archivo CSV indicado no existe o no es un archivo regular.")
    if csv_path.resolve() == database_path.resolve():
        raise ValueError("El archivo CSV de entrada y la base de datos deben ser distintos.")

    with csv_path.open("r", encoding="utf-8-sig", newline="") as csv_file:
        valid_rows, invalid_rows = _load_csv_rows(csv_file)

    inserted = 0
    duplicates = 0
    invalid_reasons: Counter[str] = Counter()
    incident_table_query = Query()

    database_path.parent.mkdir(parents=True, exist_ok=True)
    with TinyDB(database_path) as database:
        incidents = database.table(INCIDENTS_TABLE)
        for invalid_row in invalid_rows:
            invalid_reasons.update(invalid_row["reasons"])

        for record in valid_rows:
            source_ticket_id = str(record["ticket_id"]).strip()
            generated_id = str(
                uuid5(NAMESPACE_URL, f"nexova-legacy-incident:{source_ticket_id}")
            )
            if incidents.contains(incident_table_query.id == generated_id):
                duplicates += 1
                continue

            try:
                incident = _transformed_incident(record)
            except (ValidationError, ValueError, KeyError) as error:
                reasons = (
                    _model_error_reasons(error)
                    if isinstance(error, ValidationError)
                    else ["invalid_transformation"]
                )
                invalid_rows.append(
                    {"row_number": "transformed", "ticket_id": source_ticket_id, "reasons": reasons}
                )
                invalid_reasons.update(reasons)
                continue

            document = incident.model_dump(mode="json")
            incidents.insert(document)
            inserted += 1

    return {
        "total_rows": len(valid_rows) + len([row for row in invalid_rows if isinstance(row["row_number"], int)]),
        "inserted": inserted,
        "duplicates": duplicates,
        "invalid_rows": invalid_rows,
        "invalid_reasons": dict(sorted(invalid_reasons.items())),
    }


def main() -> int:
    """Run the seed with configurable CSV and TinyDB paths."""
    parser = argparse.ArgumentParser(description="Carga incidencias históricas desde CSV.")
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV, help="Ruta al histórico CSV")
    parser.add_argument("--db", type=Path, default=DEFAULT_DATABASE, help="Ruta a la base TinyDB de incidencias")
    args = parser.parse_args()

    try:
        result = seed_incidents(args.csv, args.db)
    except (OSError, UnicodeError, csv.Error, ValueError):
        print(
            "No se pudo cargar el histórico de incidencias. Comprueba el CSV, las rutas y los permisos.",
            file=sys.stderr,
        )
        return 1

    print(
        "Seed de incidencias: "
        f"{result['inserted']} insertadas, "
        f"{result['duplicates']} duplicadas omitidas, "
        f"{len(result['invalid_rows'])} inválidas omitidas."
    )
    for invalid in result["invalid_rows"]:
        row_label = invalid["row_number"]
        print(f"Fila {row_label}: {', '.join(invalid['reasons'])}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
