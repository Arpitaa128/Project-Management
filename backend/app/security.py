import base64
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

import jwt
from fastapi import Depends, HTTPException, Request, status
from passlib.context import CryptContext

from .config import JWT_ALGORITHM, JWT_EXPIRE_MINUTES, JWT_SECRET_KEY

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
AUTH_COOKIE_NAME = "quikchex_access_token"


def normalize_role(raw_role: Optional[str]) -> str:
    val = (raw_role or "").strip().upper().replace(" ", "_").replace("-", "_")
    if val in ("ADMIN", "ADMINISTRATOR", "SUPERADMIN", "SUPER_ADMIN"):
        return "ADMIN"
    if val in ("PROJECT_MANAGER", "MANAGER", "PM"):
        return "PROJECT_MANAGER"
    return "EMPLOYEE"


def hash_password(plain_password: str) -> str:
    return pwd_context.hash(plain_password)


def _verify_django_pbkdf2(plain_password: str, encoded: str) -> bool:
    try:
        algorithm, iterations_str, salt, expected_b64 = encoded.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        iterations = int(iterations_str)
        dk = hashlib.pbkdf2_hmac(
            "sha256",
            plain_password.encode("utf-8"),
            salt.encode("utf-8"),
            iterations,
        )
        computed_b64 = base64.b64encode(dk).decode("ascii").strip()
        return hmac.compare_digest(computed_b64, expected_b64.strip())
    except Exception:
        return False


def verify_password(plain_password: str, stored_password: Optional[str]) -> bool:
    if not plain_password or not stored_password:
        return False
    stored = stored_password.strip()
    if stored.startswith(("$2a$", "$2b$", "$2y$")):
        try:
            return pwd_context.verify(plain_password, stored)
        except Exception:
            return False
    if stored.startswith("pbkdf2_sha256$"):
        return _verify_django_pbkdf2(plain_password, stored)
    return hmac.compare_digest(plain_password, stored)


def create_access_token(user: Dict[str, Any], expires_minutes: Optional[int] = None) -> str:
    expire_delta = timedelta(minutes=expires_minutes or JWT_EXPIRE_MINUTES)
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user["id"]),
        "email": user["email"],
        "name": user["name"],
        "role": normalize_role(user.get("role")),
        "title": user.get("title") or "Team Member",
        "department": user.get("department") or "Engineering",
        "employeeId": user.get("employeeId"),
        "iat": int(now.timestamp()),
        "exp": int((now + expire_delta).timestamp()),
        "jti": secrets.token_hex(8),
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> Dict[str, Any]:
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in again.",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        )


def extract_token_from_request(request: Request) -> Optional[str]:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        if token:
            return token
    cookie_token = request.cookies.get(AUTH_COOKIE_NAME)
    if cookie_token:
        return cookie_token.strip()
    return None


async def get_current_user(request: Request) -> Dict[str, Any]:
    token = extract_token_from_request(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    payload = decode_access_token(token)
    return {
        "id": str(payload.get("sub", "")),
        "employeeId": payload.get("employeeId") or payload.get("sub"),
        "email": str(payload.get("email", "")),
        "name": str(payload.get("name", "")),
        "role": normalize_role(payload.get("role")),
        "title": str(payload.get("title") or "Team Member"),
        "department": str(payload.get("department") or "Engineering"),
        "status": "Active",
    }


async def require_admin(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if current_user.get("role") != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator permissions are required for this action.",
        )
    return current_user


async def require_pm_or_admin(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    if current_user.get("role") not in ("ADMIN", "PROJECT_MANAGER"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Project Manager or Administrator permissions are required.",
        )
    return current_user
