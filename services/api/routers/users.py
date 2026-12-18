"""REST endpoints for user management (credentials only — email & password)."""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from auth.dependencies import RoleChecker, get_current_user
from auth.models import UserCreate, UserResponse, UserRole, UserUpdate
from auth.service import (
    create_user,
    delete_user,
    get_profile_by_user_id,
    list_users,
    update_user,
)
from auth.service import get_user as get_user_by_id

router = APIRouter()


@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserCreate) -> UserResponse:
    """Register a new user with hashed password and optional initial profile.

    The password is **never** stored or returned in plain text.
    Public registrations are restricted to the ``user`` role.
    """
    if payload.role != UserRole.USER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )
    try:
        return create_user(payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo registrar la cuenta porque el email ya está en uso.",
        ) from exc


@router.get("/", response_model=List[UserResponse])
def get_users(_permission: None = Depends(RoleChecker(UserRole.ADMIN))) -> List[UserResponse]:
    """List all registered users. Requires admin access."""
    return list_users()


@router.get("/{user_id}", response_model=UserResponse)
def get_user(
    user_id: int,
    current_user: UserResponse = Depends(get_current_user),
) -> UserResponse:
    """Return a user by ID to the account owner or an admin."""
    if current_user.id != user_id and current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )
    user = get_user_by_id(user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    return user


@router.put("/{user_id}", response_model=UserResponse)
def update_user_credentials(
    user_id: int,
    payload: UserUpdate,
    current_user: UserResponse = Depends(get_current_user),
) -> UserResponse:
    """Update credential fields.

    Only the **own user** or an **admin** may update a profile.
    - Non-admin callers cannot change ``role`` (silently ignored).
    - Admin callers may change any field including ``role``.
    """
    # Authorisation: self or admin.
    if current_user.id != user_id and current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )

    # Non-admin users cannot escalate their role.
    if current_user.role != UserRole.ADMIN:
        # Strip role from the update payload.
        payload.role = None

    try:
        updated = update_user(user_id, payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo actualizar la cuenta porque el email ya está en uso.",
        ) from exc

    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    return updated


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user_account(
    user_id: int,
    current_user: UserResponse = Depends(get_current_user),
) -> None:
    """Delete a user and its linked profile.

    Only the **own user** or an **admin** may delete the account.
    """
    # Authorisation: self or admin.
    if current_user.id != user_id and current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )

    deleted = delete_user(user_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )