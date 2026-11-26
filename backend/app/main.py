from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import CORS_ORIGINS, MSSQL_DATABASE, MSSQL_SERVER
from .database import fetch_one
from .routers import auth, clients, dashboard, notifications, projects, users

app = FastAPI(
    title="QuikChex Project Management API",
    version="1.0.0",
    description="FastAPI backend connected to SQL Server ELC_KANINFO",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(clients.router)
app.include_router(projects.router)
app.include_router(dashboard.router)
app.include_router(notifications.router)


@app.get("/api/health")
def health_check():
    row = fetch_one("SELECT DB_NAME() AS db_name, GETDATE() AS server_time")
    return {
        "status": "ok",
        "configured_server": MSSQL_SERVER,
        "configured_database": MSSQL_DATABASE,
        "connected_database": row.get("db_name") if row else None,
    }
