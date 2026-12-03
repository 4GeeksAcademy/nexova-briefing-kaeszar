"""Authentication endpoints — login and current-user introspection."""

from fastapi import APIRouter, Depends, HTTPException, status

from auth.dependencies import get_current_user
from auth.hashing import verify_password
from auth.jwt import create_access_token
from auth.models import (
    LoginRequest,
    Token,
    UserResponse,
    UserWithProfile,
)
from auth.service import get_profile_by_user_id, get_user_by_email

router = APIRouter()


@router.post("/login", response_model=Token)
def login(payload: LoginRequest) -> Token:
    """Validate credentials and return a signed JWT access token.

    The token carries the user's TinyDB ``doc_id`` as the ``sub`` claim and
    expires after the configured window (default 60 minutes).
    """
    user_doc = get_user_by_email(payload.email)
    if user_doc is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not verify_password(payload.password, user_doc["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(user_id=user_doc.doc_id)
    return Token(access_token=token)


@router.get("/me", response_model=UserWithProfile)
def me(current_user: UserResponse = Depends(get_current_user)) -> UserWithProfile:
    """Return the authenticated user's email, role and linked profile.

    Requires a valid Bearer token obtained from ``POST /auth/login``.
    """
    profile = get_profile_by_user_id(current_user.id)
    return UserWithProfile(
        **current_user.model_dump(),
        profile=profile,
    )