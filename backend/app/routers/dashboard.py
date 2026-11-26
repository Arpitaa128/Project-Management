from datetime import date, timedelta
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, Query

from ..database import fetch_all
from ..security import get_current_user
from .projects import _get_accessible_projects_for_user

router = APIRouter(tags=["Dashboard & Global Search"])


@router.get("/api/dashboard")
def get_dashboard_summary(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    projects = _get_accessible_projects_for_user(current_user)
    role = current_user.get("role")
    uid = str(current_user.get("employeeId") or current_user.get("id") or "")

    total_projects = len(projects)
    active_projects = sum(1 for p in projects if p["status"] == "Active")
    completed_projects = sum(1 for p in projects if p["status"] == "Completed")
    pending_projects = sum(1 for p in projects if p["status"] in ("Draft", "On Hold", "Pending"))

    emp_rows = fetch_all("SELECT COUNT(*) AS cnt FROM ED.EmployeeMaster WHERE ISNULL(EmployeeStatus, 1) = 1")
    total_employees = int(emp_rows[0]["cnt"]) if emp_rows else 0

    assigned_emp_ids = set()
    all_tasks: List[Dict[str, Any]] = []
    upcoming_deadlines: List[Dict[str, Any]] = []
    today_iso = date.today().isoformat()
    soon_iso = (date.today() + timedelta(days=14)).isoformat()

    for p in projects:
        for tm in p["teamMembers"]:
            assigned_emp_ids.add(tm["employeeId"])
        for m in p["milestones"]:
            if m["status"] != "Completed" and m["dueDate"] and today_iso <= m["dueDate"] <= soon_iso:
                upcoming_deadlines.append(
                    {
                        "type": "Milestone",
                        "id": m["id"],
                        "name": m["name"],
                        "dueDate": m["dueDate"],
                        "projectId": p["id"],
                        "projectName": p["name"],
                        "status": m["status"],
                    }
                )
        for t in p["tasks"]:
            if role == "ADMIN" or (role == "PROJECT_MANAGER" and p["projectManagerId"] == uid) or t["assignedToId"] == uid:
                all_tasks.append(t)
                if t["status"] != "Completed" and t["dueDate"] and today_iso <= t["dueDate"] <= soon_iso:
                    upcoming_deadlines.append(
                        {
                            "type": "Task",
                            "id": t["id"],
                            "name": t["name"],
                            "dueDate": t["dueDate"],
                            "projectId": p["id"],
                            "projectName": p["name"],
                            "status": t["status"],
                        }
                    )

    tasks_completed = sum(1 for t in all_tasks if t["status"] == "Completed")
    tasks_pending = sum(1 for t in all_tasks if t["status"] != "Completed")
    overdue_tasks = sum(1 for t in all_tasks if t["status"] == "Overdue")
    overall_progress = (
        round(sum(p["progress"] for p in projects) / total_projects) if total_projects > 0 else 0
    )

    upcoming_deadlines.sort(key=lambda d: d["dueDate"])

    return {
        "totalProjects": total_projects,
        "activeProjects": active_projects,
        "completedProjects": completed_projects,
        "pendingProjects": pending_projects,
        "totalEmployees": total_employees,
        "teamMembersAssigned": len(assigned_emp_ids),
        "tasksCompleted": tasks_completed,
        "tasksPending": tasks_pending,
        "overdueTasks": overdue_tasks,
        "projectProgressPercentage": overall_progress,
        "upcomingDeadlines": upcoming_deadlines[:10],
    }


@router.get("/api/search")
def global_search(
    q: str = Query("", min_length=0, max_length=100),
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    term = q.strip().lower()
    if not term:
        return {"projects": [], "clients": [], "employees": [], "milestones": [], "tasks": []}

    accessible_projects = _get_accessible_projects_for_user(current_user)

    matched_projects = [
        {"id": p["id"], "name": p["name"], "client": p["client"], "status": p["status"]}
        for p in accessible_projects
        if term in p["name"].lower() or term in p["client"].lower() or term in p["description"].lower()
    ][:8]

    matched_milestones = []
    matched_tasks = []
    for p in accessible_projects:
        for m in p["milestones"]:
            if term in m["name"].lower():
                matched_milestones.append(
                    {"id": m["id"], "name": m["name"], "projectId": p["id"], "projectName": p["name"], "dueDate": m["dueDate"]}
                )
        for t in p["tasks"]:
            if term in t["name"].lower() or term in t["assignedToName"].lower():
                matched_tasks.append(
                    {
                        "id": t["id"],
                        "name": t["name"],
                        "projectId": p["id"],
                        "projectName": p["name"],
                        "status": t["status"],
                        "assignee": t["assignedToName"],
                    }
                )

    like_term = f"%{term}%"
    clients_rows = fetch_all(
        """
        SELECT TOP 8 CompanyCode, CompanyText, IsActive
        FROM Master.CompanyMaster
        WHERE LOWER(ISNULL(CompanyText, '')) LIKE ?
        ORDER BY CompanyText ASC
        """,
        (like_term,),
    )
    matched_clients = [
        {"id": str(c["CompanyCode"]), "name": str(c["CompanyText"]).strip(), "status": "Active" if c.get("IsActive") else "Inactive"}
        for c in clients_rows
    ]

    emp_rows = fetch_all(
        """
        SELECT TOP 8 EmployeeID, FirstName, LastName, Email, Designation, Department
        FROM ED.EmployeeMaster
        WHERE LOWER(ISNULL(FirstName, '') + ' ' + ISNULL(LastName, '')) LIKE ?
           OR LOWER(ISNULL(Email, '')) LIKE ?
           OR LOWER(ISNULL(Department, '')) LIKE ?
           OR LOWER(ISNULL(Designation, '')) LIKE ?
        ORDER BY FirstName ASC
        """,
        (like_term, like_term, like_term, like_term),
    )
    matched_employees = [
        {
            "id": str(e["EmployeeID"]),
            "name": f"{e.get('FirstName') or ''} {e.get('LastName') or ''}".strip(),
            "email": str(e.get("Email") or "").strip(),
            "title": str(e.get("Designation") or "").strip(),
            "department": str(e.get("Department") or "").strip(),
        }
        for e in emp_rows
    ]

    return {
        "projects": matched_projects,
        "clients": matched_clients,
        "employees": matched_employees,
        "milestones": matched_milestones[:8],
        "tasks": matched_tasks[:8],
    }
