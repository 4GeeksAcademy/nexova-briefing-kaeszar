"""Password hashing and verification with bcrypt (via libpass — maintained passlib fork)."""

from passlib.context import CryptContext

_pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(raw: str) -> str:
    """Return a bcrypt hash for the given raw password."""
    return _pwd_ctx.hash(raw)


def verify_password(raw: str, hashed: str) -> bool:
    """Return ``True`` if the raw password matches the stored hash."""
    return _pwd_ctx.verify(raw, hashed)