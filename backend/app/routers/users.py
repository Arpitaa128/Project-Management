import re
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from ..database import db_cursor, fetch_all, fetch_one, is_identity_column, next_pk_value
from ..security import get_current_user, hash_password, normalize_role, require_admin

router = APIRouter(tags=["Users & Employees"])
EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


class CreateUserRequest(BaseModel):
    name: str
    email: str
    password: str
    role: str = "EMPLOYEE"
    title: str = "Team Member"
    department: str = "Engineering"
    status: str = "Active"


class UpdateUserRequest(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    title: Optional[str] = None
    department: Optional[str] = None
    status: Optional[str] = None


def _list_directory_users() -> List[Dict[str, Any]]:
    # Primary HR directory: ED.EmployeeMaster enriched with Login.Signup roles/status
    rows = fetch_all(
        """
        SELECT
            em.EmployeeID,
            em.FirstName,
            em.LastName,
            em.Designation,
            em.Department,
            em.Email,
            em.PhoneNumber,
            em.DateOfJoining,
            em.EmployeeStatus,
            ls.id AS SignupID,
            ls.roles AS SignupRole,
            ls.isActive AS SignupActive
        FROM ED.EmployeeMaster em
        LEFT JOIN Login.Signup ls
            ON LOWER(LTRIM(RTRIM(ISNULL(em.Email, '')))) = LOWER(LTRIM(RTRIM(ISNULL(ls.email, ''))))
        ORDER BY em.FirstName, em.LastName
        """
    )

    seen_emails = set()
    users: List[Dict[str, Any]] = []

    for r in rows:
        email = str(r.get("Email") or "").strip()
        if email:
            seen_emails.add(email.lower())
        full_name = f"{r.get('FirstName') or ''} {r.get('LastName') or ''}".strip() or email or f"Employee #{r['EmployeeID']}"
        is_active = True
        if r.get("EmployeeStatus") is not None and int(r["EmployeeStatus"]) == 0:
            is_active = False
        if r.get("SignupActive") is not None and not bool(r["SignupActive"]):
            is_active = False

        users.append(
            {
                "id": str(r["EmployeeID"]),
                "employeeId": int(r["EmployeeID"]),
                "name": full_name,
                "email": email,
                "role": normalize_role(r.get("SignupRole") or "EMPLOYEE"),
                "title": str(r.get("Designation") or "Team Member").strip(),
                "department": str(r.get("Department") or "Engineering").strip(),
                "avatar": "",
                "status": "Active" if is_active else "Inactive",
                "phone": str(r.get("PhoneNumber") or "") or None,
                "joinDate": str(r.get("DateOfJoining") or "") or None,
            }
        )

    # Also include any accounts present in Login.Signup that aren't yet in ED.EmployeeMaster
    signup_only = fetch_all(
        """
        SELECT id, first_name, last_name, email, roles, designation, isActive, CreatedDate
        FROM Login.Signup
        ORDER BY id DESC
        """
    )
    for s in signup_only:
        email = str(s.get("email") or "").strip()
        if email and email.lower() in seen_emails:
            continue
        if email:
            seen_emails.add(email.lower())
        full_name = f"{s.get('first_name') or ''} {s.get('last_name') or ''}".strip() or email
        users.append(
            {
                "id": str(s["id"]),
                "employeeId": int(s["id"]),
                "name": full_name,
                "email": email,
                "role": normalize_role(s.get("roles") or "EMPLOYEE"),
                "title": str(s.get("designation") or "Team Member").strip(),
                "department": "Administration" if normalize_role(s.get("roles")) == "ADMIN" else "Engineering",
                "avatar": "",
                "status": "Active" if bool(s.get("isActive", True)) else "Inactive",
                "joinDate": str(s.get("CreatedDate") or "")[:10] or None,
            }
        )

    return users


@router.get("/api/employees")
@router.get("/api/users")
def list_users(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    users = _list_directory_users()
    return {"users": users, "employees": users}


@router.post("/api/users", status_code=status.HTTP_201_CREATED)
def create_user(
    payload: CreateUserRequest,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    clean_name = payload.name.strip()
    clean_email = payload.email.strip()
    clean_lower = clean_email.lower()
    clean_title = payload.title.strip() or "Team Member"
    clean_dept = payload.department.strip() or "Engineering"
    normalized_role = normalize_role(payload.role)
    is_active = payload.status.strip().lower() != "inactive"

    if not clean_name:
        raise HTTPException(status_code=400, detail="Full Name is required.")
    if not EMAIL_REGEX.match(clean_email):
        raise HTTPException(status_code=400, detail="Please enter a valid official email address.")
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters long.")

    duplicate = fetch_one(
        """
        SELECT TOP 1 1 AS found FROM ED.EmployeeMaster WHERE LOWER(LTRIM(RTRIM(ISNULL(Email, '')))) = ?
        UNION ALL
        SELECT TOP 1 1 AS found FROM Login.Signup WHERE LOWER(LTRIM(RTRIM(ISNULL(email, '')))) = ?
        UNION ALL
        SELECT TOP 1 1 AS found FROM Authentication.LoginDetails WHERE LOWER(LTRIM(RTRIM(ISNULL(EmailID, '')))) = ?
        """,
        (clean_lower, clean_lower, clean_lower),
    )
    if duplicate:
        raise HTTPException(
            status_code=409,
            detail=f'An account with email "{clean_email}" already exists.',
        )

    parts = clean_name.split(" ", 1)
    first_name = parts[0][:50]
    last_name = (parts[1] if len(parts) > 1 else "-")[:50]
    hashed = hash_password(payload.password)
    created_by_code = str(admin_user.get("id") or "ADMIN")[:10]

    with db_cursor(commit=True) as cursor:
        if is_identity_column(cursor, "ED.EmployeeMaster", "EmployeeID"):
            cursor.execute(
                """
                INSERT INTO ED.EmployeeMaster
                    (FirstName, LastName, Designation, Department, Email, EmployeeCode, CreatedBy, CreatedDate, EmployeeStatus)
                OUTPUT INSERTED.EmployeeID
                VALUES (?, ?, ?, ?, ?, ?, ?, GETUTCDATE(), ?)
                """,
                (
                    first_name,
                    last_name,
                    clean_title[:100],
                    clean_dept[:100],
                    clean_email[:100],
                    f"EMP{next_pk_value(cursor, 'ED.EmployeeMaster', 'EmployeeID'):05d}"[:10],
                    created_by_code,
                    1 if is_active else 0,
                ),
            )
            emp_id = int(cursor.fetchone()[0])
        else:
            emp_id = next_pk_value(cursor, "ED.EmployeeMaster", "EmployeeID")
            cursor.execute(
                """
                INSERT INTO ED.EmployeeMaster
                    (EmployeeID, FirstName, LastName, Designation, Department, Email, EmployeeCode, CreatedBy, CreatedDate, EmployeeStatus)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, GETUTCDATE(), ?)
                """,
                (
                    emp_id,
                    first_name,
                    last_name,
                    clean_title[:100],
                    clean_dept[:100],
                    clean_email[:100],
                    f"EMP{emp_id:05d}"[:10],
                    created_by_code,
                    1 if is_active else 0,
                ),
            )

        if is_identity_column(cursor, "Login.Signup", "id"):
            cursor.execute(
                """
                INSERT INTO Login.Signup
                    (first_name, last_name, email, password, roles, designation, isActive, isFirstLogin, CreatedDate, CreatedBy)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0, GETUTCDATE(), ?)
                """,
                (
                    first_name,
                    last_name,
                    clean_email,
                    hashed,
                    normalized_role,
                    clean_title,
                    1 if is_active else 0,
                    int(admin_user["id"]) if str(admin_user["id"]).isdigit() else None,
                ),
            )
        else:
            signup_id = next_pk_value(cursor, "Login.Signup", "id")
            cursor.execute(
                """
                INSERT INTO Login.Signup
                    (id, first_name, last_name, email, password, roles, designation, isActive, isFirstLogin, CreatedDate, CreatedBy)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, GETUTCDATE(), ?)
                """,
                (
                    signup_id,
                    first_name,
                    last_name,
                    clean_email,
                    hashed,
                    normalized_role,
                    clean_title,
                    1 if is_active else 0,
                    int(admin_user["id"]) if str(admin_user["id"]).isdigit() else None,
                ),
            )

    created_user = {
        "id": str(emp_id),
        "employeeId": emp_id,
        "name": clean_name,
        "email": clean_email,
        "role": normalized_role,
        "title": clean_title,
        "department": clean_dept,
        "avatar": "",
        "status": "Active" if is_active else "Inactive",
    }
    return {"user": created_user}


@router.patch("/api/users/{user_id}")
def update_user(
    user_id: str,
    payload: UpdateUserRequest,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    if not user_id.isdigit():
        raise HTTPException(status_code=400, detail="Invalid user ID.")
    emp_id = int(user_id)
    emp = fetch_one(
        "SELECT TOP 1 EmployeeID, FirstName, LastName, Email, Designation, Department, EmployeeStatus FROM ED.EmployeeMaster WHERE EmployeeID = ?",
        (emp_id,),
    )
    if not emp:
        raise HTTPException(status_code=404, detail="User not found.")

    email = str(emp.get("Email") or "").strip().lower()
    updated_by = str(admin_user.get("id") or "ADMIN")[:10]
    with db_cursor(commit=True) as cursor:
        if payload.title is not None or payload.department is not None or payload.status is not None:
            new_title = (payload.title or emp.get("Designation") or "Team Member")[:100]
            new_dept = (payload.department or emp.get("Department") or "Engineering")[:100]
            new_status = (
                (1 if payload.status.lower() != "inactive" else 0)
                if payload.status is not None
                else emp.get("EmployeeStatus", 1)
            )
            cursor.execute(
                """
                UPDATE ED.EmployeeMaster
                SET Designation = ?, Department = ?, EmployeeStatus = ?, UpdatedBy = ?, UpdatedDate = GETUTCDATE()
                WHERE EmployeeID = ?
                """,
                (new_title, new_dept, new_status, updated_by, emp_id),
            )

        if email and (payload.role is not None or payload.status is not None or payload.title is not None):
            signup = fetch_one(
                "SELECT TOP 1 id, roles, isActive, designation FROM Login.Signup WHERE LOWER(LTRIM(RTRIM(ISNULL(email, '')))) = ?",
                (email,),
            )
            if signup:
                next_role = normalize_role(payload.role) if payload.role is not None else signup.get("roles")
                next_active = (
                    (1 if payload.status.lower() != "inactive" else 0)
                    if payload.status is not None
                    else signup.get("isActive", 1)
                )
                next_desig = payload.title if payload.title is not None else signup.get("designation")
                cursor.execute(
                    """
                    UPDATE Login.Signup
                    SET roles = ?, isActive = ?, designation = ?, UpdatedDate = GETUTCDATE()
                    WHERE id = ?
                    """,
                    (next_role, next_active, next_desig, signup["id"]),
                )

    users = [u for u in _list_directory_users() if u["id"] == str(emp_id)]
    return {"user": users[0] if users else None}


@router.delete("/api/users/{user_id}")
def delete_user(
    user_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    if str(admin_user.get("id")) == str(user_id):
        raise HTTPException(status_code=400, detail="You cannot deactivate your own active Admin account.")
    if not user_id.isdigit():
        raise HTTPException(status_code=400, detail="Invalid user ID.")
    emp_id = int(user_id)
    emp = fetch_one("SELECT TOP 1 Email FROM ED.EmployeeMaster WHERE EmployeeID = ?", (emp_id,))
    if not emp:
        raise HTTPException(status_code=404, detail="User not found.")

    email = str(emp.get("Email") or "").strip().lower()
    with db_cursor(commit=True) as cursor:
        cursor.execute(
            "UPDATE ED.EmployeeMaster SET EmployeeStatus = 0, UpdatedDate = GETUTCDATE() WHERE EmployeeID = ?",
            (emp_id,),
        )
        if email:
            cursor.execute(
                "UPDATE Login.Signup SET isActive = 0, UpdatedDate = GETUTCDATE() WHERE LOWER(LTRIM(RTRIM(ISNULL(email, '')))) = ?",
                (email,),
            )
    return {"success": True}
