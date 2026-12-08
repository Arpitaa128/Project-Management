from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional, Set
from fastapi import WebSocket

from .database import db_cursor, fetch_all, is_identity_column, next_pk_value


MANAGER_MODULE_PREFIX = "PM:"
class NotificationConnectionManager:
    def __init__(self) -> None:
        self.active_connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, user_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.setdefault(user_id, set()).add(websocket)

    def disconnect(self, user_id: str, websocket: WebSocket) -> None:
        conns = self.active_connections.get(user_id)
        if not conns:
            return
        conns.discard(websocket)
        if not conns:
            self.active_connections.pop(user_id, None)

    async def send_to_user(self, user_id: str, payload: Dict[str, Any]) -> None:
        conns = list(self.active_connections.get(str(user_id), set()))
        for ws in conns:
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(str(user_id), ws)


ws_manager = NotificationConnectionManager()


def _clip(value: Optional[str], max_len: int) -> str:
    text = (value or "").strip()
    return text[:max_len]


def create_notification(
    recipient_user_id: Any,
    title: str,
    message: str,
    event_type: str,
    created_by: Any,
    project_id: Optional[int] = None,
    project_name: Optional[str] = None,
    milestone_id: Optional[int] = None,
    milestone_name: Optional[str] = None,
    task_id: Optional[int] = None,
    task_name: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    recipient_str = _clip(str(recipient_user_id), 10)
    creator_str = _clip(str(created_by or "SYSTEM"), 10)
    if not recipient_str:
        return None

    # Store structured event type inside Module (varchar 50) and deep link in ModuleURL (varchar 200)
    module_val = _clip(f"PM:{event_type}", 50)
    url_parts = []
    if project_id is not None:
        url_parts.append(f"/projects/{project_id}")
    if milestone_id is not None:
        url_parts.append(f"milestones/{milestone_id}")
    if task_id is not None:
        url_parts.append(f"tasks/{task_id}")
    module_url = _clip("/".join(url_parts) or "/projects", 200)

    context_bits = []
    if project_name:
        context_bits.append(f"Project: {project_name}")
    if milestone_name:
        context_bits.append(f"Milestone: {milestone_name}")
    if task_name:
        context_bits.append(f"Task: {task_name}")
    suffix = f" ({' | '.join(context_bits)})" if context_bits else ""
    full_message = _clip(f"{title}: {message}{suffix}", 1000)

    now = datetime.now(timezone.utc).replace(tzinfo=None)

    with db_cursor(commit=True) as cursor:
        if is_identity_column(cursor, "comman.NotificationAlert", "NotificationID"):
            cursor.execute(
                """
                INSERT INTO comman.NotificationAlert
                    (NotificationUserID, Message, Module, ModuleURL, IsRead, IsApplicable, CreatedBy, CreatedDate)
                OUTPUT INSERTED.NotificationID
                VALUES (?, ?, ?, ?, 0, 1, ?, ?)
                """,
                (recipient_str, full_message, module_val, module_url, creator_str, now),
            )
            row = cursor.fetchone()
            notif_id = int(row[0])
        else:
            notif_id = next_pk_value(cursor, "comman.NotificationAlert", "NotificationID")
            cursor.execute(
                """
                INSERT INTO comman.NotificationAlert
                    (NotificationID, NotificationUserID, Message, Module, ModuleURL, IsRead, IsApplicable, CreatedBy, CreatedDate)
                VALUES (?, ?, ?, ?, ?, 0, 1, ?, ?)
                """,
                (notif_id, recipient_str, full_message, module_val, module_url, creator_str, now),
            )

    return {
        "id": str(notif_id),
        "recipientId": recipient_str,
        "title": title,
        "message": message,
        "eventType": event_type,
        "projectId": str(project_id) if project_id is not None else None,
        "projectName": project_name,
        "milestoneId": str(milestone_id) if milestone_id is not None else None,
        "milestoneName": milestone_name,
        "taskId": str(task_id) if task_id is not None else None,
        "taskName": task_name,
        "isRead": False,
        "createdAt": now.isoformat(),
    }


def _parse_module_url(module_url: Optional[str]) -> Dict[str, Optional[str]]:
    url = (module_url or "").strip()
    result: Dict[str, Optional[str]] = {"projectId": None, "milestoneId": None, "taskId": None}
    parts = [p for p in url.split("/") if p]
    for idx, part in enumerate(parts):
        if part == "projects" and idx + 1 < len(parts):
            result["projectId"] = parts[idx + 1]
        elif part == "milestones" and idx + 1 < len(parts):
            result["milestoneId"] = parts[idx + 1]
        elif part == "tasks" and idx + 1 < len(parts):
            result["taskId"] = parts[idx + 1]
    return result


def row_to_notification_dto(row: Dict[str, Any]) -> Dict[str, Any]:
    raw_msg = str(row.get("Message") or "")
    if ": " in raw_msg:
        title, body = raw_msg.split(": ", 1)
    else:
        title, body = "Project Notification", raw_msg

    module_str = str(row.get("Module") or "PM:INFO")
    event_type = module_str.replace("PM:", "", 1) if module_str.startswith("PM:") else module_str
    parsed_ids = _parse_module_url(row.get("ModuleURL"))
    created_dt = row.get("CreatedDate")
    created_iso = (
        created_dt.isoformat() if isinstance(created_dt, datetime) else str(created_dt or "")
    )
    return {
        "id": str(row["NotificationID"]),
        "recipientId": str(row.get("NotificationUserID") or ""),
        "title": title,
        "message": body,
        "eventType": event_type,
        "projectId": parsed_ids["projectId"],
        "milestoneId": parsed_ids["milestoneId"],
        "taskId": parsed_ids["taskId"],
        "isRead": bool(row.get("IsRead")),
        "createdAt": created_iso,
    }


def sync_deadline_and_overdue_notifications(user_id: str) -> None:
    """
    Checks SQL Server for tasks that are overdue or milestones approaching due dates (<= 3 days)
    for the current user, and creates a real NotificationAlert once per entity/state if not already notified.
    """
    uid = _clip(str(user_id), 10)
    if not uid.isdigit():
        return
    emp_int = int(uid)
    today = date.today()

    # Overdue tasks assigned to this user
    overdue_tasks = fetch_all(
        """
        SELECT t.TaskID, t.TaskName, t.DueDate, t.Status, m.MilestoneID, m.MilestoneName, p.ProjectID, p.ProjectName
        FROM dbo.ProjectManagement_Tasks t
        INNER JOIN dbo.ProjectManagement_Milestones m ON t.MilestoneID = m.MilestoneID
        INNER JOIN dbo.ProjectManagement_Projects p ON m.ProjectID = p.ProjectID
        WHERE t.AssignedTo = ?
          AND t.DueDate IS NOT NULL
          AND t.DueDate < ?
          AND LOWER(ISNULL(t.Status, '')) NOT IN ('completed', 'done')
        """,
        (emp_int, today),
    )

    for task in overdue_tasks:
        url_marker = f"/projects/{task['ProjectID']}/milestones/{task['MilestoneID']}/tasks/{task['TaskID']}"
        existing = fetch_all(
            """
            SELECT TOP 1 NotificationID
            FROM comman.NotificationAlert
            WHERE NotificationUserID = ?
              AND Module = 'PM:TASK_OVERDUE'
              AND ModuleURL = ?
              AND IsApplicable = 1
            """,
            (uid, _clip(url_marker, 200)),
        )
        if not existing:
            create_notification(
                recipient_user_id=uid,
                title="Task Overdue",
                message=f'Task "{task["TaskName"]}" passed its due date ({task["DueDate"]}).',
                event_type="TASK_OVERDUE",
                created_by="SYSTEM",
                project_id=int(task["ProjectID"]),
                project_name=task["ProjectName"],
                milestone_id=int(task["MilestoneID"]),
                milestone_name=task["MilestoneName"],
                task_id=int(task["TaskID"]),
                task_name=task["TaskName"],
            )

    # Milestones approaching deadline within 3 days for projects managed/assigned to user
    approaching_milestones = fetch_all(
        """
        SELECT DISTINCT m.MilestoneID, m.MilestoneName, m.DueDate, p.ProjectID, p.ProjectName
        FROM dbo.ProjectManagement_Milestones m
        INNER JOIN dbo.ProjectManagement_Projects p ON m.ProjectID = p.ProjectID
        LEFT JOIN dbo.ProjectManagement_ProjectTeam pt ON pt.ProjectID = p.ProjectID
        WHERE (p.ProjectManagerID = ? OR pt.EmployeeID = ?)
          AND m.DueDate IS NOT NULL
          AND m.DueDate >= ?
          AND DATEDIFF(day, ?, m.DueDate) <= 3
          AND LOWER(ISNULL(p.Status, '')) <> 'completed'
        """,
        (emp_int, emp_int, today, today),
    )

    for ms in approaching_milestones:
        url_marker = f"/projects/{ms['ProjectID']}/milestones/{ms['MilestoneID']}"
        existing = fetch_all(
            """
            SELECT TOP 1 NotificationID
            FROM comman.NotificationAlert
            WHERE NotificationUserID = ?
              AND Module = 'PM:MILESTONE_DUE_SOON'
              AND ModuleURL = ?
              AND IsApplicable = 1
            """,
            (uid, _clip(url_marker, 200)),
        )
        if not existing:
            create_notification(
                recipient_user_id=uid,
                title="Milestone Approaching Deadline",
                message=f'Milestone "{ms["MilestoneName"]}" is due on {ms["DueDate"]}.',
                event_type="MILESTONE_DUE_SOON",
                created_by="SYSTEM",
                project_id=int(ms["ProjectID"]),
                project_name=ms["ProjectName"],
                milestone_id=int(ms["MilestoneID"]),
                milestone_name=ms["MilestoneName"],
            )


def get_user_notifications(user_id: str) -> List[Dict[str, Any]]:
    uid = _clip(str(user_id), 10)
    sync_deadline_and_overdue_notifications(uid)
    rows = fetch_all(
        """
        SELECT NotificationID, NotificationUserID, Message, Module, ModuleURL, IsRead, CreatedDate
        FROM comman.NotificationAlert
        WHERE NotificationUserID = ? AND ISNULL(IsApplicable, 1) = 1
        ORDER BY CreatedDate DESC, NotificationID DESC
        """,
        (uid,),
    )
    return [row_to_notification_dto(r) for r in rows]

def get_manager_notifications(
    manager_user_id: str,
    filter_status: str = "all",
) -> List[Dict[str, Any]]:
    uid = _clip(str(manager_user_id), 10)

    # Generate relevant deadline notifications.
    sync_deadline_and_overdue_notifications(uid)

    query = """
        SELECT
            NotificationID,
            NotificationUserID,
            Message,
            Module,
            ModuleURL,
            IsRead,
            CreatedDate
        FROM comman.NotificationAlert
        WHERE NotificationUserID = ?
          AND Module LIKE ?
          AND ISNULL(IsApplicable, 1) = 1
    """

    params: List[Any] = [uid, f"{MANAGER_MODULE_PREFIX}%"]

    status = (filter_status or "all").strip().lower()

    if status == "unread":
        query += " AND ISNULL(IsRead, 0) = 0"
    elif status == "read":
        query += " AND ISNULL(IsRead, 0) = 1"

    query += """
        ORDER BY CreatedDate DESC, NotificationID DESC
    """

    rows = fetch_all(query, tuple(params))

    return [row_to_notification_dto(row) for row in rows]
