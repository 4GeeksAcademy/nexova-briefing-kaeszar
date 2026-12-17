"""TinyDB initialization for the supplier directory."""

import os
from pathlib import Path

import tinydb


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
