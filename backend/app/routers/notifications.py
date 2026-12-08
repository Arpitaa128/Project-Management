from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect

from ..database import db_cursor, fetch_one
from ..notifications_service import (
    MANAGER_MODULE_PREFIX,
    get_manager_notifications,
    get_user_notifications,
    ws_manager,
)
from ..security import AUTH_COOKIE_NAME, decode_access_token, get_current_user, require_manager

router = APIRouter(tags=["Notifications"])


@router.get("/api/notifications")
def list_notifications(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    uid = str(current_user.get("employeeId") or current_user.get("id") or "")
    items = get_user_notifications(uid)
    return {"notifications": items}


@router.patch("/api/notifications/{notification_id}/read")
def mark_read(notification_id: int, current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    uid = str(current_user.get("employeeId") or current_user.get("id") or "")[:10]
    with db_cursor(commit=True) as cursor:
        cursor.execute(
            """
            UPDATE comman.NotificationAlert
            SET IsRead = 1, UpdatedBy = ?, UpdatedDate = GETUTCDATE()
            WHERE NotificationID = ? AND NotificationUserID = ?
            """,
            (uid, notification_id, uid),
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Notification not found.")
    return {"success": True}


@router.patch("/api/notifications/read-all")
def mark_all_read(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    uid = str(current_user.get("employeeId") or current_user.get("id") or "")[:10]
    with db_cursor(commit=True) as cursor:
        cursor.execute(
            """
            UPDATE comman.NotificationAlert
            SET IsRead = 1, UpdatedBy = ?, UpdatedDate = GETUTCDATE()
            WHERE NotificationUserID = ? AND ISNULL(IsRead, 0) = 0
            """,
            (uid, uid),
        )
    return {"success": True}


@router.delete("/api/notifications/{notification_id}")
def delete_notification(
    notification_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    uid = str(current_user.get("employeeId") or current_user.get("id") or "")[:10]
    with db_cursor(commit=True) as cursor:
        cursor.execute(
            """
            UPDATE comman.NotificationAlert
            SET IsApplicable = 0, UpdatedBy = ?, UpdatedDate = GETUTCDATE()
            WHERE NotificationID = ? AND NotificationUserID = ?
            """,
            (uid, notification_id, uid),
        )
        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Notification not found.")
    return {"success": True}


# ---------------- MANAGER-ONLY NOTIFICATIONS API ----------------
def _assert_manager_notification_owner(notification_id: int, manager_uid: str) -> None:
    row = fetch_one(
        """
        SELECT TOP 1 NotificationID, NotificationUserID, Module
        FROM comman.NotificationAlert
        WHERE NotificationID = ? AND ISNULL(IsApplicable, 1) = 1
        """,
        (notification_id,),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Notification not found.")
    owner_id = str(row.get("NotificationUserID") or "").strip()
    module_val = str(row.get("Module") or "")
    if owner_id != manager_uid or not module_val.startswith(MANAGER_MODULE_PREFIX):
        raise HTTPException(
            status_code=403,
            detail="You are not authorized to access another Manager's notification.",
        )


@router.get("/api/manager/notifications")
def list_manager_notifications(
    status: str = Query("all"),
    manager_user: Dict[str, Any] = Depends(require_manager),
) -> Dict[str, Any]:
    uid = str(manager_user.get("employeeId") or manager_user.get("id") or "")[:10]
    return get_manager_notifications(uid, filter_status=status)


@router.patch("/api/manager/notifications/read-all")
def mark_all_manager_notifications_read(
    manager_user: Dict[str, Any] = Depends(require_manager),
) -> Dict[str, Any]:
    uid = str(manager_user.get("employeeId") or manager_user.get("id") or "")[:10]
    with db_cursor(commit=True) as cursor:
        cursor.execute(
            """
            UPDATE comman.NotificationAlert
            SET IsRead = 1, UpdatedBy = ?, UpdatedDate = GETUTCDATE()
            WHERE NotificationUserID = ?
              AND Module LIKE ?
              AND ISNULL(IsApplicable, 1) = 1
              AND ISNULL(IsRead, 0) = 0
            """,
            (uid, uid, f"{MANAGER_MODULE_PREFIX}%"),
        )
    return {"success": True}


@router.patch("/api/manager/notifications/{notification_id}/read")
def mark_manager_notification_read(
    notification_id: int,
    manager_user: Dict[str, Any] = Depends(require_manager),
) -> Dict[str, Any]:
    uid = str(manager_user.get("employeeId") or manager_user.get("id") or "")[:10]
    _assert_manager_notification_owner(notification_id, uid)
    with db_cursor(commit=True) as cursor:
        cursor.execute(
            """
            UPDATE comman.NotificationAlert
            SET IsRead = 1, UpdatedBy = ?, UpdatedDate = GETUTCDATE()
            WHERE NotificationID = ? AND NotificationUserID = ? AND Module LIKE ?
            """,
            (uid, notification_id, uid, f"{MANAGER_MODULE_PREFIX}%"),
        )
    return {"success": True}


@router.delete("/api/manager/notifications/{notification_id}")
def delete_manager_notification(
    notification_id: int,
    manager_user: Dict[str, Any] = Depends(require_manager),
) -> Dict[str, Any]:
    uid = str(manager_user.get("employeeId") or manager_user.get("id") or "")[:10]
    _assert_manager_notification_owner(notification_id, uid)
    with db_cursor(commit=True) as cursor:
        cursor.execute(
            """
            UPDATE comman.NotificationAlert
            SET IsApplicable = 0, UpdatedBy = ?, UpdatedDate = GETUTCDATE()
            WHERE NotificationID = ? AND NotificationUserID = ? AND Module LIKE ?
            """,
            (uid, notification_id, uid, f"{MANAGER_MODULE_PREFIX}%"),
        )
    return {"success": True}


@router.websocket("/ws/notifications")
async def notifications_ws(websocket: WebSocket):
    uid: str = ""
    try:
        await websocket.accept()
        first_msg = await websocket.receive_json()
        token = str(first_msg.get("token") or "") if isinstance(first_msg, dict) else ""
        if not token:
            token = str(websocket.cookies.get(AUTH_COOKIE_NAME) or "")
        if not token:
            await websocket.close(code=1008)
            return
        payload = decode_access_token(token)
        uid = str(payload.get("employeeId") or payload.get("sub") or "")
        if not uid:
            await websocket.close(code=1008)
            return
        ws_manager.active_connections.setdefault(uid, set()).add(websocket)
        while True:
            msg_text = await websocket.receive_text()
            try:
                decode_access_token(token)
            except HTTPException:
                await websocket.close(code=1008)
                break
            if msg_text.strip().lower() in ("ping", '{"type":"ping"}'):
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        if uid:
            ws_manager.disconnect(uid, websocket)
    except Exception:
        if uid:
            ws_manager.disconnect(uid, websocket)

