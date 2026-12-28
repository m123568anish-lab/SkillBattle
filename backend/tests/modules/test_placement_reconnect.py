from unittest import IsolatedAsyncioTestCase
from unittest.mock import AsyncMock
from starlette.websockets import WebSocketState
from app.modules.battle.websocket.manager import BattleWebSocketManager


class Socket:
    def __init__(self):
        self.client_state = self.application_state = WebSocketState.CONNECTING
        self.close = AsyncMock()
        self.send_json = AsyncMock()

    async def accept(self):
        self.client_state = self.application_state = WebSocketState.CONNECTED


class ReconnectTests(IsolatedAsyncioTestCase):
    async def test_reconnect_replaces_socket_without_losing_second_player(self):
        manager = BattleWebSocketManager()
        first, second, replacement = Socket(), Socket(), Socket()
        await manager.connect("room", first, "a")
        await manager.connect("room", second, "b")
        await manager.connect("room", replacement, "a")
        first.close.assert_awaited_once()
        self.assertIsNone(manager.disconnect("room", first))
        self.assertEqual(manager.room_size("room"), 2)
        replacement.send_json.assert_awaited_once_with(
            {"event": "state_sync", "data": {"refresh_required": True}}
        )
        second.send_json.side_effect = OSError()
        await manager.broadcast("room", "update", {})
        self.assertEqual(manager.connected_users("room"), ["a"])
        self.assertEqual(replacement.send_json.await_count, 2)
