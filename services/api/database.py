"""TinyDB initialization for the supplier directory."""

import os
from pathlib import Path
from typing import Generator

import tinydb
from sqlmodel import Session, create_engine


def _get_supabase_database_url() -> str:
    """Return the PostgreSQL URL used by the SQLModel engine."""
    database_url = os.getenv("SUPABASE_DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError("SUPABASE_DATABASE_URL must be configured and non-empty")
    if database_url.startswith("postgresql://"):
        database_url = database_url.replace(
            "postgresql://", "postgresql+psycopg://", 1
        )
    return database_url


engine = create_engine(_get_supabase_database_url(), pool_pre_ping=True)


def get_db() -> Generator[Session, None, None]:
    """Yield a SQLModel session scoped to one request."""
    with Session(engine) as session:
        yield session


def get_database_path() -> Path:
    """Return the configured TinyDB file, defaulting beside this module."""
    configured_path = os.getenv("SUPPLIERS_DB_PATH")
    if configured_path:
        return Path(configured_path).expanduser().resolve()
    return Path(__file__).with_name("suppliers.json")


def get_database() -> tinydb.TinyDB:
    """Open and return the TinyDB supplier database."""
    db_path = get_database_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    return tinydb.TinyDB(db_path)


def get_incidents_database_path() -> Path:
    """Return the incident TinyDB path, independently configurable from suppliers."""
    configured_path = os.getenv("INCIDENTS_DB_PATH")
    if configured_path:
        return Path(configured_path).expanduser().resolve()
    return Path(__file__).with_name("incidents.json")


def get_incidents_database() -> tinydb.TinyDB:
    """Open and return the TinyDB database used by the incident manager."""
    db_path = get_incidents_database_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    return tinydb.TinyDB(db_path)
