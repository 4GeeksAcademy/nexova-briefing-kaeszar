"""JWT token creation and decoding for the Nexova API.

Uses the ``python-jose`` library with HS256 symmetric signing.
The shared secret, algorithm and expiry window are read from the application
settings (which fall back to a default secret for local development — **never**
use the default in a deployed environment).
"""

from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt

from app.core.config import settings

ALGORITHM = "HS256"


def create_access_token(*, user_id: int) -> str:
    """Return a signed JWT with the user's TinyDB ID as the ``sub`` claim."""
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT, returning its payload.

    Raises ``jose.JWTError`` if the token is expired, malformed or signed
    with a different key.
    """
    return jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])