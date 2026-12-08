import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

MSSQL_SERVER = os.getenv("MSSQL_SERVER", r"localhost\MSSQLSERVER01").strip()
MSSQL_DATABASE = os.getenv("MSSQL_DATABASE", "ELC_KANINFO").strip()
MSSQL_DRIVER = os.getenv("MSSQL_DRIVER", "ODBC Driver 17 for SQL Server").strip()
MSSQL_TRUSTED_CONNECTION = os.getenv("MSSQL_TRUSTED_CONNECTION", "yes").strip().lower() in (
    "1",
    "true",
    "yes",
)
MSSQL_USERNAME = os.getenv("MSSQL_USERNAME", "").strip()
MSSQL_PASSWORD = os.getenv("MSSQL_PASSWORD", "")
MSSQL_ENCRYPT = os.getenv("MSSQL_ENCRYPT", "no").strip()
MSSQL_TRUST_SERVER_CERTIFICATE = os.getenv("MSSQL_TRUST_SERVER_CERTIFICATE", "yes").strip()

# Ephemeral runtime fallback keeps local dev working while avoiding hardcoded signing secrets
_env_jwt_secret = os.getenv("JWT_SECRET_KEY", "").strip()
JWT_SECRET_KEY = _env_jwt_secret if _env_jwt_secret else secrets.token_urlsafe(48)
JWT_ALGORITHM = "HS256"
SESSION_INACTIVITY_TIMEOUT_MINUTES = max(1, int(os.getenv("SESSION_INACTIVITY_TIMEOUT_MINUTES", "15")))
SESSION_WARNING_SECONDS = max(10, int(os.getenv("SESSION_WARNING_SECONDS", "60")))
JWT_EXPIRE_MINUTES = max(1, int(os.getenv("JWT_EXPIRE_MINUTES", str(SESSION_INACTIVITY_TIMEOUT_MINUTES))))

_raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
CORS_ORIGINS = [origin.strip() for origin in _raw_origins.split(",") if origin.strip()]
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").strip().lower() in ("1", "true", "yes")
