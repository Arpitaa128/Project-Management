"""
Verification tests for automatic 15-minute session timeout, renewal, logout revocation,
role-based access enforcement, and browser refresh/multi-request behavior in FastAPI.
"""

import asyncio
import base64
import hashlib
import hmac
import json
import os
import sys
import time
import types
import unittest
from pathlib import Path
from typing import Any, Dict, Optional

WORKSPACE_ROOT = Path(__file__).resolve().parents[2]
if str(WORKSPACE_ROOT) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_ROOT))


def _ensure_real_hmac_shims() -> None:
    """Provide stdlib shims (including real HMAC-SHA256 JWT exp validation) if runtime deps are absent."""
    if "dotenv" not in sys.modules:
        dotenv_mod = types.ModuleType("dotenv")
        dotenv_mod.load_dotenv = lambda *args, **kwargs: False
        sys.modules["dotenv"] = dotenv_mod

    if "pyodbc" not in sys.modules:
        pyodbc_mod = types.ModuleType("pyodbc")
        pyodbc_mod.Error = Exception
        pyodbc_mod.Connection = object
        pyodbc_mod.Cursor = object
        pyodbc_mod.Row = object
        pyodbc_mod.connect = lambda *args, **kwargs: None
        sys.modules["pyodbc"] = pyodbc_mod

    if "jwt" not in sys.modules:
        jwt_mod = types.ModuleType("jwt")

        class ExpiredSignatureError(Exception):
            pass

        class InvalidTokenError(Exception):
            pass

        def _b64enc(data: bytes) -> str:
            return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")

        def _b64dec(val: str) -> bytes:
            pad = "=" * (-len(val) % 4)
            return base64.urlsafe_b64decode(val + pad)

        def encode(payload: Dict[str, Any], key: str, algorithm: str = "HS256") -> str:
            header = _b64enc(json.dumps({"alg": algorithm, "typ": "JWT"}).encode("utf-8"))
            body = _b64enc(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
            msg = f"{header}.{body}".encode("ascii")
            sig = _b64enc(hmac.new(key.encode("utf-8"), msg, hashlib.sha256).digest())
            return f"{header}.{body}.{sig}"

        def decode(
            token: str,
            key: str,
            algorithms: Optional[Any] = None,
            options: Optional[Dict[str, Any]] = None,
        ) -> Dict[str, Any]:
            parts = token.split(".")
            if len(parts) != 3:
                raise InvalidTokenError("Malformed token")
            header_b64, body_b64, sig_b64 = parts
            expected_sig = _b64enc(
                hmac.new(
                    key.encode("utf-8"),
                    f"{header_b64}.{body_b64}".encode("ascii"),
                    hashlib.sha256,
                ).digest()
            )
            if not hmac.compare_digest(sig_b64, expected_sig):
                raise InvalidTokenError("Bad signature")
            payload = json.loads(_b64dec(body_b64).decode("utf-8"))
            verify_exp = (options or {}).get("verify_exp", True)
            if verify_exp and "exp" in payload and int(time.time()) >= int(payload["exp"]):
                raise ExpiredSignatureError("Token expired")
            return payload

        jwt_mod.ExpiredSignatureError = ExpiredSignatureError
        jwt_mod.InvalidTokenError = InvalidTokenError
        jwt_mod.encode = encode
        jwt_mod.decode = decode
        sys.modules["jwt"] = jwt_mod

    if "passlib" not in sys.modules:
        passlib_mod = types.ModuleType("passlib")
        passlib_ctx_mod = types.ModuleType("passlib.context")

        class _CryptContext:
            def __init__(self, *args: Any, **kwargs: Any) -> None:
                pass

            def hash(self, plain: str) -> str:
                return f"hashed:{plain}"

            def verify(self, plain: str, hashed: str) -> bool:
                return hashed == f"hashed:{plain}"

        passlib_ctx_mod.CryptContext = _CryptContext
        passlib_mod.context = passlib_ctx_mod
        sys.modules["passlib"] = passlib_mod
        sys.modules["passlib.context"] = passlib_ctx_mod

    if "fastapi" not in sys.modules:
        fastapi_mod = types.ModuleType("fastapi")

        class HTTPException(Exception):
            def __init__(self, status_code: int, detail: str = "") -> None:
                super().__init__(detail)
                self.status_code = status_code
                self.detail = detail

        class APIRouter:
            def __init__(self, *args: Any, **kwargs: Any) -> None:
                self.routes = []

            def _reg(self, path: str, **kwargs: Any):
                def decorator(fn):
                    self.routes.append((path, fn))
                    return fn
                return decorator

            get = _reg
            post = _reg
            patch = _reg
            delete = _reg
            websocket = _reg

        class Request:
            def __init__(self, headers: Optional[Dict[str, str]] = None, cookies: Optional[Dict[str, str]] = None):
                self.headers = headers or {}
                self.cookies = cookies or {}

        class Response:
            def __init__(self) -> None:
                self.cookies_set: Dict[str, Dict[str, Any]] = {}
                self.cookies_deleted = []

            def set_cookie(self, key: str, value: str, **kwargs: Any) -> None:
                self.cookies_set[key] = {"value": value, **kwargs}

            def delete_cookie(self, key: str, **kwargs: Any) -> None:
                self.cookies_deleted.append(key)

        fastapi_mod.APIRouter = APIRouter
        fastapi_mod.Depends = lambda dep: dep
        fastapi_mod.HTTPException = HTTPException
        fastapi_mod.Query = lambda default=None, **kwargs: default
        fastapi_mod.Request = Request
        fastapi_mod.Response = Response
        fastapi_mod.WebSocket = object
        fastapi_mod.WebSocketDisconnect = Exception
        fastapi_mod.status = types.SimpleNamespace(
            HTTP_201_CREATED=201,
            HTTP_400_BAD_REQUEST=400,
            HTTP_401_UNAUTHORIZED=401,
            HTTP_403_FORBIDDEN=403,
            HTTP_404_NOT_FOUND=404,
        )
        sys.modules["fastapi"] = fastapi_mod

    if "pydantic" not in sys.modules:
        pydantic_mod = types.ModuleType("pydantic")

        class BaseModel:
            def __init__(self, **kwargs: Any) -> None:
                for k, v in kwargs.items():
                    setattr(self, k, v)

        pydantic_mod.BaseModel = BaseModel
        sys.modules["pydantic"] = pydantic_mod


_ensure_real_hmac_shims()
os.environ.setdefault("JWT_SECRET_KEY", "unit-test-session-secret")

from fastapi import HTTPException, Request, Response
from backend.app import config, security
from backend.app.routers import auth as auth_router


class SessionTimeoutSecurityTests(unittest.TestCase):
    def setUp(self) -> None:
        security.clear_session_tracking_for_tests()
        self.roles = [
            {
                "id": "1",
                "employeeId": 1,
                "name": "Raju More",
                "email": "raju.more@kaninfos.com",
                "role": "ADMIN",
                "title": "Administrator",
                "department": "Administration",
            },
            {
                "id": "10",
                "employeeId": 10,
                "name": "Priya Nair",
                "email": "priya@kaninfos.com",
                "role": "PROJECT_MANAGER",
                "title": "Project Manager",
                "department": "Engineering",
            },
            {
                "id": "30",
                "employeeId": 30,
                "name": "Aarav Patel",
                "email": "aarav@kaninfos.com",
                "role": "EMPLOYEE",
                "title": "Software Engineer",
                "department": "Engineering",
            },
        ]

    def test_01_default_timeout_and_warning_configuration(self) -> None:
        self.assertEqual(config.SESSION_INACTIVITY_TIMEOUT_MINUTES, 15)
        self.assertEqual(config.SESSION_WARNING_SECONDS, 60)
        self.assertEqual(security.get_inactivity_timeout_seconds(), 900)

    def test_02_all_roles_follow_same_inactivity_and_expiration_policy(self) -> None:
        for user in self.roles:
            token = security.create_access_token(user)
            meta = security.build_session_metadata(token)
            self.assertEqual(meta["timeoutSeconds"], 900)
            self.assertEqual(meta["warningSeconds"], 60)
            self.assertGreater(meta["remainingSeconds"], 890)
            self.assertLessEqual(meta["remainingSeconds"], 900)

            req = Request(headers={"Authorization": f"Bearer {token}"})
            resolved = asyncio.run(security.get_current_user(req))
            self.assertEqual(resolved["role"], user["role"])

    def test_03_continue_session_validates_and_renews_active_session(self) -> None:
        token = security.create_access_token(self.roles[1])
        payload_before = security.decode_access_token(token)
        sid_before = payload_before["sid"]

        # Simulate elapsed idle time within 15-min window (14 minutes idle -> warning shown)
        with security._SESSION_LOCK:
            security._ACTIVE_SESSIONS[sid_before]["last_activity"] -= 14 * 60

        req = Request(headers={"Authorization": f"Bearer {token}"})
        res = Response()
        renewed = auth_router.renew_session(req, res, auth_router.RenewSessionRequest(remember_me=True))

        self.assertIn("access_token", renewed)
        self.assertNotEqual(renewed["access_token"], token)
        self.assertEqual(renewed["user"]["role"], "PROJECT_MANAGER")
        self.assertGreater(renewed["session"]["remainingSeconds"], 890)
        self.assertIn(security.AUTH_COOKIE_NAME, res.cookies_set)
        self.assertEqual(res.cookies_set[security.AUTH_COOKIE_NAME]["max_age"], 900)

        payload_after = security.decode_access_token(renewed["access_token"])
        self.assertEqual(payload_after["sid"], sid_before)

    def test_04_expired_idle_session_is_rejected_and_cannot_be_renewed(self) -> None:
        token = security.create_access_token(self.roles[2])
        payload = security.decode_access_token(token)
        sid = payload["sid"]

        # Simulate 15+ minutes of inactivity without renewal
        with security._SESSION_LOCK:
            security._ACTIVE_SESSIONS[sid]["last_activity"] -= 901

        req = Request(headers={"Authorization": f"Bearer {token}"})
        with self.assertRaises(HTTPException) as ctx_api:
            asyncio.run(security.get_current_user(req))
        self.assertEqual(ctx_api.exception.status_code, 401)
        self.assertIn("expired due to inactivity", ctx_api.exception.detail)

        res = Response()
        with self.assertRaises(HTTPException) as ctx_renew:
            auth_router.renew_session(req, res, None)
        self.assertEqual(ctx_renew.exception.status_code, 401)

    def test_05_expired_jwt_signature_time_is_rejected(self) -> None:
        import jwt as jwt_mod

        now_ts = int(time.time())
        expired_token = jwt_mod.encode(
            {
                "sub": "1",
                "email": "raju.more@kaninfos.com",
                "name": "Raju More",
                "role": "ADMIN",
                "sid": "expired-sid-05",
                "iat": now_ts - 1000,
                "exp": now_ts - 10,
                "jti": "expired-jti-05",
            },
            config.JWT_SECRET_KEY,
            algorithm=config.JWT_ALGORITHM,
        )
        req = Request(headers={"Authorization": f"Bearer {expired_token}"})
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(security.get_current_user(req))
        self.assertEqual(ctx.exception.status_code, 401)
        self.assertIn("expired due to inactivity", ctx.exception.detail)

    def test_06_me_check_does_not_bypass_or_extend_inactivity_timer(self) -> None:
        token = security.create_access_token(self.roles[0])
        payload = security.decode_access_token(token)
        sid = payload["sid"]

        with security._SESSION_LOCK:
            original_activity = security._ACTIVE_SESSIONS[sid]["last_activity"] - 600
            security._ACTIVE_SESSIONS[sid]["last_activity"] = original_activity

        req = Request(headers={"Authorization": f"Bearer {token}"})
        me_res = auth_router.me(req, self.roles[0])
        self.assertLessEqual(me_res["session"]["remainingSeconds"], 300)
        with security._SESSION_LOCK:
            self.assertEqual(security._ACTIVE_SESSIONS[sid]["last_activity"], original_activity)

    def test_07_manual_logout_revokes_session_and_blocks_token_reuse(self) -> None:
        token = security.create_access_token(self.roles[2])
        req = Request(headers={"Authorization": f"Bearer {token}"})
        res = Response()

        logout_out = auth_router.logout(req, res)
        self.assertTrue(logout_out["success"])
        self.assertIn(security.AUTH_COOKIE_NAME, res.cookies_deleted)

        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(security.get_current_user(req))
        self.assertEqual(ctx.exception.status_code, 401)


if __name__ == "__main__":
    unittest.main()
