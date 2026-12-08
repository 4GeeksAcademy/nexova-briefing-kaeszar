"""Authentication and current-user endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status

from auth.dependencies import get_current_user
from auth.hashing import verify_password
from auth.jwt import create_access_token
from auth.models import LoginRequest, Token, UserResponse, UserWithProfile
from auth.service import get_profile_by_user_id, get_user_by_email

router = APIRouter()


@router.post("/login", response_model=Token)
def login(payload: LoginRequest) -> Token:
    user = get_user_by_email(payload.email)
    if user is None or not user.get("is_active", True) or not verify_password(payload.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return Token(access_token=create_access_token(user_id=user.doc_id))


@router.get("/me", response_model=UserWithProfile)
def me(current_user: UserResponse = Depends(get_current_user)) -> UserWithProfile:
    profile = get_profile_by_user_id(current_user.id)
    return UserWithProfile(**current_user.model_dump(), profile=profile)