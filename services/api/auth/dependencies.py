"""Reusable FastAPI dependencies for authentication and authorisation."""

from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError

from auth.jwt import decode_access_token
from auth.models import UserResponse, UserRole
from auth.service import get_user

# The tokenUrl must match the login endpoint path (set up in main.py).
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


async def get_current_user(token: str = Depends(oauth2_scheme)) -> UserResponse:
    """Decode the JWT and return the authenticated user (safe response).

    Raises ``401`` if the token is invalid, expired, or the user no longer
    exists or is inactive.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_access_token(token)
        user_id_str: Optional[str] = payload.get("sub")
        if user_id_str is None:
            raise credentials_exception
        user_id = int(user_id_str)
    except (JWTError, ValueError):
        raise credentials_exception

    user = get_user(user_id)
    if user is None or not user.is_active:
        raise credentials_exception
    return user  # type: UserResponse


class RoleChecker:
    """Factory that returns a dependency verifying a minimum role.

    Usage::

        @router.get("/secret", dependencies=[Depends(RoleChecker(UserRole.ADMIN))])
    """

    def __init__(self, minimum_role: UserRole):
        self._minimum_role = minimum_role

    def __call__(self, current_user: UserResponse = Depends(get_current_user)) -> None:
        role_hierarchy = {UserRole.USER: 0, UserRole.MANAGER: 1, UserRole.ADMIN: 2}
        user_role = current_user.role
        if role_hierarchy.get(user_role, -1) < role_hierarchy[self._minimum_role]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not enough permissions",
            )