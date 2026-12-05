"""TinyDB initialisation for the auth sub-system — users and profiles."""

import os
from pathlib import Path

import tinydb


def get_database_path() -> Path:
    """Return the configured TinyDB path for auth data, defaulting beside this module."""
    configured = os.getenv("AUTH_DB_PATH")
    if configured:
        return Path(configured).expanduser().resolve()
    return Path(__file__).resolve().parent.parent / "auth.json"


def get_users_table() -> tinydb.table.Table:
    """Return the ``users`` table (created on first access)."""
    db_path = get_database_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    db = tinydb.TinyDB(db_path)
    return db.table("users")


def get_profiles_table() -> tinydb.table.Table:
    """Return the ``profiles`` table (created on first access)."""
    db_path = get_database_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    db = tinydb.TinyDB(db_path)
    return db.table("profiles")