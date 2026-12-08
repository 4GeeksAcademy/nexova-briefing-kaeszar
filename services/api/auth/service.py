"""CRUD service for users and profiles backed by TinyDB."""

from datetime import datetime, timezone
from typing import Optional

from tinydb import Query

from auth.database import get_profiles_table, get_users_table
from auth.hashing import hash_password
from auth.models import (
    Profile,
    ProfileResponse,
    User,
    UserCreate,
    UserResponse,
    UserRole,
    UserUpdate,
)


# ── User helpers ─────────────────────────────────────────────────────────────


def _user_to_response(doc: dict, doc_id: int) -> UserResponse:
    """Convert a stored TinyDB document + its ID into a safe response."""
    user = User.model_validate(doc)
    return UserResponse(id=doc_id, **user.model_dump())


def _profile_to_response(doc: dict, doc_id: int) -> ProfileResponse:
    """Convert a stored profile document + its ID into a response."""
    return ProfileResponse(id=doc_id, **doc)


# ── User CRUD ────────────────────────────────────────────────────────────────


def create_user(payload: UserCreate) -> UserResponse:
    """Create a user (with hashed password) and a linked profile.

    Returns the created user (response-safe).  Raises ``ValueError`` if the
    email is already taken.
    """
    users = get_users_table()
    profiles = get_profiles_table()
    EmailQuery = Query()

    # Uniqueness check.
    if users.get(EmailQuery.email == payload.email):
        raise ValueError(f"Email '{payload.email}' is already registered.")

    # Build & persist the user document.
    now = datetime.now(timezone.utc)
    user = User(
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role=payload.role or UserRole.USER,
        is_active=True,
        created_at=now,
    )
    user_doc_id = users.insert(user.model_dump(mode="json"))

    profile = Profile(
        user_id=user_doc_id,
        name=payload.name,
        phone=payload.phone,
        address=payload.address,
    )
    profiles.insert(profile.model_dump(mode="json"))

    return _user_to_response(user.model_dump(), user_doc_id)


def get_user(user_id: int) -> Optional[UserResponse]:
    """Return a user by TinyDB document ID, or ``None``."""
    users = get_users_table()
    doc = users.get(doc_id=user_id)
    if doc is None:
        return None
    return _user_to_response(doc, user_id)


def get_user_by_email(email: str) -> Optional[dict]:
    """Return the **raw stored document** for the given email, or ``None``.

    This is deliberately *not* a ``UserResponse`` so that the auth layer can
    read the hashed password for verification.  The returned dict includes the
    document ``.doc_id`` attached by TinyDB.
    """
    users = get_users_table()
    EmailQuery = Query()
    results = users.search(EmailQuery.email == email)
    if not results:
        return None
    return results[0]


def list_users() -> list[UserResponse]:
    """Return every registered user."""
    users = get_users_table()
    return [_user_to_response(doc, doc.doc_id) for doc in users.all()]


def update_user(user_id: int, payload: UserUpdate) -> Optional[UserResponse]:
    """Update credential fields for the given user.

    Only the fields explicitly set in *payload* are changed.  If *password* is
    provided it is re-hashed before storage.  Returns the updated user or
    ``None`` if the user does not exist.
    """
    users = get_users_table()
    doc = users.get(doc_id=user_id)
    if doc is None:
        return None

    # Build the mutation dict with only the supplied fields.
    mutation: dict = {}
    if payload.email is not None:
        # Uniqueness check for the new email.
        EmailQuery = Query()
        existing = users.get(EmailQuery.email == payload.email)
        if existing is not None and existing.doc_id != user_id:
            raise ValueError(f"Email '{payload.email}' is already in use.")
        mutation["email"] = payload.email
    if payload.password is not None:
        mutation["hashed_password"] = hash_password(payload.password)
    if payload.role is not None:
        mutation["role"] = payload.role.value
    if payload.is_active is not None:
        mutation["is_active"] = payload.is_active

    if mutation:
        users.update(mutation, doc_ids=[user_id])

    return _user_to_response({**doc, **mutation}, user_id)


def delete_user(user_id: int) -> bool:
    """Delete a user **and** its linked profile.

    Returns ``True`` if the user was found and removed, ``False`` otherwise.
    """
    users = get_users_table()
    profiles = get_profiles_table()

    doc = users.get(doc_id=user_id)
    if doc is None:
        return False

    users.remove(doc_ids=[user_id])

    # Remove the linked profile, if any.
    ProfileQuery = Query()
    profiles.remove(ProfileQuery.user_id == user_id)

    return True


# ── Profile helpers (shared with other auth modules) ─────────────────────────


def create_missing_profiles() -> None:
    """Create empty profiles for existing users that do not have one."""
    users = get_users_table()
    profiles = get_profiles_table()
    existing_user_ids = {profile["user_id"] for profile in profiles.all()}
    for user in users.all():
        if user.doc_id not in existing_user_ids:
            profile = Profile(user_id=user.doc_id)
            profiles.insert(profile.model_dump(mode="json"))


def get_profile_by_user_id(user_id: int) -> Optional[ProfileResponse]:
    """Return the profile linked to *user_id*, or ``None``."""
    profiles = get_profiles_table()
    ProfileQuery = Query()
    results = profiles.search(ProfileQuery.user_id == user_id)
    if not results:
        return None
    doc = results[0]
    return _profile_to_response(doc, doc.doc_id)


def upsert_profile(
    user_id: int, name: Optional[str], phone: Optional[str], address: Optional[str]
) -> ProfileResponse:
    """Create or update the profile for *user_id*.

    Returns the persisted profile.
    """
    profiles = get_profiles_table()
    ProfileQuery = Query()

    existing = profiles.get(ProfileQuery.user_id == user_id)
    data = {"user_id": user_id, "name": name, "phone": phone, "address": address}
    if existing is None:
        doc_id = profiles.insert(data)
        return _profile_to_response(data, doc_id)
    else:
        profiles.update(data, doc_ids=[existing.doc_id])
        return _profile_to_response(data, existing.doc_id)