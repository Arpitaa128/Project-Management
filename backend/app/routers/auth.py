from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel

from ..config import COOKIE_SECURE
from ..database import db_cursor, fetch_one, is_identity_column, next_pk_value
from ..security import (
    AUTH_COOKIE_NAME,
    build_session_metadata,
    create_access_token,
    extract_token_from_request,
    get_current_user,
    get_inactivity_timeout_seconds,
    hash_password,
    normalize_role,
    renew_user_session,
    revoke_session,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class LoginRequest(BaseModel):
    email: Optional[str] = None
    username: Optional[str] = None
    password: str
    remember_me: bool = True


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    title: str = "Team Member"
    department: str = "Engineering"


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class RenewSessionRequest(BaseModel):
    remember_me: bool = True


def _resolve_employee_by_email(email: str) -> Optional[Dict[str, Any]]:
    clean = (email or "").strip().lower()
    if not clean:
        return None
    row = fetch_one(
        """
        SELECT TOP 1
            EmployeeID,
            FirstName,
            LastName,
            Designation,
            Department,
            Email,
            PhoneNumber,
            DateOfJoining,
            EmployeeStatus
        FROM ED.EmployeeMaster
        WHERE LOWER(LTRIM(RTRIM(ISNULL(Email, '')))) = ?
        """,
        (clean,),
    )
    if row:
        return row
    return fetch_one(
        """
        SELECT TOP 1
            EmployeeID,
            FirstName,
            LastName,
            JobTitle AS Designation,
            Department,
            Email,
            PhoneNumber,
            DateOfHire AS DateOfJoining,
            CASE WHEN LOWER(ISNULL(EmploymentStatus, 'active')) = 'inactive' THEN 0 ELSE 1 END AS EmployeeStatus
        FROM dbo.Employee
        WHERE LOWER(LTRIM(RTRIM(ISNULL(Email, '')))) = ?
        """,
        (clean,),
    )


def _resolve_role_for_user(user_id_str: str, email: str, fallback_role: str = "EMPLOYEE") -> str:
    # Check Login.UserInRole -> Login.Roles
    role_row = fetch_one(
        """
        SELECT TOP 1 r.RoleName
        FROM Login.UserInRole uir
        INNER JOIN Login.Roles r ON uir.RoleId = r.RoleID
        WHERE (LOWER(LTRIM(RTRIM(uir.UserId))) = ? OR LOWER(LTRIM(RTRIM(uir.UserId))) = ?)
          AND ISNULL(r.Active, 1) = 1
        """,
        (user_id_str.strip().lower(), email.strip().lower()),
    )
    if role_row and role_row.get("RoleName"):
        return normalize_role(role_row["RoleName"])

    if user_id_str.strip().isdigit():
        cfg_row = fetch_one(
            """
            SELECT TOP 1 COALESCE(lr.RoleName, mr.RoleName) AS RoleName
            FROM Config.UserRoleMapping urm
            LEFT JOIN Login.Roles lr ON urm.RoleID = lr.RoleID
            LEFT JOIN Master.Roles mr ON urm.RoleID = mr.RoleID
            WHERE urm.UserID = ? AND ISNULL(urm.IsActive, 1) = 1
            """,
            (int(user_id_str.strip()),),
        )
        if cfg_row and cfg_row.get("RoleName"):
            return normalize_role(cfg_row["RoleName"])

    return normalize_role(fallback_role)


def _format_user_response(
    user_id: str,
    name: str,
    email: str,
    role: str,
    title: str,
    department: str,
    status_str: str = "Active",
    phone: Optional[str] = None,
    join_date: Optional[str] = None,
    employee_id: Optional[int] = None,
) -> Dict[str, Any]:
    return {
        "id": str(employee_id if employee_id is not None else user_id),
        "employeeId": employee_id,
        "name": name.strip() or email,
        "email": email.strip(),
        "role": normalize_role(role),
        "title": title.strip() or "Team Member",
        "department": department.strip() or "Engineering",
        "avatar": "",
        "status": status_str,
        "phone": str(phone) if phone else None,
        "joinDate": str(join_date) if join_date else None,
    }


def _authenticate_against_sql_server(identifier: str, password: str) -> Dict[str, Any]:
    ident = identifier.strip().lower()

    # 1. Check Login.Signup (supports full-length bcrypt/pbkdf2 hashes and HR signup rows)
    signup_row = fetch_one(
        """
        SELECT TOP 1 id, first_name, last_name, email, password, roles, designation, isActive
        FROM Login.Signup
        WHERE LOWER(LTRIM(RTRIM(ISNULL(email, '')))) = ?
        """,
        (ident,),
    )
    if signup_row:
        if not bool(signup_row.get("isActive", True)):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is currently inactive. Please contact your Administrator.",
            )
        if not verify_password(password, signup_row.get("password")):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email/username or password.",
            )
        email = str(signup_row.get("email") or ident).strip()
        emp = _resolve_employee_by_email(email)
        full_name = f"{signup_row.get('first_name') or ''} {signup_row.get('last_name') or ''}".strip()
        if not full_name and emp:
            full_name = f"{emp.get('FirstName') or ''} {emp.get('LastName') or ''}".strip()
        role = _resolve_role_for_user(str(signup_row["id"]), email, str(signup_row.get("roles") or "EMPLOYEE"))
        emp_id = int(emp["EmployeeID"]) if emp and emp.get("EmployeeID") is not None else int(signup_row["id"])
        return _format_user_response(
            user_id=str(emp_id),
            employee_id=emp_id,
            name=full_name or email,
            email=email,
            role=role,
            title=str((emp or {}).get("Designation") or signup_row.get("designation") or "Team Member"),
            department=str((emp or {}).get("Department") or "Engineering"),
            phone=str((emp or {}).get("PhoneNumber") or "") or None,
            join_date=str((emp or {}).get("DateOfJoining") or "") or None,
        )

    # 2. Check Authentication.LoginDetails (existing HR auth table)
    auth_row = fetch_one(
        """
        SELECT TOP 1 UserID, Username, Password, EmailID, MobileNo, IsLocked, IsActive
        FROM Authentication.LoginDetails
        WHERE LOWER(LTRIM(RTRIM(ISNULL(EmailID, '')))) = ?
           OR LOWER(LTRIM(RTRIM(ISNULL(Username, '')))) = ?
        """,
        (ident, ident),
    )
    if auth_row:
        if auth_row.get("IsLocked"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account is locked. Please contact your Administrator.",
            )
        if auth_row.get("IsActive") is False or auth_row.get("IsActive") == 0:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is currently inactive. Please contact your Administrator.",
            )
        if not verify_password(password, auth_row.get("Password")):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email/username or password.",
            )
        email = str(auth_row.get("EmailID") or auth_row.get("Username") or ident).strip()
        uid_str = str(auth_row.get("UserID") or "").strip()
        emp = _resolve_employee_by_email(email)
        full_name = (
            f"{emp.get('FirstName') or ''} {emp.get('LastName') or ''}".strip()
            if emp
            else str(auth_row.get("Username") or email)
        )
        role = _resolve_role_for_user(uid_str, email, "EMPLOYEE")
        emp_id = int(emp["EmployeeID"]) if emp and emp.get("EmployeeID") is not None else (int(uid_str) if uid_str.isdigit() else None)
        return _format_user_response(
            user_id=str(emp_id if emp_id is not None else uid_str),
            employee_id=emp_id,
            name=full_name,
            email=email,
            role=role,
            title=str((emp or {}).get("Designation") or "Team Member"),
            department=str((emp or {}).get("Department") or "Engineering"),
            phone=str(auth_row.get("MobileNo") or (emp or {}).get("PhoneNumber") or "") or None,
            join_date=str((emp or {}).get("DateOfJoining") or "") or None,
        )

    # 3. Check Login.Users
    login_user = fetch_one(
        """
        SELECT TOP 1 Id, UserName, Password, IsLocked, IsActive
        FROM Login.Users
        WHERE LOWER(LTRIM(RTRIM(ISNULL(UserName, '')))) = ?
        """,
        (ident,),
    )
    if login_user:
        if login_user.get("IsLocked"):
            raise HTTPException(status_code=403, detail="This account is locked.")
        if login_user.get("IsActive") is False or login_user.get("IsActive") == 0:
            raise HTTPException(status_code=403, detail="Account is inactive.")
        if not verify_password(password, login_user.get("Password")):
            raise HTTPException(status_code=401, detail="Invalid email/username or password.")
        username = str(login_user.get("UserName") or ident).strip()
        emp = _resolve_employee_by_email(username)
        uid_str = str(login_user["Id"])
        role = _resolve_role_for_user(uid_str, username, "EMPLOYEE")
        full_name = (
            f"{emp.get('FirstName') or ''} {emp.get('LastName') or ''}".strip()
            if emp
            else username
        )
        emp_id = int(emp["EmployeeID"]) if emp and emp.get("EmployeeID") is not None else int(login_user["Id"])
        return _format_user_response(
            user_id=str(emp_id),
            employee_id=emp_id,
            name=full_name,
            email=str((emp or {}).get("Email") or username),
            role=role,
            title=str((emp or {}).get("Designation") or "Team Member"),
            department=str((emp or {}).get("Department") or "Engineering"),
        )

    # 4. Check dbo.auth_user (Django users)
    django_user = fetch_one(
        """
        SELECT TOP 1 id, username, email, password, first_name, last_name, is_superuser, is_staff, is_active
        FROM dbo.auth_user
        WHERE LOWER(LTRIM(RTRIM(ISNULL(email, '')))) = ?
           OR LOWER(LTRIM(RTRIM(ISNULL(username, '')))) = ?
        """,
        (ident, ident),
    )
    if django_user:
        if not bool(django_user.get("is_active", True)):
            raise HTTPException(status_code=403, detail="Account is inactive.")
        if not verify_password(password, django_user.get("password")):
            raise HTTPException(status_code=401, detail="Invalid email/username or password.")
        email = str(django_user.get("email") or django_user.get("username") or ident).strip()
        emp = _resolve_employee_by_email(email)
        fallback_role = "ADMIN" if django_user.get("is_superuser") else ("PROJECT_MANAGER" if django_user.get("is_staff") else "EMPLOYEE")
        role = _resolve_role_for_user(str(django_user["id"]), email, fallback_role)
        full_name = f"{django_user.get('first_name') or ''} {django_user.get('last_name') or ''}".strip()
        if not full_name and emp:
            full_name = f"{emp.get('FirstName') or ''} {emp.get('LastName') or ''}".strip()
        emp_id = int(emp["EmployeeID"]) if emp and emp.get("EmployeeID") is not None else int(django_user["id"])
        return _format_user_response(
            user_id=str(emp_id),
            employee_id=emp_id,
            name=full_name or email,
            email=email,
            role=role,
            title=str((emp or {}).get("Designation") or "Team Member"),
            department=str((emp or {}).get("Department") or "Engineering"),
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=f'No account registered with "{identifier.strip()}". Please verify your credentials.',
    )


def _set_auth_cookie(response: Response, token: str, remember_me: bool) -> None:
    response.set_cookie(
        key=AUTH_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="none" if COOKIE_SECURE else "lax",
        max_age=get_inactivity_timeout_seconds() if remember_me else None,
        path="/",
    )


@router.post("/login")
def login(payload: LoginRequest, response: Response) -> Dict[str, Any]:
    identifier = (payload.email or payload.username or "").strip()
    if not identifier or not payload.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter both email/username and password.",
        )

    user = _authenticate_against_sql_server(identifier, payload.password)
    token = create_access_token(user)
    _set_auth_cookie(response, token, payload.remember_me)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
        "session": build_session_metadata(token),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, response: Response) -> Dict[str, Any]:
    clean_name = payload.name.strip()
    clean_email = payload.email.strip()
    clean_lower = clean_email.lower()
    if not clean_name or not clean_email:
        raise HTTPException(status_code=400, detail="Full name and email are required.")
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters long.")

    existing = fetch_one(
        """
        SELECT TOP 1 1 AS found FROM Login.Signup WHERE LOWER(LTRIM(RTRIM(ISNULL(email, '')))) = ?
        UNION ALL
        SELECT TOP 1 1 AS found FROM Authentication.LoginDetails WHERE LOWER(LTRIM(RTRIM(ISNULL(EmailID, '')))) = ?
        """,
        (clean_lower, clean_lower),
    )
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email address already exists.")

    name_parts = clean_name.split(" ", 1)
    first_name = name_parts[0][:50]
    last_name = (name_parts[1] if len(name_parts) > 1 else "")[:50]
    hashed = hash_password(payload.password)

    with db_cursor(commit=True) as cursor:
        if is_identity_column(cursor, "ED.EmployeeMaster", "EmployeeID"):
            cursor.execute(
                """
                INSERT INTO ED.EmployeeMaster
                    (FirstName, LastName, Designation, Department, Email, EmployeeCode, CreatedBy, CreatedDate, EmployeeStatus)
                OUTPUT INSERTED.EmployeeID
                VALUES (?, ?, ?, ?, ?, ?, 'SELF', GETUTCDATE(), 1)
                """,
                (
                    first_name,
                    last_name,
                    payload.title.strip()[:100] or "Team Member",
                    payload.department.strip()[:100] or "Engineering",
                    clean_email[:100],
                    f"EMP{int(next_pk_value(cursor, 'ED.EmployeeMaster', 'EmployeeID')):05d}"[:10],
                ),
            )
            emp_id = int(cursor.fetchone()[0])
        else:
            emp_id = next_pk_value(cursor, "ED.EmployeeMaster", "EmployeeID")
            cursor.execute(
                """
                INSERT INTO ED.EmployeeMaster
                    (EmployeeID, FirstName, LastName, Designation, Department, Email, EmployeeCode, CreatedBy, CreatedDate, EmployeeStatus)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'SELF', GETUTCDATE(), 1)
                """,
                (
                    emp_id,
                    first_name,
                    last_name,
                    payload.title.strip()[:100] or "Team Member",
                    payload.department.strip()[:100] or "Engineering",
                    clean_email[:100],
                    f"EMP{emp_id:05d}"[:10],
                ),
            )

        if is_identity_column(cursor, "Login.Signup", "id"):
            cursor.execute(
                """
                INSERT INTO Login.Signup
                    (first_name, last_name, email, password, roles, designation, isActive, isFirstLogin, CreatedDate)
                VALUES (?, ?, ?, ?, 'EMPLOYEE', ?, 1, 0, GETUTCDATE())
                """,
                (first_name, last_name, clean_email, hashed, payload.title.strip() or "Team Member"),
            )
        else:
            signup_id = next_pk_value(cursor, "Login.Signup", "id")
            cursor.execute(
                """
                INSERT INTO Login.Signup
                    (id, first_name, last_name, email, password, roles, designation, isActive, isFirstLogin, CreatedDate)
                VALUES (?, ?, ?, ?, ?, 'EMPLOYEE', ?, 1, 0, GETUTCDATE())
                """,
                (signup_id, first_name, last_name, clean_email, hashed, payload.title.strip() or "Team Member"),
            )

    user = _format_user_response(
        user_id=str(emp_id),
        employee_id=emp_id,
        name=clean_name,
        email=clean_email,
        role="EMPLOYEE",
        title=payload.title.strip() or "Team Member",
        department=payload.department.strip() or "Engineering",
    )
    token = create_access_token(user)
    _set_auth_cookie(response, token, True)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
        "session": build_session_metadata(token),
    }


@router.get("/me")
def me(request: Request, current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    token = extract_token_from_request(request) or ""
    return {
        "user": current_user,
        "session": build_session_metadata(token),
    }


@router.post("/session/renew")
@router.post("/refresh")
def renew_session(
    request: Request,
    response: Response,
    payload: Optional[RenewSessionRequest] = None,
) -> Dict[str, Any]:
    token = extract_token_from_request(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    new_token, user, session_meta = renew_user_session(token)
    remember_me = payload.remember_me if payload is not None else True
    _set_auth_cookie(response, new_token, remember_me)
    return {
        "access_token": new_token,
        "token_type": "bearer",
        "user": user,
        "session": session_meta,
    }


@router.post("/logout")
def logout(request: Request, response: Response) -> Dict[str, Any]:
    revoke_session(extract_token_from_request(request))
    response.delete_cookie(key=AUTH_COOKIE_NAME, path="/")
    return {"success": True}


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    if len(payload.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters long.")
    email = current_user["email"].strip().lower()
    signup_row = fetch_one(
        "SELECT TOP 1 id, password FROM Login.Signup WHERE LOWER(LTRIM(RTRIM(ISNULL(email, '')))) = ?",
        (email,),
    )
    if signup_row:
        if not verify_password(payload.current_password, signup_row.get("password")):
            raise HTTPException(status_code=400, detail="Current password does not match.")
        with db_cursor(commit=True) as cursor:
            cursor.execute(
                "UPDATE Login.Signup SET password = ?, UpdatedDate = GETUTCDATE() WHERE id = ?",
                (hash_password(payload.new_password), signup_row["id"]),
            )
        return {"success": True}

    auth_row = fetch_one(
        "SELECT TOP 1 UserID, Password FROM Authentication.LoginDetails WHERE LOWER(LTRIM(RTRIM(ISNULL(EmailID, '')))) = ?",
        (email,),
    )
    if auth_row:
        if not verify_password(payload.current_password, auth_row.get("Password")):
            raise HTTPException(status_code=400, detail="Current password does not match.")
        # Authentication.LoginDetails.Password is nvarchar(50); store a 44-char SHA-256 or update Login.Signup
        raise HTTPException(
            status_code=400,
            detail="Legacy HR LoginDetails password updates must be managed through HR directory or Login.Signup.",
        )

    raise HTTPException(status_code=404, detail="User login record not found.")
