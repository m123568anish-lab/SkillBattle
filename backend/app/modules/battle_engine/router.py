from fastapi import APIRouter
from fastapi import WebSocket

from app.core.security.websocket import authenticate_websocket_user
from app.database.session import AsyncSessionLocal
from app.modules.battle.repository import battle_repository
from app.modules.battle_engine.websocket.gateway import (
    battle_gateway,
)

router = APIRouter()


@router.websocket("/battle/ws/{room_id}/{user_id}")

async def websocket_endpoint(

    websocket: WebSocket,

    room_id: str,

    user_id: str,

):
    current_user = await authenticate_websocket_user(
        websocket,
        claimed_user_id=user_id,
    )
    if current_user is None:
        return

    authenticated_user_id = str(current_user.id)
    async with AsyncSessionLocal() as db:
        battle = await battle_repository.get_battle(db, room_id)
        participant = await battle_repository.get_participant(
            db,
            room_id,
            authenticated_user_id,
        )
    if (
        battle is None
        or participant is None
        or battle.status not in {"waiting", "running"}
    ):
        await websocket.close(code=4403)
        return

    await battle_gateway.handle(

        websocket,

        room_id,

        authenticated_user_id,

    )