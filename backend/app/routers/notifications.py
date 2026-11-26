from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect

from ..database import db_cursor
from ..notifications_service import get_user_notifications, ws_manager
from ..security import decode_access_token, get_current_user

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


@router.websocket("/ws/notifications")
async def notifications_ws(websocket: WebSocket):
    uid: str = ""
    try:
        await websocket.accept()
        first_msg = await websocket.receive_json()
        token = str(first_msg.get("token") or "") if isinstance(first_msg, dict) else ""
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
            await websocket.receive_text()
    except WebSocketDisconnect:
        if uid:
            ws_manager.disconnect(uid, websocket)
    except Exception:
        if uid:
            ws_manager.disconnect(uid, websocket)
