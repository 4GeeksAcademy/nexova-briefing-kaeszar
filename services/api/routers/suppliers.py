"""REST endpoints for the supplier directory."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from auth.dependencies import RoleChecker, get_current_user
from auth.models import UserResponse, UserRole

from database import get_database
from models import (
    Supplier,
    SupplierCategory,
    SupplierCountry,
    SupplierInput,
    SupplierRateUpdate,
    SupplierResponse,
    SupplierStatusUpdate,
)

router = APIRouter()


def _supplier_response(document: dict, supplier_id: int) -> SupplierResponse:
    """Validate a persisted TinyDB document and include its document ID."""
    supplier = Supplier.model_validate(document)
    return SupplierResponse.model_validate(
        {**supplier.model_dump(), "id": supplier_id}
    )


def _find_supplier(db, supplier_id: int) -> dict:
    """Return a supplier document or raise a 404 for a missing ID."""
    document = db.get(doc_id=supplier_id)
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Supplier with ID {supplier_id} not found",
        )
    return document


@router.post("/", response_model=SupplierResponse, status_code=status.HTTP_201_CREATED)
def create_supplier(
    supplier_input: SupplierInput,
    _current_user: UserResponse = Depends(get_current_user),
) -> SupplierResponse:
    """Create a supplier after Pydantic validates its complete input."""
    supplier = Supplier.model_validate(supplier_input.model_dump())
    with get_database() as db:
        supplier_id = db.insert(supplier.model_dump(mode="json"))
    return _supplier_response(supplier.model_dump(), supplier_id)


@router.get("/", response_model=list[SupplierResponse])
def list_suppliers(
    country: SupplierCountry | None = None,
    category: SupplierCategory | None = None,
    _current_user: UserResponse = Depends(get_current_user),
) -> list[SupplierResponse]:
    """List suppliers, optionally filtered by country and/or category."""
    with get_database() as db:
        documents = db.all()
        results = []
        for document in documents:
            supplier = Supplier.model_validate(document)
            if country is not None and supplier.country is not country:
                continue
            if category is not None and category not in supplier.categories:
                continue
            results.append(_supplier_response(document, document.doc_id))
        return results


@router.get("/{supplier_id}", response_model=SupplierResponse)
def get_supplier(
    supplier_id: int,
    _current_user: UserResponse = Depends(get_current_user),
) -> SupplierResponse:
    """Return a supplier by TinyDB document ID."""
    with get_database() as db:
        document = _find_supplier(db, supplier_id)
        return _supplier_response(document, supplier_id)


@router.patch("/{supplier_id}/rate", response_model=SupplierResponse)
def update_supplier_rate(
    supplier_id: int,
    rate_update: SupplierRateUpdate,
    _current_user: UserResponse = Depends(get_current_user),
    _perm: None = Depends(RoleChecker(UserRole.MANAGER)),
) -> SupplierResponse:
    """Update a positive monthly rate and record the current UTC timestamp."""
    with get_database() as db:
        document = _find_supplier(db, supplier_id)
        supplier = Supplier.model_validate(document)
        updated = supplier.model_copy(
            update={
                "monthly_rate": rate_update.monthly_rate,
                "updated_at": datetime.now(timezone.utc),
            }
        )
        db.update(updated.model_dump(mode="json"), doc_ids=[supplier_id])
        return _supplier_response(updated.model_dump(), supplier_id)


@router.patch("/{supplier_id}/status", response_model=SupplierResponse)
def update_supplier_status(
    supplier_id: int,
    status_update: SupplierStatusUpdate,
    _current_user: UserResponse = Depends(get_current_user),
    _perm: None = Depends(RoleChecker(UserRole.MANAGER)),
) -> SupplierResponse:
    """Activate or suspend a supplier without deleting its record."""
    with get_database() as db:
        document = _find_supplier(db, supplier_id)
        supplier = Supplier.model_validate(document)
        updated = supplier.model_copy(update={"status": status_update.status})
        db.update(updated.model_dump(mode="json"), doc_ids=[supplier_id])
        return _supplier_response(updated.model_dump(), supplier_id)


@router.delete("/{supplier_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_supplier(
    supplier_id: int,
    _current_user: UserResponse = Depends(get_current_user),
    _perm: None = Depends(RoleChecker(UserRole.ADMIN)),
) -> None:
    """Delete a supplier by ID, returning 404 if it does not exist."""
    with get_database() as db:
        _find_supplier(db, supplier_id)
        db.remove(doc_ids=[supplier_id])

