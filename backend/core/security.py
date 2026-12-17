import hashlib
import hmac
import secrets

from fastapi import Depends, HTTPException, Request
from fastapi.security import APIKeyHeader

from core.config import settings

external_api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    derived_key = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100_000,
    )
    return f"pbkdf2_sha256$100000${salt}${derived_key.hex()}"


def verify_password(password: str, hashed_password: str) -> bool:
    try:
        algorithm, iterations, salt, digest = hashed_password.split("$")
    except ValueError:
        return False

    if algorithm != "pbkdf2_sha256":
        return False

    derived_key = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        int(iterations),
    )
    return hmac.compare_digest(derived_key.hex(), digest)


def require_external_api_key(
    request: Request,
    api_key: str | None = Depends(external_api_key_header),
) -> bool:
    expected = (settings.EXTERNAL_API_KEY or "").strip()
    if not expected:
        raise HTTPException(status_code=503, detail="External API is not configured")

    supplied = (api_key or "").strip()
    if not supplied:
        scheme, _, token = request.headers.get("Authorization", "").partition(" ")
        if scheme.lower() == "bearer" and token.strip():
            supplied = token.strip()

    if not supplied or not hmac.compare_digest(supplied, expected):
        raise HTTPException(
            status_code=401,
            detail="Invalid API key",
            headers={"WWW-Authenticate": "API key"},
        )
    return True
