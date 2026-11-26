from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from ..database import db_cursor, fetch_all, fetch_one, next_pk_value
from ..security import get_current_user, require_admin

router = APIRouter(prefix="/api/clients", tags=["Clients"])


class CreateClientRequest(BaseModel):
    name: str
    industry: Optional[str] = None
    contactPerson: Optional[str] = None
    status: str = "Active"


@router.get("")
def list_clients(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    rows = fetch_all(
        """
        SELECT CompanyCode, CompanyText, IsActive
        FROM Master.CompanyMaster
        WHERE CompanyText IS NOT NULL AND LTRIM(RTRIM(CompanyText)) <> ''
        ORDER BY CompanyText ASC
        """
    )
    clients = [
        {
            "id": str(r["CompanyCode"]),
            "name": str(r["CompanyText"]).strip(),
            "status": "Active" if r.get("IsActive") in (True, 1, None) else "Inactive",
        }
        for r in rows
    ]
    return {"clients": clients}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_client(
    payload: CreateClientRequest,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Client / Company name is required.")

    existing = fetch_one(
        """
        SELECT TOP 1 CompanyCode, CompanyText, IsActive
        FROM Master.CompanyMaster
        WHERE LOWER(LTRIM(RTRIM(CompanyText))) = ?
        """,
        (clean_name.lower(),),
    )
    if existing:
        return {
            "client": {
                "id": str(existing["CompanyCode"]),
                "name": str(existing["CompanyText"]).strip(),
                "status": "Active" if existing.get("IsActive") in (True, 1, None) else "Inactive",
            }
        }

    is_active = payload.status.strip().lower() != "inactive"
    created_by = str(admin_user.get("id") or "ADMIN")[:10]
    with db_cursor(commit=True) as cursor:
        next_code = next_pk_value(cursor, "Master.CompanyMaster", "CompanyCode")
        cursor.execute(
            """
            INSERT INTO Master.CompanyMaster
                (CompanyCode, CompanyText, IsActive, EffectiveFrom, CreatedBy, CreatedDate)
            VALUES (?, ?, ?, GETUTCDATE(), ?, GETUTCDATE())
            """,
            (next_code, clean_name[:30], 1 if is_active else 0, created_by),
        )

    return {
        "client": {
            "id": str(next_code),
            "name": clean_name[:30],
            "status": "Active" if is_active else "Inactive",
        }
    }
