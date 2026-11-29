from __future__ import annotations

import asyncio
import json

from fastapi import HTTPException, WebSocket, WebSocketDisconnect, status
from starlette.websockets import WebSocketState

from app.core.dependencies import get_current_user
from app.database.session import AsyncSessionLocal
from app.models.user import User


async def authenticate_websocket_user(
    websocket: WebSocket,
    *,
    claimed_user_id: str | None = None,
) -> User | None:
    if websocket.application_state == WebSocketState.CONNECTING:
        await websocket.accept()

    try:
        raw_message = await asyncio.wait_for(
            websocket.receive_text(),
            timeout=10,
        )
        message = json.loads(raw_message)
    except (asyncio.TimeoutError, WebSocketDisconnect, json.JSONDecodeError):
        await _close(websocket, 4401)
        return None

    data = message.get("data") if isinstance(message, dict) else None
    token = data.get("token") if isinstance(data, dict) else None
    if (
        not isinstance(message, dict)
        or message.get("event") != "authenticate"
        or not isinstance(token, str)
        or not token
        or len(token) > 16_384
    ):
        await _close(websocket, 4401)
        return None
    frame_user_id = data.get("user_id")
    if frame_user_id is not None:
        if not isinstance(frame_user_id, str):
            await _close(websocket, 4403)
            return None
        if claimed_user_id is not None and claimed_user_id != frame_user_id:
            await _close(websocket, 4403)
            return None
        claimed_user_id = frame_user_id

    async with AsyncSessionLocal() as db:
        try:
            user = await get_current_user(token, db)
        except HTTPException as exc:
            close_code = (
                4403
                if exc.status_code == status.HTTP_403_FORBIDDEN
                else 4401
                if exc.status_code == status.HTTP_401_UNAUTHORIZED
                else 1011
            )
            await _close(websocket, close_code)
            return None

    if claimed_user_id is not None and claimed_user_id != str(user.id):
        await _close(websocket, 4403)
        return None

    return user


async def _close(websocket: WebSocket, code: int) -> None:
    if websocket.application_state == WebSocketState.CONNECTED:
        try:
            await websocket.close(code=code)
        except (RuntimeError, WebSocketDisconnect):
            pass
