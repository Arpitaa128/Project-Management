import base64
import hashlib
import hmac
import secrets
import threading
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Tuple

import jwt
from fastapi import Depends, HTTPException, Request, status
from passlib.context import CryptContext

from .config import (
    JWT_ALGORITHM,
    JWT_EXPIRE_MINUTES,
    JWT_SECRET_KEY,
    SESSION_INACTIVITY_TIMEOUT_MINUTES,
    SESSION_WARNING_SECONDS,
)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
AUTH_COOKIE_NAME = "quikchex_access_token"
SESSION_EXPIRED_DETAIL = "Your session has expired due to inactivity. Please log in again."

_SESSION_LOCK = threading.Lock()
_ACTIVE_SESSIONS: Dict[str, Dict[str, Any]] = {}
_REVOKED_SESSIONS: Dict[str, int] = {}
_REVOKED_TOKENS: Dict[str, int] = {}


def get_inactivity_timeout_seconds() -> int:
    return max(60, SESSION_INACTIVITY_TIMEOUT_MINUTES * 60)


def _prune_session_stores_locked(now_ts: int) -> None:
    expired_revoked_sids = [sid for sid, exp_ts in _REVOKED_SESSIONS.items() if exp_ts <= now_ts]
    for sid in expired_revoked_sids:
        _REVOKED_SESSIONS.pop(sid, None)

    expired_revoked_jtis = [jti for jti, exp_ts in _REVOKED_TOKENS.items() if exp_ts <= now_ts]
    for jti in expired_revoked_jtis:
        _REVOKED_TOKENS.pop(jti, None)

    idle_limit = get_inactivity_timeout_seconds()
    stale_sids = [
        sid
        for sid, info in _ACTIVE_SESSIONS.items()
        if now_ts - int(info.get("last_activity", 0)) > idle_limit + 300
    ]
    for sid in stale_sids:
        _ACTIVE_SESSIONS.pop(sid, None)


def clear_session_tracking_for_tests() -> None:
    with _SESSION_LOCK:
        _ACTIVE_SESSIONS.clear()
        _REVOKED_SESSIONS.clear()
        _REVOKED_TOKENS.clear()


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


def _user_dict_from_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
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


def create_access_token(
    user: Dict[str, Any],
    expires_minutes: Optional[int] = None,
    session_id: Optional[str] = None,
) -> str:
    effective_minutes = expires_minutes if expires_minutes is not None else min(
        JWT_EXPIRE_MINUTES, SESSION_INACTIVITY_TIMEOUT_MINUTES
    )
    expire_delta = timedelta(minutes=max(1, effective_minutes))
    now = datetime.now(timezone.utc)
    now_ts = int(now.timestamp())
    exp_ts = int((now + expire_delta).timestamp())
    sid = session_id or str(user.get("sid") or "") or secrets.token_hex(16)
    jti = secrets.token_hex(12)

    payload = {
        "sub": str(user["id"]),
        "email": user["email"],
        "name": user["name"],
        "role": normalize_role(user.get("role")),
        "title": user.get("title") or "Team Member",
        "department": user.get("department") or "Engineering",
        "employeeId": user.get("employeeId"),
        "sid": sid,
        "iat": now_ts,
        "exp": exp_ts,
        "jti": jti,
    }

    with _SESSION_LOCK:
        _prune_session_stores_locked(now_ts)
        _REVOKED_SESSIONS.pop(sid, None)
        _ACTIVE_SESSIONS[sid] = {
            "user_id": str(user["id"]),
            "role": normalize_role(user.get("role")),
            "last_activity": now_ts,
            "expires_at": exp_ts,
        }

    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def build_session_metadata(token: str) -> Dict[str, Any]:
    now_ts = int(datetime.now(timezone.utc).timestamp())
    timeout_seconds = get_inactivity_timeout_seconds()
    expires_ts = now_ts + timeout_seconds
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        sid = payload.get("sid")
        token_exp = int(payload.get("exp") or expires_ts)
        with _SESSION_LOCK:
            sess = _ACTIVE_SESSIONS.get(str(sid)) if sid else None
            if sess:
                idle_exp = int(sess["last_activity"]) + timeout_seconds
                expires_ts = min(token_exp, idle_exp)
            else:
                expires_ts = token_exp
    except Exception:
        pass

    remaining_seconds = max(0, expires_ts - now_ts)
    return {
        "expiresAt": expires_ts * 1000,
        "remainingSeconds": remaining_seconds,
        "timeoutSeconds": timeout_seconds,
        "warningSeconds": SESSION_WARNING_SECONDS,
    }


def decode_access_token(token: str) -> Dict[str, Any]:
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=SESSION_EXPIRED_DETAIL,
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        )

    now_ts = int(datetime.now(timezone.utc).timestamp())
    sid = payload.get("sid")
    jti = payload.get("jti")
    idle_limit = get_inactivity_timeout_seconds()

    with _SESSION_LOCK:
        _prune_session_stores_locked(now_ts)
        if sid and str(sid) in _REVOKED_SESSIONS:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=SESSION_EXPIRED_DETAIL,
            )
        if jti and str(jti) in _REVOKED_TOKENS:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=SESSION_EXPIRED_DETAIL,
            )
        if sid and str(sid) in _ACTIVE_SESSIONS:
            session_info = _ACTIVE_SESSIONS[str(sid)]
            last_activity = int(session_info.get("last_activity", now_ts))
            if now_ts - last_activity >= idle_limit:
                _ACTIVE_SESSIONS.pop(str(sid), None)
                _REVOKED_SESSIONS[str(sid)] = now_ts + idle_limit + 60
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail=SESSION_EXPIRED_DETAIL,
                )

    return payload


def renew_user_session(token: str) -> Tuple[str, Dict[str, Any], Dict[str, Any]]:
    payload = decode_access_token(token)
    sid = str(payload.get("sid") or "") or secrets.token_hex(16)
    user = _user_dict_from_payload(payload)
    new_token = create_access_token(user, session_id=sid)
    session_meta = build_session_metadata(new_token)
    return new_token, user, session_meta


def revoke_session(token: Optional[str]) -> None:
    if not token:
        return
    now_ts = int(datetime.now(timezone.utc).timestamp())
    ttl = now_ts + get_inactivity_timeout_seconds() + 300
    try:
        payload = jwt.decode(
            token,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM],
            options={"verify_exp": False},
        )
    except jwt.InvalidTokenError:
        return

    sid = payload.get("sid")
    jti = payload.get("jti")
    with _SESSION_LOCK:
        _prune_session_stores_locked(now_ts)
        if sid:
            sid_str = str(sid)
            _ACTIVE_SESSIONS.pop(sid_str, None)
            _REVOKED_SESSIONS[sid_str] = ttl
        if jti:
            _REVOKED_TOKENS[str(jti)] = ttl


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
    return _user_dict_from_payload(payload)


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


async def require_manager(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    if current_user.get("role") != "PROJECT_MANAGER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Project Manager permissions are required for this action.",
        )
    return current_user

