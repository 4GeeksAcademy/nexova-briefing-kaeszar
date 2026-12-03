"""REST endpoints for user-profile management."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status

from auth.dependencies import get_current_user
from auth.models import ProfileResponse, ProfileUpdate, UserResponse, UserRole
from auth.service import get_profile_by_user_id, upsert_profile

router = APIRouter()


@router.get("/{user_id}", response_model=ProfileResponse)
def get_profile(
    user_id: int,
    current_user: UserResponse = Depends(get_current_user),
) -> ProfileResponse:
    """Return the profile linked to *user_id*.

    Only the **own user** or an **admin** may view the profile.
    """
    # Authorisation: self or admin.
    if current_user.id != user_id and current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )

    profile = get_profile_by_user_id(user_id)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found",
        )
    return profile


@router.put("/{user_id}", response_model=ProfileResponse)
def update_profile(
    user_id: int,
    payload: ProfileUpdate,
    current_user: UserResponse = Depends(get_current_user),
) -> ProfileResponse:
    """Create or update the profile for *user_id*.

    Only the **own user** or an **admin** may update the profile.
    The user must exist; a ``404`` is raised if the user ID is unknown.
    """
    # Authorisation: self or admin.
    if current_user.id != user_id and current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions",
        )

    # Verify the target user exists (upsert_profile would create orphan data).
    from auth.service import get_user as _get_user

    target = _get_user(user_id)
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    # Merge payload with existing profile to support partial updates.
    existing = get_profile_by_user_id(user_id)
    merged_name = payload.name if payload.name is not None else (existing.name if existing else "")
    merged_phone = payload.phone if payload.phone is not None else (existing.phone if existing else "")
    merged_address = payload.address if payload.address is not None else (existing.address if existing else "")

    try:
        return upsert_profile(
            user_id=user_id,
            name=merged_name,
            phone=merged_phone,
            address=merged_address,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )