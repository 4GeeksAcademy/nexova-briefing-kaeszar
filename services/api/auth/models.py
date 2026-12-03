"""Pydantic schemas for users, profiles, and authentication tokens."""

from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserRole(str, Enum):
    """Allowed user roles — only these three values are accepted."""

    ADMIN = "admin"
    MANAGER = "manager"
    USER = "user"


class User(BaseModel):
    """Internal representation of a persisted user (TinyDB document)."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., min_length=1, description="Login email")
    hashed_password: str = Field(..., description="bcrypt hash of the password")
    is_active: bool = True
    role: UserRole = UserRole.USER
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc),
    )


# ── Request / Response schemas ───────────────────────────────────────────────


class UserCreate(BaseModel):
    """Payload for registering a new user."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., min_length=1, description="Login email")
    password: str = Field(..., min_length=8, description="Raw password (min 8 chars)")
    role: UserRole = UserRole.USER

    # Optional initial profile fields — rich in a single POST.
    name: Optional[str] = Field(default=None, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    address: Optional[str] = Field(default=None, max_length=250)


class UserUpdate(BaseModel):
    """Payload for updating a user's credential fields."""

    model_config = ConfigDict(extra="forbid")

    email: Optional[str] = Field(default=None, min_length=1)
    password: Optional[str] = Field(default=None, min_length=8)
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None


class UserResponse(BaseModel):
    """Public representation of a user — never exposes hashed_password."""

    model_config = ConfigDict(from_attributes=True)

    id: int = Field(..., description="TinyDB document ID (user_uuid)")
    email: str
    is_active: bool
    role: UserRole
    created_at: datetime


# ── Profile schemas ──────────────────────────────────────────────────────────


class Profile(BaseModel):
    """Internal representation of a persisted profile (TinyDB document)."""

    model_config = ConfigDict(extra="forbid")

    user_id: int = Field(..., description="FK to User.doc_id")
    name: Optional[str] = Field(default=None, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    address: Optional[str] = Field(default=None, max_length=250)


class ProfileResponse(BaseModel):
    """Public representation of a profile."""

    id: int
    user_id: int
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None


class ProfileUpdate(BaseModel):
    """Payload for creating or updating a profile."""

    model_config = ConfigDict(extra="forbid")

    name: Optional[str] = Field(default=None, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    address: Optional[str] = Field(default=None, max_length=250)


# ── Auth schemas ─────────────────────────────────────────────────────────────


class LoginRequest(BaseModel):
    """Login credentials payload."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class Token(BaseModel):
    """JWT access token returned on successful login."""

    access_token: str
    token_type: str = "bearer"


class UserWithProfile(UserResponse):
    """User response enriched with the linked profile data."""

    profile: Optional[ProfileResponse] = None