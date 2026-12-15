"""Pydantic models for the Nexova supplier directory."""

from datetime import date, datetime, timezone
from enum import Enum
from typing import Annotated
from uuid import UUID, uuid4

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)


class SupplierCountry(str, Enum):
    SPAIN = "Spain"
    USA = "USA"


class SupplierCategory(str, Enum):
    JOB_BOARDS = "job_boards"
    ATS_SOFTWARE = "ats_software"
    ASSESSMENT_TOOLS = "assessment_tools"
    TRAINING_PLATFORMS = "training_platforms"
    PAYROLL_AND_HR_SOFTWARE = "payroll_and_hr_software"
    VIDEO_INTERVIEW = "video_interview"
    BACKGROUND_CHECK = "background_check"
    OFFICE_AND_FACILITIES = "office_and_facilities"
    IT_AND_SOFTWARE_LICENSES = "it_and_software_licenses"


class SupplierStatus(str, Enum):
    ACTIVE = "active"
    SUSPENDED = "suspended"


class SupplierCurrency(str, Enum):
    EUR = "EUR"
    USD = "USD"


PositiveRate = Annotated[float, Field(gt=0)]


class SupplierInput(BaseModel):
    """Client-supplied supplier data; system-managed timestamps are excluded."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, description="Commercial name of the supplier")
    country: SupplierCountry
    categories: list[SupplierCategory] = Field(min_length=1)
    monthly_rate: PositiveRate
    currency: SupplierCurrency
    status: SupplierStatus
    contract_renewal_date: str | None = Field(
        default=None,
        pattern=r"^\d{4}-\d{2}-\d{2}$",
        description="Optional renewal date in YYYY-MM-DD format",
    )
    contact_email: str | None = None
    notes: str | None = None

    @field_validator("contract_renewal_date")
    @classmethod
    def validate_renewal_date(cls, value: str | None) -> str | None:
        if value is not None:
            # The pattern enforces representation; this also rejects impossible dates.
            date.fromisoformat(value)
        return value

    @model_validator(mode="after")
    def validate_currency_for_country(self) -> "SupplierInput":
        expected_currency = (
            SupplierCurrency.EUR
            if self.country is SupplierCountry.SPAIN
            else SupplierCurrency.USD
        )
        if self.currency is not expected_currency:
            raise ValueError(
                f"country {self.country.value} requires currency "
                f"{expected_currency.value}"
            )
        return self


class Supplier(SupplierInput):
    """Persisted/response supplier, including its system-managed update time."""

    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        description="System-generated timestamp of the latest rate update",
    )


class SupplierResponse(Supplier):
    """Supplier representation returned by the API, including TinyDB ID."""

    id: int


class SupplierRateUpdate(BaseModel):
    """Input payload for changing a supplier's monthly rate."""

    model_config = ConfigDict(extra="forbid")

    monthly_rate: PositiveRate


class SupplierStatusUpdate(BaseModel):
    """Input payload for activating or suspending a supplier."""

    model_config = ConfigDict(extra="forbid")

    status: SupplierStatus


class IncidentCategory(str, Enum):
    """Incident categories accepted by the historical incident dataset."""

    ACCESS = "ACCESS"
    BILLING = "BILLING"
    COMPLAINT = "COMPLAINT"
    HR_QUERY = "HR_QUERY"
    TECHNICAL = "TECHNICAL"


class IncidentStatus(str, Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    DISCARDED = "discarded"


class IncidentOrigin(str, Enum):
    CUSTOMER = "customer"
    BRANCH = "branch"
    INTERNAL = "internal"


NonEmptyText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class IncidentFields(BaseModel):
    """Fields supplied when creating an incident, with domain constraints."""

    model_config = ConfigDict(extra="forbid")

    title: NonEmptyText
    description: NonEmptyText
    category: IncidentCategory
    status: IncidentStatus = IncidentStatus.OPEN
    origin: IncidentOrigin
    branch: NonEmptyText = Field(
        description="Reporting/managing office; use 'central' when no branch applies"
    )


class IncidentCreate(IncidentFields):
    """Client input for an incident; IDs and timestamps remain system-managed."""


class IncidentStatusUpdate(BaseModel):
    """Input payload for changing only an incident's lifecycle status."""

    model_config = ConfigDict(extra="forbid")

    status: IncidentStatus


class Incident(IncidentFields):
    """Incident record with a generated identifier and UTC audit timestamps."""

    id: UUID = Field(default_factory=uuid4)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    @field_validator("created_at", "updated_at")
    @classmethod
    def require_timezone_aware_timestamps(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Incident timestamps must include a timezone")
        return value
