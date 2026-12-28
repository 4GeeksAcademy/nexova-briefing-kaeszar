"""Inventory product and stock movement endpoints."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlmodel import Session, select

from auth.dependencies import get_current_user
from auth.models import UserResponse
from database import get_db
from inventory_models import Product, StockEntry, StockExit
from schemas import (
    InventoryOrderResponse,
    ProductCreate,
    ProductResponse,
    StockEntryCreate,
    StockEntryResponse,
    StockExitCreate,
    StockExitResponse,
)

router = APIRouter(prefix="/inventory", tags=["Inventory"])


def _current_stock(session: Session, product_id: int) -> int:
    """Calculate a product's stock from its immutable movement records."""
    inbound = session.exec(
        select(func.coalesce(func.sum(StockEntry.quantity), 0)).where(
            StockEntry.product_id == product_id
        )
    ).one()
    outbound = session.exec(
        select(func.coalesce(func.sum(StockExit.quantity), 0)).where(
            StockExit.product_id == product_id
        )
    ).one()
    return int(inbound - outbound)


def _product_response(session: Session, product: Product) -> ProductResponse:
    """Convert a product ORM row into its public response schema."""
    return ProductResponse(
        id=product.id,
        name=product.name,
        sku=product.sku,
        current_stock=_current_stock(session, product.id),
    )


@router.get("/products", response_model=list[ProductResponse])
def list_products(session: Session = Depends(get_db)) -> list[ProductResponse]:
    """List products with stock derived from their movement history."""
    products = session.exec(select(Product).order_by(Product.id)).all()
    return [_product_response(session, product) for product in products]


@router.post(
    "/products",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_product(
    payload: ProductCreate,
    session: Session = Depends(get_db),
    current_user: UserResponse = Depends(get_current_user),
) -> ProductResponse:
    """Create a product; authentication is required for inventory writes."""
    del current_user  # The user is authenticated; product creation has no user FK/audit field.
    existing = session.exec(select(Product).where(Product.sku == payload.sku)).first()
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="SKU already exists")

    product = Product(name=payload.name, sku=payload.sku)
    session.add(product)
    session.commit()
    session.refresh(product)
    return _product_response(session, product)


@router.get("/products/{id}", response_model=ProductResponse)
def get_product(id: int, session: Session = Depends(get_db)) -> ProductResponse:
    """Get one product with its derived current stock."""
    product = session.get(Product, id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return _product_response(session, product)


@router.post(
    "/orders/inbound",
    response_model=StockEntryResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_inbound_order(
    payload: StockEntryCreate,
    session: Session = Depends(get_db),
    current_user: UserResponse = Depends(get_current_user),
) -> StockEntryResponse:
    """Record an inbound movement attributed to the authenticated TinyDB user."""
    if session.get(Product, payload.product_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    movement = StockEntry(
        product_id=payload.product_id,
        quantity=payload.quantity,
        created_at=datetime.now(timezone.utc),
        user_uuid=str(current_user.id),
    )
    session.add(movement)
    session.commit()
    session.refresh(movement)
    return StockEntryResponse.model_validate(movement, from_attributes=True)


@router.post(
    "/orders/outbound",
    response_model=StockExitResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_outbound_order(
    payload: StockExitCreate,
    session: Session = Depends(get_db),
    current_user: UserResponse = Depends(get_current_user),
) -> StockExitResponse:
    """Record an outbound movement only when sufficient stock is available."""
    product = session.exec(
        select(Product)
        .where(Product.id == payload.product_id)
        .with_for_update()
    ).first()
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    available_stock = _current_stock(session, payload.product_id)
    if payload.quantity > available_stock:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Outbound order rejected: requested quantity exceeds available stock "
                f"({available_stock} available)."
            ),
        )

    movement = StockExit(
        product_id=payload.product_id,
        quantity=payload.quantity,
        created_at=datetime.now(timezone.utc),
        user_uuid=str(current_user.id),
    )
    session.add(movement)
    session.commit()
    session.refresh(movement)
    return StockExitResponse.model_validate(movement, from_attributes=True)


@router.get("/orders", response_model=list[InventoryOrderResponse])
def list_orders(session: Session = Depends(get_db)) -> list[InventoryOrderResponse]:
    """List all stock movements with product details and creator TinyDB ID."""
    inbound = session.exec(
        select(StockEntry, Product)
        .join(Product, StockEntry.product_id == Product.id)
        .order_by(StockEntry.created_at.desc())
    ).all()
    outbound = session.exec(
        select(StockExit, Product)
        .join(Product, StockExit.product_id == Product.id)
        .order_by(StockExit.created_at.desc())
    ).all()

    orders = [
        InventoryOrderResponse(
            id=movement.id,
            order_type="inbound",
            product_id=product.id,
            product_name=product.name,
            sku=product.sku,
            quantity=movement.quantity,
            created_at=movement.created_at,
            user_uuid=movement.user_uuid,
        )
        for movement, product in inbound
    ]
    orders.extend(
        InventoryOrderResponse(
            id=movement.id,
            order_type="outbound",
            product_id=product.id,
            product_name=product.name,
            sku=product.sku,
            quantity=movement.quantity,
            created_at=movement.created_at,
            user_uuid=movement.user_uuid,
        )
        for movement, product in outbound
    )
    return sorted(orders, key=lambda order: order.created_at, reverse=True)
