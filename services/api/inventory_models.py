"""SQLModel tables for inventory products and stock movements."""

from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


class Product(SQLModel, table=True):
    """A product tracked by the inventory system."""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(min_length=1, index=True)
    sku: str = Field(min_length=1, unique=True, index=True)


class StockEntry(SQLModel, table=True):
    """An auditable stock-in movement for one product."""

    id: int | None = Field(default=None, primary_key=True)
    product_id: int = Field(foreign_key="product.id", index=True)
    quantity: int = Field(gt=0)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    user_uuid: str = Field(min_length=1, index=True)


class StockExit(SQLModel, table=True):
    """An auditable stock-out movement for one product."""

    id: int | None = Field(default=None, primary_key=True)
    product_id: int = Field(foreign_key="product.id", index=True)
    quantity: int = Field(gt=0)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    user_uuid: str = Field(min_length=1, index=True)