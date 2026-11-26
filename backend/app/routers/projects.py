from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from ..database import db_cursor, fetch_all, fetch_one, is_identity_column, next_pk_value
from ..notifications_service import create_notification, ws_manager
from ..security import get_current_user, require_admin

router = APIRouter(tags=["Projects, Team, Milestones & Tasks"])


class TeamMemberIn(BaseModel):
    employeeId: Optional[str] = None
    name: str
    email: Optional[str] = ""
    role: str
    allocationPercentage: int = 50


class MilestoneIn(BaseModel):
    id: Optional[str] = None
    milestoneNumber: Optional[str] = None
    name: str
    dueDate: Optional[str] = None


class TaskIn(BaseModel):
    id: Optional[str] = None
    milestoneId: Optional[str] = None
    name: str
    assignedToId: Optional[str] = None
    dueDate: Optional[str] = None
    status: str = "Planned"


class CreateProjectIn(BaseModel):
    name: str
    client: str = ""
    clientId: Optional[str] = None
    projectManagerId: Optional[str] = None
    projectManagerName: str = ""
    description: str = ""
    startDate: str = ""
    endDate: str = ""
    priority: str = "Medium"
    status: str = "Active"
    teamMembers: List[TeamMemberIn] = []
    milestones: List[MilestoneIn] = []
    tasks: List[TaskIn] = []


class UpdateProjectIn(BaseModel):
    name: Optional[str] = None
    client: Optional[str] = None
    clientId: Optional[str] = None
    projectManagerId: Optional[str] = None
    startDate: Optional[str] = None
    endDate: Optional[str] = None
    priority: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None


class TeamMemberUpdateIn(BaseModel):
    role: Optional[str] = None
    allocationPercentage: Optional[int] = None


class MilestoneUpdateIn(BaseModel):
    name: Optional[str] = None
    dueDate: Optional[str] = None


class TaskUpdateIn(BaseModel):
    name: Optional[str] = None
    status: Optional[str] = None
    dueDate: Optional[str] = None
    assignedToId: Optional[str] = None
    milestoneId: Optional[str] = None


def _parse_date_or_default(raw: Optional[str], fallback: Optional[date] = None) -> Optional[date]:
    text = (raw or "").strip()
    if not text:
        return fallback
    try:
        return date.fromisoformat(text[:10])
    except ValueError:
        return fallback


def _task_progress(status_str: str) -> int:
    s = (status_str or "").strip().lower()
    if s in ("completed", "done"):
        return 100
    if s == "in review":
        return 80
    if s == "in progress":
        return 50
    return 0


def _effective_task_status(raw_status: str, due_dt: Optional[date]) -> str:
    s = (raw_status or "Planned").strip()
    if s.lower() not in ("completed", "done") and due_dt and due_dt < date.today():
        return "Overdue"
    return s


def _compute_milestone_status(tasks_for_ms: List[Dict[str, Any]], due_dt: Optional[date]) -> Dict[str, Any]:
    if not tasks_for_ms:
        if due_dt and due_dt < date.today():
            return {"status": "Overdue", "progress": 0}
        return {"status": "Planned", "progress": 0}
    total_prog = sum(_task_progress(t["status"]) for t in tasks_for_ms)
    progress = round(total_prog / len(tasks_for_ms))
    if all(t["status"].lower() in ("completed", "done") for t in tasks_for_ms):
        return {"status": "Completed", "progress": 100}
    if any(t["status"] == "Overdue" for t in tasks_for_ms) or (due_dt and due_dt < date.today()):
        return {"status": "At Risk", "progress": progress}
    if any(t["status"] in ("In Progress", "In Review") for t in tasks_for_ms) or progress > 0:
        return {"status": "In Progress", "progress": progress}
    return {"status": "Planned", "progress": progress}


def _hydrate_projects(project_rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    if not project_rows:
        return []

    project_ids = [int(p["ProjectID"]) for p in project_rows]
    placeholders = ",".join("?" for _ in project_ids)

    # Employee lookup for names/emails
    emp_rows = fetch_all(
        "SELECT EmployeeID, FirstName, LastName, Email FROM ED.EmployeeMaster"
    )
    emp_map: Dict[int, Dict[str, str]] = {}
    for e in emp_rows:
        emp_map[int(e["EmployeeID"])] = {
            "name": f"{e.get('FirstName') or ''} {e.get('LastName') or ''}".strip() or f"Employee #{e['EmployeeID']}",
            "email": str(e.get("Email") or "").strip(),
        }

    team_rows = fetch_all(
        f"""
        SELECT ProjectTeamID, ProjectID, EmployeeID, MemberName, MemberEmail, TeamRole, AllocationPercentage
        FROM dbo.ProjectManagement_ProjectTeam
        WHERE ProjectID IN ({placeholders})
        ORDER BY ProjectTeamID ASC
        """,
        tuple(project_ids),
    )

    milestone_rows = fetch_all(
        f"""
        SELECT MilestoneID, ProjectID, MilestoneName, DueDate
        FROM dbo.ProjectManagement_Milestones
        WHERE ProjectID IN ({placeholders})
        ORDER BY MilestoneID ASC
        """,
        tuple(project_ids),
    )

    milestone_ids = [int(m["MilestoneID"]) for m in milestone_rows]
    task_rows: List[Dict[str, Any]] = []
    if milestone_ids:
        ms_placeholders = ",".join("?" for _ in milestone_ids)
        task_rows = fetch_all(
            f"""
            SELECT TaskID, MilestoneID, TaskName, AssignedTo, DueDate, Status, CreatedDate
            FROM dbo.ProjectManagement_Tasks
            WHERE MilestoneID IN ({ms_placeholders})
            ORDER BY TaskID ASC
            """,
            tuple(milestone_ids),
        )

    tasks_by_milestone: Dict[int, List[Dict[str, Any]]] = {}
    for t in task_rows:
        ms_id = int(t["MilestoneID"])
        assigned_id = int(t["AssignedTo"]) if t.get("AssignedTo") is not None else None
        assigned_info = emp_map.get(assigned_id or -1, {})
        due_dt = t.get("DueDate")
        due_date_obj = due_dt if isinstance(due_dt, date) else _parse_date_or_default(str(due_dt or ""))
        eff_status = _effective_task_status(str(t.get("Status") or "Planned"), due_date_obj)
        tasks_by_milestone.setdefault(ms_id, []).append(
            {
                "id": str(t["TaskID"]),
                "projectId": "",  # populated below
                "milestoneId": str(ms_id),
                "name": str(t.get("TaskName") or ""),
                "description": "",
                "type": "Development",
                "priority": "Medium",
                "assignedToId": str(assigned_id) if assigned_id is not None else "",
                "assignedToName": assigned_info.get("name") or "Unassigned",
                "assignedToAvatar": "",
                "startDate": str(t.get("CreatedDate") or "")[:10],
                "dueDate": due_date_obj.isoformat() if due_date_obj else "",
                "status": eff_status,
                "progress": _task_progress(eff_status),
                "estimatedHours": 0,
                "loggedHours": 0,
                "labels": [],
            }
        )

    team_by_project: Dict[int, List[Dict[str, Any]]] = {}
    for tm in team_rows:
        pid = int(tm["ProjectID"])
        eid = int(tm["EmployeeID"]) if tm.get("EmployeeID") is not None else None
        emp_info = emp_map.get(eid or -1, {})
        team_by_project.setdefault(pid, []).append(
            {
                "employeeId": str(eid) if eid is not None else f"team_{tm['ProjectTeamID']}",
                "projectTeamId": int(tm["ProjectTeamID"]),
                "name": str(tm.get("MemberName") or emp_info.get("name") or "Team Member"),
                "email": str(tm.get("MemberEmail") or emp_info.get("email") or ""),
                "role": str(tm.get("TeamRole") or "Team Member"),
                "allocationPercentage": int(tm.get("AllocationPercentage") or 0),
                "avatar": "",
            }
        )

    milestones_by_project: Dict[int, List[Dict[str, Any]]] = {}
    for idx_map, m in enumerate(milestone_rows):
        pid = int(m["ProjectID"])
        ms_id = int(m["MilestoneID"])
        due_dt = m.get("DueDate")
        due_date_obj = due_dt if isinstance(due_dt, date) else _parse_date_or_default(str(due_dt or ""))
        ms_tasks = tasks_by_milestone.get(ms_id, [])
        for task in ms_tasks:
            task["projectId"] = str(pid)
            task["labels"] = [str(m.get("MilestoneName") or "Milestone")]

        ms_stats = _compute_milestone_status(ms_tasks, due_date_obj)
        ms_list = milestones_by_project.setdefault(pid, [])
        ms_list.append(
            {
                "id": str(ms_id),
                "projectId": str(pid),
                "milestoneNumber": f"M{len(ms_list) + 1}",
                "name": str(m.get("MilestoneName") or ""),
                "description": "",
                "dueDate": due_date_obj.isoformat() if due_date_obj else "",
                "status": ms_stats["status"],
                "progress": ms_stats["progress"],
            }
        )

    hydrated: List[Dict[str, Any]] = []
    for p in project_rows:
        pid = int(p["ProjectID"])
        pm_id = int(p["ProjectManagerID"]) if p.get("ProjectManagerID") is not None else None
        pm_info = emp_map.get(pm_id or -1, {})
        team_list = team_by_project.get(pid, [])
        ms_list = milestones_by_project.get(pid, [])
        proj_tasks: List[Dict[str, Any]] = []
        for ms in ms_list:
            proj_tasks.extend(tasks_by_milestone.get(int(ms["id"]), []))

        if proj_tasks:
            progress = round(sum(t["progress"] for t in proj_tasks) / len(proj_tasks))
        else:
            progress = 100 if str(p.get("Status") or "").lower() == "completed" else 0

        avg_alloc = (
            round(sum(m["allocationPercentage"] for m in team_list) / len(team_list))
            if team_list
            else 0
        )

        hydrated.append(
            {
                "id": str(pid),
                "name": str(p.get("ProjectName") or ""),
                "client": str(p.get("CompanyText") or f"Client #{p.get('ClientID') or ''}").strip(),
                "clientId": str(p["ClientID"]) if p.get("ClientID") is not None else None,
                "projectManagerId": str(pm_id) if pm_id is not None else "",
                "projectManagerName": pm_info.get("name") or "Unassigned",
                "projectManagerAvatar": "",
                "description": str(p.get("Description") or ""),
                "startDate": str(p.get("StartDate") or "")[:10],
                "endDate": str(p.get("EndDate") or "")[:10],
                "priority": str(p.get("Priority") or "Medium"),
                "status": str(p.get("Status") or "Active"),
                "allocationPercentage": avg_alloc,
                "progress": progress,
                "teamMembers": team_list,
                "milestones": ms_list,
                "tasks": proj_tasks,
                "technologies": [],
            }
        )
    return hydrated


def _get_accessible_projects_for_user(current_user: Dict[str, Any]) -> List[Dict[str, Any]]:
    role = current_user.get("role")
    uid_str = str(current_user.get("employeeId") or current_user.get("id") or "")
    uid_int = int(uid_str) if uid_str.isdigit() else -1

    if role == "ADMIN":
        rows = fetch_all(
            """
            SELECT p.*, c.CompanyText
            FROM dbo.ProjectManagement_Projects p
            LEFT JOIN Master.CompanyMaster c ON p.ClientID = c.CompanyCode
            ORDER BY p.ProjectID DESC
            """
        )
    else:
        rows = fetch_all(
            """
            SELECT DISTINCT p.*, c.CompanyText
            FROM dbo.ProjectManagement_Projects p
            LEFT JOIN Master.CompanyMaster c ON p.ClientID = c.CompanyCode
            LEFT JOIN dbo.ProjectManagement_ProjectTeam pt ON pt.ProjectID = p.ProjectID
            WHERE p.ProjectManagerID = ? OR pt.EmployeeID = ?
            ORDER BY p.ProjectID DESC
            """,
            (uid_int, uid_int),
        )
    return _hydrate_projects(rows)


def _assert_project_access(project_id: int, current_user: Dict[str, Any], require_manage: bool = False) -> Dict[str, Any]:
    row = fetch_one(
        """
        SELECT p.*, c.CompanyText
        FROM dbo.ProjectManagement_Projects p
        LEFT JOIN Master.CompanyMaster c ON p.ClientID = c.CompanyCode
        WHERE p.ProjectID = ?
        """,
        (project_id,),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Project not found.")

    role = current_user.get("role")
    uid_str = str(current_user.get("employeeId") or current_user.get("id") or "")
    uid_int = int(uid_str) if uid_str.isdigit() else -1

    is_pm = int(row.get("ProjectManagerID") or -1) == uid_int
    if role == "ADMIN":
        return _hydrate_projects([row])[0]
    if require_manage:
        if role == "PROJECT_MANAGER" and is_pm:
            return _hydrate_projects([row])[0]
        raise HTTPException(status_code=403, detail="You do not have permission to modify this project.")

    is_member = fetch_one(
        "SELECT TOP 1 ProjectTeamID FROM dbo.ProjectManagement_ProjectTeam WHERE ProjectID = ? AND EmployeeID = ?",
        (project_id, uid_int),
    )
    if is_pm or is_member:
        return _hydrate_projects([row])[0]
    raise HTTPException(status_code=403, detail="You are not authorized to view this project.")


def _resolve_client_id(cursor, client_id_str: Optional[str], client_name: str, created_by: str) -> int:
    if client_id_str and client_id_str.isdigit():
        cursor.execute(
            "SELECT TOP 1 CompanyCode FROM Master.CompanyMaster WHERE CompanyCode = ?",
            (int(client_id_str),),
        )
        r = cursor.fetchone()
        if r:
            return int(r[0])

    clean_name = client_name.strip()
    if clean_name:
        cursor.execute(
            "SELECT TOP 1 CompanyCode FROM Master.CompanyMaster WHERE LOWER(LTRIM(RTRIM(CompanyText))) = ?",
            (clean_name.lower(),),
        )
        r = cursor.fetchone()
        if r:
            return int(r[0])

        next_code = next_pk_value(cursor, "Master.CompanyMaster", "CompanyCode")
        cursor.execute(
            """
            INSERT INTO Master.CompanyMaster (CompanyCode, CompanyText, IsActive, EffectiveFrom, CreatedBy, CreatedDate)
            VALUES (?, ?, 1, GETUTCDATE(), ?, GETUTCDATE())
            """,
            (next_code, clean_name[:30], created_by[:10]),
        )
        return next_code

    raise HTTPException(status_code=400, detail="Valid Client is required.")


def _resolve_employee_id(cursor, raw_id: Optional[str], raw_name: str) -> Optional[int]:
    if raw_id and raw_id.isdigit():
        cursor.execute("SELECT TOP 1 EmployeeID FROM ED.EmployeeMaster WHERE EmployeeID = ?", (int(raw_id),))
        r = cursor.fetchone()
        if r:
            return int(r[0])
    clean_name = (raw_name or "").strip().lower()
    if clean_name:
        cursor.execute(
            """
            SELECT TOP 1 EmployeeID
            FROM ED.EmployeeMaster
            WHERE LOWER(LTRIM(RTRIM(ISNULL(FirstName, '') + ' ' + ISNULL(LastName, '')))) = ?
               OR LOWER(LTRIM(RTRIM(ISNULL(Email, '')))) = ?
            """,
            (clean_name, clean_name),
        )
        r = cursor.fetchone()
        if r:
            return int(r[0])
    return None


@router.get("/api/projects")
def list_projects(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    projects = _get_accessible_projects_for_user(current_user)
    return {"projects": projects}


@router.get("/api/projects/{project_id}")
def get_project(project_id: int, current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    proj = _assert_project_access(project_id, current_user, require_manage=False)
    return {"project": proj}


@router.post("/api/projects", status_code=status.HTTP_201_CREATED)
async def create_project(
    payload: CreateProjectIn,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Project Name is required.")

    start_dt = _parse_date_or_default(payload.startDate, date.today())
    end_dt = _parse_date_or_default(payload.endDate, start_dt)
    if start_dt and end_dt and end_dt < start_dt:
        raise HTTPException(status_code=400, detail="End Date cannot be earlier than Start Date.")

    created_by_int = int(admin_user["id"]) if str(admin_user["id"]).isdigit() else None
    created_by_str = str(admin_user.get("id") or "ADMIN")
    pending_notifications: List[Dict[str, Any]] = []

    with db_cursor(commit=True) as cursor:
        client_id = _resolve_client_id(cursor, payload.clientId, payload.client, created_by_str)
        pm_id = _resolve_employee_id(cursor, payload.projectManagerId, payload.projectManagerName)
        if pm_id is None:
            if created_by_int is None:
                raise HTTPException(status_code=400, detail="Valid Project Manager employee is required.")
            pm_id = created_by_int

        if is_identity_column(cursor, "dbo.ProjectManagement_Projects", "ProjectID"):
            cursor.execute(
                """
                INSERT INTO dbo.ProjectManagement_Projects
                    (ProjectName, ClientID, ProjectManagerID, StartDate, EndDate, Priority, Description, Status, CreatedBy, CreatedDate)
                OUTPUT INSERTED.ProjectID
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, GETUTCDATE())
                """,
                (
                    clean_name[:200],
                    client_id,
                    pm_id,
                    start_dt,
                    end_dt,
                    (payload.priority or "Medium")[:20],
                    payload.description,
                    (payload.status or "Active")[:20],
                    created_by_int,
                ),
            )
            project_id = int(cursor.fetchone()[0])
        else:
            project_id = next_pk_value(cursor, "dbo.ProjectManagement_Projects", "ProjectID")
            cursor.execute(
                """
                INSERT INTO dbo.ProjectManagement_Projects
                    (ProjectID, ProjectName, ClientID, ProjectManagerID, StartDate, EndDate, Priority, Description, Status, CreatedBy, CreatedDate)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, GETUTCDATE())
                """,
                (
                    project_id,
                    clean_name[:200],
                    client_id,
                    pm_id,
                    start_dt,
                    end_dt,
                    (payload.priority or "Medium")[:20],
                    payload.description,
                    (payload.status or "Active")[:20],
                    created_by_int,
                ),
            )

        # Insert Team Members (preventing duplicate employee IDs)
        seen_emp_ids = set()
        for member in payload.teamMembers:
            emp_id = _resolve_employee_id(cursor, member.employeeId, member.name)
            if emp_id is not None:
                if emp_id in seen_emp_ids:
                    continue
                seen_emp_ids.add(emp_id)

            alloc = max(1, min(100, int(member.allocationPercentage or 50)))
            if is_identity_column(cursor, "dbo.ProjectManagement_ProjectTeam", "ProjectTeamID"):
                cursor.execute(
                    """
                    INSERT INTO dbo.ProjectManagement_ProjectTeam
                        (ProjectID, EmployeeID, MemberName, MemberEmail, TeamRole, AllocationPercentage, CreatedDate)
                    VALUES (?, ?, ?, ?, ?, ?, GETUTCDATE())
                    """,
                    (
                        project_id,
                        emp_id,
                        member.name[:200],
                        (member.email or "")[:255],
                        (member.role or "Team Member")[:100],
                        alloc,
                    ),
                )
            else:
                pt_id = next_pk_value(cursor, "dbo.ProjectManagement_ProjectTeam", "ProjectTeamID")
                cursor.execute(
                    """
                    INSERT INTO dbo.ProjectManagement_ProjectTeam
                        (ProjectTeamID, ProjectID, EmployeeID, MemberName, MemberEmail, TeamRole, AllocationPercentage, CreatedDate)
                    VALUES (?, ?, ?, ?, ?, ?, ?, GETUTCDATE())
                    """,
                    (
                        pt_id,
                        project_id,
                        emp_id,
                        member.name[:200],
                        (member.email or "")[:255],
                        (member.role or "Team Member")[:100],
                        alloc,
                    ),
                )

            if emp_id is not None:
                pending_notifications.append(
                    {
                        "recipient": str(emp_id),
                        "title": "Project Assigned",
                        "message": f'You were assigned to "{clean_name}" as {member.role} ({alloc}%).',
                        "event_type": "PROJECT_ASSIGNED",
                        "project_id": project_id,
                        "project_name": clean_name,
                    }
                )

        # Insert Milestones & map temporary client milestone IDs -> SQL MilestoneIDs
        ms_id_map: Dict[str, int] = {}
        for ms in payload.milestones:
            ms_due = _parse_date_or_default(ms.dueDate, end_dt)
            if is_identity_column(cursor, "dbo.ProjectManagement_Milestones", "MilestoneID"):
                cursor.execute(
                    """
                    INSERT INTO dbo.ProjectManagement_Milestones
                        (ProjectID, MilestoneName, DueDate, CreatedDate)
                    OUTPUT INSERTED.MilestoneID
                    VALUES (?, ?, ?, GETUTCDATE())
                    """,
                    (project_id, ms.name.strip()[:200], ms_due),
                )
                db_ms_id = int(cursor.fetchone()[0])
            else:
                db_ms_id = next_pk_value(cursor, "dbo.ProjectManagement_Milestones", "MilestoneID")
                cursor.execute(
                    """
                    INSERT INTO dbo.ProjectManagement_Milestones
                        (MilestoneID, ProjectID, MilestoneName, DueDate, CreatedDate)
                    VALUES (?, ?, ?, ?, GETUTCDATE())
                    """,
                    (db_ms_id, project_id, ms.name.strip()[:200], ms_due),
                )
            if ms.id:
                ms_id_map[ms.id] = db_ms_id

        default_ms_id = next(iter(ms_id_map.values()), None)
        if payload.tasks and default_ms_id is None:
            # Ensure a milestone exists if tasks were passed without a milestone
            if is_identity_column(cursor, "dbo.ProjectManagement_Milestones", "MilestoneID"):
                cursor.execute(
                    """
                    INSERT INTO dbo.ProjectManagement_Milestones (ProjectID, MilestoneName, DueDate, CreatedDate)
                    OUTPUT INSERTED.MilestoneID
                    VALUES (?, 'General Milestone', ?, GETUTCDATE())
                    """,
                    (project_id, end_dt),
                )
                default_ms_id = int(cursor.fetchone()[0])
            else:
                default_ms_id = next_pk_value(cursor, "dbo.ProjectManagement_Milestones", "MilestoneID")
                cursor.execute(
                    """
                    INSERT INTO dbo.ProjectManagement_Milestones (MilestoneID, ProjectID, MilestoneName, DueDate, CreatedDate)
                    VALUES (?, ?, 'General Milestone', ?, GETUTCDATE())
                    """,
                    (default_ms_id, project_id, end_dt),
                )

        for task in payload.tasks:
            target_ms_id = ms_id_map.get(task.milestoneId or "", default_ms_id)
            if target_ms_id is None:
                continue
            assignee_emp_id = _resolve_employee_id(cursor, task.assignedToId, "")
            task_due = _parse_date_or_default(task.dueDate, end_dt)
            if is_identity_column(cursor, "dbo.ProjectManagement_Tasks", "TaskID"):
                cursor.execute(
                    """
                    INSERT INTO dbo.ProjectManagement_Tasks
                        (MilestoneID, TaskName, AssignedTo, DueDate, Status, CreatedDate)
                    OUTPUT INSERTED.TaskID
                    VALUES (?, ?, ?, ?, ?, GETUTCDATE())
                    """,
                    (
                        target_ms_id,
                        task.name.strip()[:300],
                        assignee_emp_id,
                        task_due,
                        (task.status or "Planned")[:30],
                    ),
                )
                db_task_id = int(cursor.fetchone()[0])
            else:
                db_task_id = next_pk_value(cursor, "dbo.ProjectManagement_Tasks", "TaskID")
                cursor.execute(
                    """
                    INSERT INTO dbo.ProjectManagement_Tasks
                        (TaskID, MilestoneID, TaskName, AssignedTo, DueDate, Status, CreatedDate)
                    VALUES (?, ?, ?, ?, ?, ?, GETUTCDATE())
                    """,
                    (
                        db_task_id,
                        target_ms_id,
                        task.name.strip()[:300],
                        assignee_emp_id,
                        task_due,
                        (task.status or "Planned")[:30],
                    ),
                )

            if assignee_emp_id is not None:
                pending_notifications.append(
                    {
                        "recipient": str(assignee_emp_id),
                        "title": "Task Assigned",
                        "message": f'New task "{task.name.strip()}" assigned (Due: {task_due}).',
                        "event_type": "TASK_ASSIGNED",
                        "project_id": project_id,
                        "project_name": clean_name,
                        "milestone_id": target_ms_id,
                        "task_id": db_task_id,
                        "task_name": task.name.strip(),
                    }
                )

        pending_notifications.append(
            {
                "recipient": str(pm_id),
                "title": "Project Assigned",
                "message": f'You are assigned as Project Manager for "{clean_name}".',
                "event_type": "PROJECT_ASSIGNED",
                "project_id": project_id,
                "project_name": clean_name,
            }
        )

    for item in pending_notifications:
        notif = create_notification(
            recipient_user_id=item["recipient"],
            title=item["title"],
            message=item["message"],
            event_type=item["event_type"],
            created_by=created_by_str,
            project_id=item.get("project_id"),
            project_name=item.get("project_name"),
            milestone_id=item.get("milestone_id"),
            task_id=item.get("task_id"),
            task_name=item.get("task_name"),
        )
        if notif:
            await ws_manager.send_to_user(item["recipient"], {"notification": notif})

    created = _assert_project_access(project_id, admin_user, require_manage=False)
    return {"project": created}


@router.patch("/api/projects/{project_id}")
def update_project(
    project_id: int,
    payload: UpdateProjectIn,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    existing = _assert_project_access(project_id, current_user, require_manage=True)
    with db_cursor(commit=True) as cursor:
        client_id = int(existing["clientId"]) if existing.get("clientId") else 1
        if payload.clientId or payload.client:
            client_id = _resolve_client_id(
                cursor, payload.clientId, payload.client or existing["client"], str(current_user["id"])
            )
        pm_id = int(existing["projectManagerId"]) if existing.get("projectManagerId") else int(current_user["id"])
        if payload.projectManagerId and payload.projectManagerId.isdigit():
            pm_id = int(payload.projectManagerId)

        start_dt = _parse_date_or_default(payload.startDate, _parse_date_or_default(existing["startDate"], date.today()))
        end_dt = _parse_date_or_default(payload.endDate, _parse_date_or_default(existing["endDate"], start_dt))
        if start_dt and end_dt and end_dt < start_dt:
            raise HTTPException(status_code=400, detail="End Date cannot be earlier than Start Date.")

        cursor.execute(
            """
            UPDATE dbo.ProjectManagement_Projects
            SET ProjectName = ?, ClientID = ?, ProjectManagerID = ?, StartDate = ?, EndDate = ?,
                Priority = ?, Description = ?, Status = ?, UpdatedDate = GETUTCDATE()
            WHERE ProjectID = ?
            """,
            (
                (payload.name or existing["name"])[:200],
                client_id,
                pm_id,
                start_dt,
                end_dt,
                (payload.priority or existing["priority"] or "Medium")[:20],
                payload.description if payload.description is not None else existing["description"],
                (payload.status or existing["status"] or "Active")[:20],
                project_id,
            ),
        )
    return {"project": _assert_project_access(project_id, current_user, require_manage=False)}


@router.delete("/api/projects/{project_id}")
def delete_project(
    project_id: int,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    _assert_project_access(project_id, admin_user, require_manage=True)
    with db_cursor(commit=True) as cursor:
        cursor.execute(
            """
            DELETE t
            FROM dbo.ProjectManagement_Tasks t
            INNER JOIN dbo.ProjectManagement_Milestones m ON t.MilestoneID = m.MilestoneID
            WHERE m.ProjectID = ?
            """,
            (project_id,),
        )
        cursor.execute("DELETE FROM dbo.ProjectManagement_Milestones WHERE ProjectID = ?", (project_id,))
        cursor.execute("DELETE FROM dbo.ProjectManagement_ProjectTeam WHERE ProjectID = ?", (project_id,))
        cursor.execute("DELETE FROM dbo.ProjectManagement_Projects WHERE ProjectID = ?", (project_id,))
    return {"success": True}


# ---------------- TEAM MANAGEMENT ----------------
@router.post("/api/projects/{project_id}/team", status_code=status.HTTP_201_CREATED)
async def add_team_member(
    project_id: int,
    payload: TeamMemberIn,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    proj = _assert_project_access(project_id, current_user, require_manage=True)
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Team member name is required.")
    alloc = int(payload.allocationPercentage)
    if alloc < 1 or alloc > 100:
        raise HTTPException(status_code=400, detail="Allocation percentage must be between 1 and 100.")

    with db_cursor(commit=True) as cursor:
        emp_id = _resolve_employee_id(cursor, payload.employeeId, clean_name)
        if emp_id is not None:
            cursor.execute(
                "SELECT TOP 1 ProjectTeamID FROM dbo.ProjectManagement_ProjectTeam WHERE ProjectID = ? AND EmployeeID = ?",
                (project_id, emp_id),
            )
            if cursor.fetchone():
                raise HTTPException(status_code=409, detail="This employee is already assigned to the project.")
        else:
            cursor.execute(
                "SELECT TOP 1 ProjectTeamID FROM dbo.ProjectManagement_ProjectTeam WHERE ProjectID = ? AND LOWER(LTRIM(RTRIM(ISNULL(MemberName, '')))) = ?",
                (project_id, clean_name.lower()),
            )
            if cursor.fetchone():
                raise HTTPException(status_code=409, detail="This team member is already assigned to the project.")

        if is_identity_column(cursor, "dbo.ProjectManagement_ProjectTeam", "ProjectTeamID"):
            cursor.execute(
                """
                INSERT INTO dbo.ProjectManagement_ProjectTeam
                    (ProjectID, EmployeeID, MemberName, MemberEmail, TeamRole, AllocationPercentage, CreatedDate)
                VALUES (?, ?, ?, ?, ?, ?, GETUTCDATE())
                """,
                (project_id, emp_id, clean_name[:200], (payload.email or "")[:255], payload.role[:100], alloc),
            )
        else:
            pt_id = next_pk_value(cursor, "dbo.ProjectManagement_ProjectTeam", "ProjectTeamID")
            cursor.execute(
                """
                INSERT INTO dbo.ProjectManagement_ProjectTeam
                    (ProjectTeamID, ProjectID, EmployeeID, MemberName, MemberEmail, TeamRole, AllocationPercentage, CreatedDate)
                VALUES (?, ?, ?, ?, ?, ?, ?, GETUTCDATE())
                """,
                (pt_id, project_id, emp_id, clean_name[:200], (payload.email or "")[:255], payload.role[:100], alloc),
            )

    if emp_id is not None:
        notif = create_notification(
            recipient_user_id=str(emp_id),
            title="Team Assignment Added",
            message=f'You were added to "{proj["name"]}" as {payload.role} ({alloc}%).',
            event_type="PROJECT_ASSIGNED",
            created_by=current_user["id"],
            project_id=project_id,
            project_name=proj["name"],
        )
        if notif:
            await ws_manager.send_to_user(str(emp_id), {"notification": notif})

    return {"project": _assert_project_access(project_id, current_user, require_manage=False)}


@router.patch("/api/projects/{project_id}/team/{member_key}")
def update_team_member(
    project_id: int,
    member_key: str,
    payload: TeamMemberUpdateIn,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    _assert_project_access(project_id, current_user, require_manage=True)
    if payload.allocationPercentage is not None and (
        payload.allocationPercentage < 1 or payload.allocationPercentage > 100
    ):
        raise HTTPException(status_code=400, detail="Allocation percentage must be between 1 and 100.")

    if member_key.startswith("team_") and member_key[5:].isdigit():
        existing = fetch_one(
            "SELECT TOP 1 ProjectTeamID, TeamRole, AllocationPercentage FROM dbo.ProjectManagement_ProjectTeam WHERE ProjectID = ? AND ProjectTeamID = ?",
            (project_id, int(member_key[5:])),
        )
    elif member_key.isdigit():
        key_int = int(member_key)
        existing = fetch_one(
            "SELECT TOP 1 ProjectTeamID, TeamRole, AllocationPercentage FROM dbo.ProjectManagement_ProjectTeam WHERE ProjectID = ? AND (EmployeeID = ? OR (EmployeeID IS NULL AND ProjectTeamID = ?))",
            (project_id, key_int, key_int),
        )
    else:
        existing = None

    if not existing:
        raise HTTPException(status_code=404, detail="Team member assignment not found.")

    with db_cursor(commit=True) as cursor:
        cursor.execute(
            """
            UPDATE dbo.ProjectManagement_ProjectTeam
            SET TeamRole = ?, AllocationPercentage = ?
            WHERE ProjectID = ? AND ProjectTeamID = ?
            """,
            (
                (payload.role or existing["TeamRole"])[:100],
                payload.allocationPercentage if payload.allocationPercentage is not None else existing["AllocationPercentage"],
                project_id,
                int(existing["ProjectTeamID"]),
            ),
        )
    return {"project": _assert_project_access(project_id, current_user, require_manage=False)}


@router.delete("/api/projects/{project_id}/team/{member_key}")
async def remove_team_member(
    project_id: int,
    member_key: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    proj = _assert_project_access(project_id, current_user, require_manage=True)
    if member_key.startswith("team_") and member_key[5:].isdigit():
        existing = fetch_one(
            "SELECT TOP 1 ProjectTeamID, EmployeeID FROM dbo.ProjectManagement_ProjectTeam WHERE ProjectID = ? AND ProjectTeamID = ?",
            (project_id, int(member_key[5:])),
        )
    elif member_key.isdigit():
        key_int = int(member_key)
        existing = fetch_one(
            "SELECT TOP 1 ProjectTeamID, EmployeeID FROM dbo.ProjectManagement_ProjectTeam WHERE ProjectID = ? AND (EmployeeID = ? OR (EmployeeID IS NULL AND ProjectTeamID = ?))",
            (project_id, key_int, key_int),
        )
    else:
        existing = None

    if not existing:
        raise HTTPException(status_code=404, detail="Team member assignment not found.")

    with db_cursor(commit=True) as cursor:
        cursor.execute(
            "DELETE FROM dbo.ProjectManagement_ProjectTeam WHERE ProjectID = ? AND ProjectTeamID = ?",
            (project_id, int(existing["ProjectTeamID"])),
        )
    emp_id = existing.get("EmployeeID")
    if emp_id is not None:
        notif = create_notification(
            recipient_user_id=str(emp_id),
            title="Team Assignment Removed",
            message=f'You were removed from project "{proj["name"]}".',
            event_type="PROJECT_UPDATED",
            created_by=current_user["id"],
            project_id=project_id,
            project_name=proj["name"],
        )
        if notif:
            await ws_manager.send_to_user(str(emp_id), {"notification": notif})
    return {"project": _assert_project_access(project_id, current_user, require_manage=False)}


# ---------------- MILESTONES ----------------
@router.post("/api/projects/{project_id}/milestones", status_code=status.HTTP_201_CREATED)
def create_milestone(
    project_id: int,
    payload: MilestoneIn,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    _assert_project_access(project_id, current_user, require_manage=True)
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Milestone name is required.")
    due_dt = _parse_date_or_default(payload.dueDate, date.today())

    with db_cursor(commit=True) as cursor:
        if is_identity_column(cursor, "dbo.ProjectManagement_Milestones", "MilestoneID"):
            cursor.execute(
                """
                INSERT INTO dbo.ProjectManagement_Milestones (ProjectID, MilestoneName, DueDate, CreatedDate)
                VALUES (?, ?, ?, GETUTCDATE())
                """,
                (project_id, clean_name[:200], due_dt),
            )
        else:
            ms_id = next_pk_value(cursor, "dbo.ProjectManagement_Milestones", "MilestoneID")
            cursor.execute(
                """
                INSERT INTO dbo.ProjectManagement_Milestones (MilestoneID, ProjectID, MilestoneName, DueDate, CreatedDate)
                VALUES (?, ?, ?, ?, GETUTCDATE())
                """,
                (ms_id, project_id, clean_name[:200], due_dt),
            )
    return {"project": _assert_project_access(project_id, current_user, require_manage=False)}


@router.patch("/api/milestones/{milestone_id}")
def update_milestone(
    milestone_id: int,
    payload: MilestoneUpdateIn,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    ms = fetch_one(
        "SELECT TOP 1 MilestoneID, ProjectID, MilestoneName, DueDate FROM dbo.ProjectManagement_Milestones WHERE MilestoneID = ?",
        (milestone_id,),
    )
    if not ms:
        raise HTTPException(status_code=404, detail="Milestone not found.")
    project_id = int(ms["ProjectID"])
    _assert_project_access(project_id, current_user, require_manage=True)

    with db_cursor(commit=True) as cursor:
        cursor.execute(
            """
            UPDATE dbo.ProjectManagement_Milestones
            SET MilestoneName = ?, DueDate = ?
            WHERE MilestoneID = ?
            """,
            (
                (payload.name or ms["MilestoneName"])[:200],
                _parse_date_or_default(payload.dueDate, ms.get("DueDate")),
                milestone_id,
            ),
        )
    return {"project": _assert_project_access(project_id, current_user, require_manage=False)}


@router.delete("/api/milestones/{milestone_id}")
def delete_milestone(
    milestone_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    ms = fetch_one(
        "SELECT TOP 1 ProjectID FROM dbo.ProjectManagement_Milestones WHERE MilestoneID = ?",
        (milestone_id,),
    )
    if not ms:
        raise HTTPException(status_code=404, detail="Milestone not found.")
    project_id = int(ms["ProjectID"])
    _assert_project_access(project_id, current_user, require_manage=True)

    with db_cursor(commit=True) as cursor:
        cursor.execute("DELETE FROM dbo.ProjectManagement_Tasks WHERE MilestoneID = ?", (milestone_id,))
        cursor.execute("DELETE FROM dbo.ProjectManagement_Milestones WHERE MilestoneID = ?", (milestone_id,))
    return {"project": _assert_project_access(project_id, current_user, require_manage=False)}


# ---------------- TASKS ----------------
@router.post("/api/projects/{project_id}/tasks", status_code=status.HTTP_201_CREATED)
async def create_task(
    project_id: int,
    payload: TaskIn,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    proj = _assert_project_access(project_id, current_user, require_manage=True)
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Task name is required.")

    with db_cursor(commit=True) as cursor:
        target_ms_id: Optional[int] = int(payload.milestoneId) if (payload.milestoneId and payload.milestoneId.isdigit()) else None
        if target_ms_id is None:
            cursor.execute(
                "SELECT TOP 1 MilestoneID FROM dbo.ProjectManagement_Milestones WHERE ProjectID = ? ORDER BY MilestoneID ASC",
                (project_id,),
            )
            ms_row = cursor.fetchone()
            if ms_row:
                target_ms_id = int(ms_row[0])
            else:
                end_dt = _parse_date_or_default(proj["endDate"], date.today())
                if is_identity_column(cursor, "dbo.ProjectManagement_Milestones", "MilestoneID"):
                    cursor.execute(
                        """
                        INSERT INTO dbo.ProjectManagement_Milestones (ProjectID, MilestoneName, DueDate, CreatedDate)
                        OUTPUT INSERTED.MilestoneID
                        VALUES (?, 'General Milestone', ?, GETUTCDATE())
                        """,
                        (project_id, end_dt),
                    )
                    target_ms_id = int(cursor.fetchone()[0])
                else:
                    target_ms_id = next_pk_value(cursor, "dbo.ProjectManagement_Milestones", "MilestoneID")
                    cursor.execute(
                        """
                        INSERT INTO dbo.ProjectManagement_Milestones (MilestoneID, ProjectID, MilestoneName, DueDate, CreatedDate)
                        VALUES (?, ?, 'General Milestone', ?, GETUTCDATE())
                        """,
                        (target_ms_id, project_id, end_dt),
                    )

        assignee_id = _resolve_employee_id(cursor, payload.assignedToId, "")
        due_dt = _parse_date_or_default(payload.dueDate, _parse_date_or_default(proj["endDate"], date.today()))
        if is_identity_column(cursor, "dbo.ProjectManagement_Tasks", "TaskID"):
            cursor.execute(
                """
                INSERT INTO dbo.ProjectManagement_Tasks
                    (MilestoneID, TaskName, AssignedTo, DueDate, Status, CreatedDate)
                OUTPUT INSERTED.TaskID
                VALUES (?, ?, ?, ?, ?, GETUTCDATE())
                """,
                (target_ms_id, clean_name[:300], assignee_id, due_dt, (payload.status or "Planned")[:30]),
            )
            task_id = int(cursor.fetchone()[0])
        else:
            task_id = next_pk_value(cursor, "dbo.ProjectManagement_Tasks", "TaskID")
            cursor.execute(
                """
                INSERT INTO dbo.ProjectManagement_Tasks
                    (TaskID, MilestoneID, TaskName, AssignedTo, DueDate, Status, CreatedDate)
                VALUES (?, ?, ?, ?, ?, ?, GETUTCDATE())
                """,
                (task_id, target_ms_id, clean_name[:300], assignee_id, due_dt, (payload.status or "Planned")[:30]),
            )

    if assignee_id is not None:
        notif = create_notification(
            recipient_user_id=str(assignee_id),
            title="Task Assigned",
            message=f'You were assigned task "{clean_name}" (Due: {due_dt}).',
            event_type="TASK_ASSIGNED",
            created_by=current_user["id"],
            project_id=project_id,
            project_name=proj["name"],
            milestone_id=target_ms_id,
            task_id=task_id,
            task_name=clean_name,
        )
        if notif:
            await ws_manager.send_to_user(str(assignee_id), {"notification": notif})

    return {"project": _assert_project_access(project_id, current_user, require_manage=False)}


@router.patch("/api/tasks/{task_id}")
async def update_task(
    task_id: int,
    payload: TaskUpdateIn,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    task = fetch_one(
        """
        SELECT t.TaskID, t.MilestoneID, t.TaskName, t.AssignedTo, t.DueDate, t.Status,
               m.ProjectID, m.MilestoneName, p.ProjectName, p.ProjectManagerID
        FROM dbo.ProjectManagement_Tasks t
        INNER JOIN dbo.ProjectManagement_Milestones m ON t.MilestoneID = m.MilestoneID
        INNER JOIN dbo.ProjectManagement_Projects p ON m.ProjectID = p.ProjectID
        WHERE t.TaskID = ?
        """,
        (task_id,),
    )
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")

    project_id = int(task["ProjectID"])
    role = current_user.get("role")
    uid_str = str(current_user.get("employeeId") or current_user.get("id") or "")
    uid_int = int(uid_str) if uid_str.isdigit() else -1
    is_manager = role == "ADMIN" or (role == "PROJECT_MANAGER" and int(task.get("ProjectManagerID") or -1) == uid_int)
    is_assignee = task.get("AssignedTo") is not None and int(task["AssignedTo"]) == uid_int

    if not is_manager and not is_assignee:
        raise HTTPException(status_code=403, detail="You do not have permission to update this task.")

    # Employees can only update task status on tasks assigned to them
    if not is_manager and (payload.name is not None or payload.assignedToId is not None or payload.dueDate is not None):
        raise HTTPException(status_code=403, detail="Employees can only update the status of their assigned tasks.")

    new_name = (payload.name or task["TaskName"])[:300]
    new_status = (payload.status or task["Status"])[:30]
    new_due = _parse_date_or_default(payload.dueDate, task.get("DueDate"))
    new_assignee = int(payload.assignedToId) if (payload.assignedToId and payload.assignedToId.isdigit()) else task.get("AssignedTo")
    new_ms_id = int(payload.milestoneId) if (payload.milestoneId and payload.milestoneId.isdigit()) else int(task["MilestoneID"])

    with db_cursor(commit=True) as cursor:
        cursor.execute(
            """
            UPDATE dbo.ProjectManagement_Tasks
            SET TaskName = ?, Status = ?, DueDate = ?, AssignedTo = ?, MilestoneID = ?
            WHERE TaskID = ?
            """,
            (new_name, new_status, new_due, new_assignee, new_ms_id, task_id),
        )

    # Check if all tasks in this project are now Completed -> mark project Completed and notify PM
    updated_proj = _assert_project_access(project_id, current_user, require_manage=False)
    if payload.status and payload.status != task["Status"]:
        pm_id = str(task.get("ProjectManagerID") or "")
        if pm_id and pm_id != uid_str:
            notif = create_notification(
                recipient_user_id=pm_id,
                title="Task Status Updated",
                message=f'"{new_name}" changed from {task["Status"]} to {new_status}.',
                event_type="TASK_UPDATED",
                created_by=current_user["id"],
                project_id=project_id,
                project_name=task["ProjectName"],
                milestone_id=new_ms_id,
                milestone_name=task["MilestoneName"],
                task_id=task_id,
                task_name=new_name,
            )
            if notif:
                await ws_manager.send_to_user(pm_id, {"notification": notif})

        if updated_proj["tasks"] and all(t["status"] == "Completed" for t in updated_proj["tasks"]):
            with db_cursor(commit=True) as cursor:
                cursor.execute(
                    "UPDATE dbo.ProjectManagement_Projects SET Status = 'Completed', UpdatedDate = GETUTCDATE() WHERE ProjectID = ?",
                    (project_id,),
                )
            if pm_id:
                done_notif = create_notification(
                    recipient_user_id=pm_id,
                    title="Project Completed",
                    message=f'All tasks in "{task["ProjectName"]}" are now completed.',
                    event_type="PROJECT_UPDATED",
                    created_by=current_user["id"],
                    project_id=project_id,
                    project_name=task["ProjectName"],
                )
                if done_notif:
                    await ws_manager.send_to_user(pm_id, {"notification": done_notif})
            updated_proj = _assert_project_access(project_id, current_user, require_manage=False)

    return {"project": updated_proj}


@router.delete("/api/tasks/{task_id}")
def delete_task(
    task_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    task = fetch_one(
        """
        SELECT t.TaskID, m.ProjectID
        FROM dbo.ProjectManagement_Tasks t
        INNER JOIN dbo.ProjectManagement_Milestones m ON t.MilestoneID = m.MilestoneID
        WHERE t.TaskID = ?
        """,
        (task_id,),
    )
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    project_id = int(task["ProjectID"])
    _assert_project_access(project_id, current_user, require_manage=True)

    with db_cursor(commit=True) as cursor:
        cursor.execute("DELETE FROM dbo.ProjectManagement_Tasks WHERE TaskID = ?", (task_id,))
    return {"project": _assert_project_access(project_id, current_user, require_manage=False)}
