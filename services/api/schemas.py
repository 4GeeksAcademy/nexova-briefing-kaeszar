"""Pydantic request and response schemas for inventory endpoints."""

from datetime import datetime
from typing import Literal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


NonEmptyText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
PositiveQuantity = Annotated[int, Field(gt=0)]


class ProductCreate(BaseModel):
    """Fields accepted when creating a product."""

    model_config = ConfigDict(extra="forbid")

    name: NonEmptyText
    sku: NonEmptyText


class ProductResponse(BaseModel):
    """Product data with stock calculated from its movement history."""

    id: int
    name: str
    sku: str
    current_stock: int


class StockEntryCreate(BaseModel):
    """Fields accepted for an incoming stock movement."""

    model_config = ConfigDict(extra="forbid")

    product_id: int
    quantity: PositiveQuantity


class StockEntryResponse(BaseModel):
    """Persisted incoming movement and its audit information."""

    id: int
    product_id: int
    quantity: int
    created_at: datetime
    user_uuid: str


class StockExitCreate(BaseModel):
    """Fields accepted for an outgoing stock movement."""

    model_config = ConfigDict(extra="forbid")

    product_id: int
    quantity: PositiveQuantity


class StockExitResponse(BaseModel):
    """Persisted outgoing movement and its audit information."""

    id: int
    product_id: int
    quantity: int
    created_at: datetime
    user_uuid: str


class InventoryOrderResponse(BaseModel):
    """Unified response for inbound and outbound stock movements."""

    id: int
    order_type: Literal["inbound", "outbound"]
    product_id: int
    product_name: str
    sku: str
    quantity: int
    created_at: datetime
    user_uuid: str