"""REST endpoints for user profiles."""

from fastapi import APIRouter, Depends, HTTPException, status

from auth.dependencies import get_current_user
from auth.models import ProfileResponse, ProfileUpdate, UserResponse, UserRole
from auth.service import get_profile_by_user_id, get_user, upsert_profile

router = APIRouter()


@router.put("/me", response_model=ProfileResponse)
def update_my_profile(
    payload: ProfileUpdate,
    current_user: UserResponse = Depends(get_current_user),
) -> ProfileResponse:
    """Update the profile linked to the authenticated user."""
    existing = get_profile_by_user_id(current_user.id)
    fields = {"name": None, "phone": None, "address": None}
    if existing is not None:
        fields.update(existing.model_dump(include=set(fields)))
    fields.update(payload.model_dump(exclude_unset=True))
    return upsert_profile(user_id=current_user.id, **fields)


@router.get("/{user_id}", response_model=ProfileResponse)
def get_profile(
    user_id: int,
    current_user: UserResponse = Depends(get_current_user),
) -> ProfileResponse:
    if current_user.id != user_id and current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")

    profile = get_profile_by_user_id(user_id)
    if profile is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    return profile


@router.put("/{user_id}", response_model=ProfileResponse)
def update_profile(
    user_id: int,
    payload: ProfileUpdate,
    current_user: UserResponse = Depends(get_current_user),
) -> ProfileResponse:
    if current_user.id != user_id and current_user.role != UserRole.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    if get_user(user_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    existing = get_profile_by_user_id(user_id)
    fields = {"name": None, "phone": None, "address": None}
    if existing is not None:
        fields.update(existing.model_dump(include=set(fields)))
    fields.update(payload.model_dump(exclude_unset=True))
    return upsert_profile(user_id=user_id, **fields)