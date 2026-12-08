"""Environment-backed settings for the API process."""

import os
from dataclasses import dataclass

from dotenv import load_dotenv

# Expose .env variables so they are available even when not sourced by the shell.
load_dotenv()


def _required_secret_key() -> str:
    secret_key = os.getenv("SECRET_KEY", "").strip()
    if not secret_key:
        raise RuntimeError("SECRET_KEY must be configured and non-empty")
    return secret_key


def _int_or_default(key: str, default: int) -> int:
    raw = os.getenv(key)
    if raw is None:
        return default
    try:
        return int(raw.strip())
    except ValueError:
        return default


def _cors_list() -> list[str]:
    raw = os.getenv("CORS_ORIGINS")
    if raw is None:
        return ["http://localhost:3000", "http://localhost:3001"]
    return [o.strip() for o in raw.split(",") if o.strip()]


@dataclass(frozen=True)
class Settings:
    cors_origins: list[str]
    secret_key: str
    access_token_expire_minutes: int


settings = Settings(
    cors_origins=_cors_list(),
    secret_key=_required_secret_key(),
    access_token_expire_minutes=_int_or_default("ACCESS_TOKEN_EXPIRE_MINUTES", 60),
)