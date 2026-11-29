import asyncio
import json
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

import jwt
import pytest
from fastapi import HTTPException
from starlette.websockets import WebSocketDisconnect, WebSocketState

from app.core.config import settings
from app.core.security.clerk import ClerkAuthenticationError
from app.core.security.jwt import jwt_manager
from app.core.security.neon import NeonAuthenticationError
from app.core.security import websocket as websocket_security
from app.modules.battle_engine.managers.connection_manager import connection_manager
from app.modules.auth.repositories.user_repository import user_repository
from app.modules.battle import router as battle_router
from app.modules.matchmaking import router as matchmaking_router
from app.modules.battle.websocket.manager import BattleWebSocketManager
from app.modules.battle_engine import router as battle_engine_router


class FakeWebSocket:
    def __init__(self, messages, *, query_user_id=None):
        self.messages = list(messages)
        self.query_user_id = query_user_id
        self.query_params = (
            {"user_id": query_user_id} if query_user_id is not None else {}
        )
        self.application_state = WebSocketState.CONNECTING
        self.client_state = WebSocketState.CONNECTING
        self.accept_count = 0
        self.close_code = None
        self.sent_json = []

    async def accept(self):
        self.accept_count += 1
        self.application_state = WebSocketState.CONNECTED
        self.client_state = WebSocketState.CONNECTED

    async def close(self, code=1000, reason=None):
        self.close_code = code
        self.application_state = WebSocketState.DISCONNECTED
        self.client_state = WebSocketState.DISCONNECTED

    async def receive_text(self):
        if self.messages:
            return self.messages.pop(0)
        self.application_state = WebSocketState.DISCONNECTED
        self.client_state = WebSocketState.DISCONNECTED
        raise WebSocketDisconnect(code=1000)

    async def receive_json(self):
        return json.loads(await self.receive_text())

    async def send_json(self, payload):
        self.sent_json.append(payload)

    async def send_text(self, payload):
        self.sent_json.append(json.loads(payload))


class FakeSessionContext:
    async def __aenter__(self):
        return object()

    async def __aexit__(self, exc_type, exc_value, traceback):
        return False


def _auth_frame(token, *, user_id=None):
    data = {"token": token}
    if user_id is not None:
        data["user_id"] = user_id
    return json.dumps({"event": "authenticate", "data": data})


def _configure_auth(monkeypatch, *, participant=True, manager=None):
    user = SimpleNamespace(
        id="verified-user",
        status="ACTIVE",
        is_active=True,
    )
    session_factory = lambda: FakeSessionContext()
    monkeypatch.setattr(websocket_security, "AsyncSessionLocal", session_factory)
    monkeypatch.setattr(battle_router, "AsyncSessionLocal", session_factory)
    monkeypatch.setattr(
        user_repository,
        "get_by_id",
        AsyncMock(return_value=user),
    )
    participant_record = SimpleNamespace(user_id=user.id) if participant else None
    membership_lookup = AsyncMock(return_value=participant_record)
    monkeypatch.setattr(
        battle_router.battle_repository,
        "get_participant",
        membership_lookup,
    )
    monkeypatch.setattr(
        battle_router.battle_repository,
        "get_battle",
        AsyncMock(return_value=SimpleNamespace(status="running")),
    )
    socket_manager = manager or BattleWebSocketManager()
    monkeypatch.setattr(battle_router, "battle_ws", socket_manager)
    return user, membership_lookup, socket_manager


@pytest.mark.asyncio
async def test_valid_access_token_uses_verified_user_and_overwrites_forged_ids(monkeypatch):
    user, membership_lookup, manager = _configure_auth(monkeypatch)
    token = jwt_manager.create_access_token(user.id)
    websocket = FakeWebSocket(
        [
            _auth_frame(token),
            json.dumps({"event": "chat", "data": {"user_id": "victim-user", "text": "hello"}}),
        ],
    )

    await battle_router.battle_socket(websocket, "battle-1")

    membership_lookup.assert_awaited_once()
    assert membership_lookup.await_args.args[1:] == ("battle-1", user.id)
    chat = next(frame for frame in websocket.sent_json if frame["event"] == "chat")
    assert chat["data"]["user_id"] == user.id
    assert websocket.accept_count == 1
    assert manager.connected_users("battle-1") == []


@pytest.mark.asyncio
async def test_claimed_user_id_mismatch_is_rejected(monkeypatch):
    _, membership_lookup, manager = _configure_auth(monkeypatch)
    token = jwt_manager.create_access_token("verified-user")
    websocket = FakeWebSocket(
        [_auth_frame(token)],
        query_user_id="victim-user",
    )

    await battle_router.battle_socket(websocket, "battle-1")

    assert websocket.close_code == 4403
    membership_lookup.assert_not_awaited()
    assert manager.room_size("battle-1") == 0


@pytest.mark.asyncio
async def test_forged_user_id_in_auth_frame_is_rejected(monkeypatch):
    _, membership_lookup, manager = _configure_auth(monkeypatch)
    token = jwt_manager.create_access_token("verified-user")
    websocket = FakeWebSocket([_auth_frame(token, user_id="victim-user")])

    await battle_router.battle_socket(websocket, "battle-1")

    assert websocket.close_code == 4403
    membership_lookup.assert_not_awaited()
    assert manager.room_size("battle-1") == 0


@pytest.mark.asyncio
async def test_invalid_access_token_is_rejected(monkeypatch):
    _, membership_lookup, manager = _configure_auth(monkeypatch)

    async def reject_neon_token(_):
        raise NeonAuthenticationError("invalid token")

    async def reject_clerk_token(_):
        raise ClerkAuthenticationError("invalid token")

    monkeypatch.setattr("app.core.dependencies.verify_neon_token", reject_neon_token)
    monkeypatch.setattr("app.core.dependencies.verify_clerk_token", reject_clerk_token)
    websocket = FakeWebSocket([_auth_frame("not-a-valid-token")])

    await battle_router.battle_socket(websocket, "battle-1")

    assert websocket.close_code == 4401
    membership_lookup.assert_not_awaited()
    assert manager.room_size("battle-1") == 0


@pytest.mark.asyncio
async def test_missing_token_is_rejected_before_battle_membership(monkeypatch):
    _, membership_lookup, manager = _configure_auth(monkeypatch)
    websocket = FakeWebSocket([json.dumps({"event": "ping"})])

    await battle_router.battle_socket(websocket, "battle-1")

    assert websocket.close_code == 4401
    membership_lookup.assert_not_awaited()
    assert manager.room_size("battle-1") == 0


@pytest.mark.asyncio
async def test_nonparticipant_cannot_connect_to_another_battle(monkeypatch):
    _, membership_lookup, manager = _configure_auth(monkeypatch, participant=False)
    token = jwt_manager.create_access_token("verified-user")
    websocket = FakeWebSocket([_auth_frame(token)])

    await battle_router.battle_socket(websocket, "battle-2")

    assert membership_lookup.await_args.args[1:] == ("battle-2", "verified-user")
    assert websocket.close_code == 4403
    assert manager.room_size("battle-2") == 0


@pytest.mark.asyncio
async def test_expired_access_token_is_rejected(monkeypatch):
    _, membership_lookup, manager = _configure_auth(monkeypatch)

    async def reject_neon_token(_):
        raise NeonAuthenticationError("invalid token")

    async def reject_clerk_token(_):
        raise ClerkAuthenticationError("invalid token")

    monkeypatch.setattr("app.core.dependencies.verify_neon_token", reject_neon_token)
    monkeypatch.setattr("app.core.dependencies.verify_clerk_token", reject_clerk_token)
    expired_token = jwt.encode(
        {
            "sub": "verified-user",
            "type": "access",
            "exp": datetime.now(timezone.utc) - timedelta(seconds=1),
        },
        settings.SECRET_KEY,
        algorithm="HS256",
    )
    websocket = FakeWebSocket([_auth_frame(expired_token)])

    await battle_router.battle_socket(websocket, "battle-1")

    assert websocket.close_code == 4401
    membership_lookup.assert_not_awaited()
    assert manager.room_size("battle-1") == 0


@pytest.mark.asyncio
async def test_reconnect_revalidates_token_and_battle_membership(monkeypatch):
    user, membership_lookup, manager = _configure_auth(monkeypatch)
    token = jwt_manager.create_access_token(user.id)
    first = FakeWebSocket([_auth_frame(token)])
    second = FakeWebSocket([_auth_frame(token)])

    await battle_router.battle_socket(first, "battle-1")
    await battle_router.battle_socket(second, "battle-1")

    assert membership_lookup.await_count == 2
    assert all(
        call.args[1:] == ("battle-1", user.id)
        for call in membership_lookup.await_args_list
    )
    assert any(frame["event"] == "state_sync" for frame in first.sent_json)
    assert any(frame["event"] == "state_sync" for frame in second.sent_json)
    assert manager.room_size("battle-1") == 0


@pytest.mark.asyncio
async def test_stale_socket_disconnect_cannot_remove_reconnected_identity():
    manager = BattleWebSocketManager()
    first = FakeWebSocket([])
    second = FakeWebSocket([])

    await manager.connect("battle-1", first, user_id="verified-user")
    await manager.connect("battle-1", second, user_id="verified-user")

    assert first.close_code == 1012
    assert manager.user_sockets["battle-1"]["verified-user"] is second
    assert manager.disconnect("battle-1", first) is None
    assert manager.user_sockets["battle-1"]["verified-user"] is second


@pytest.mark.asyncio
async def test_matchmaking_websocket_uses_verified_identity_not_url_identity(monkeypatch):
    user, _, _ = _configure_auth(monkeypatch)
    websocket = FakeWebSocket([json.dumps({"event": "ping"})])
    connect = AsyncMock()
    join_room = Mock()
    send = AsyncMock()
    disconnect = Mock()
    monkeypatch.setattr(connection_manager, "connect", connect)
    monkeypatch.setattr(connection_manager, "join_room", join_room)
    monkeypatch.setattr(connection_manager, "send", send)
    monkeypatch.setattr(connection_manager, "disconnect", disconnect)

    monkeypatch.setattr(
        matchmaking_router,
        "authenticate_websocket_user",
        AsyncMock(return_value=user),
    )
    await matchmaking_router.matchmaking_socket(websocket)

    connect.assert_awaited_once_with(user.id, websocket)
    assert join_room.call_args.args[1] == user.id
    assert any(call.args[0] == user.id for call in send.await_args_list)
    disconnect.assert_called_once_with(user.id, expected_websocket=websocket)


@pytest.mark.asyncio
async def test_legacy_battle_socket_rejects_forged_path_identity(monkeypatch):
    user, _, _ = _configure_auth(monkeypatch)
    token = jwt_manager.create_access_token(user.id)
    websocket = FakeWebSocket([_auth_frame(token)])
    gateway = AsyncMock()
    monkeypatch.setattr(
        battle_engine_router,
        "authenticate_websocket_user",
        websocket_security.authenticate_websocket_user,
    )
    monkeypatch.setattr(
        battle_engine_router,
        "AsyncSessionLocal",
        lambda: FakeSessionContext(),
    )
    monkeypatch.setattr(
        battle_engine_router.battle_repository,
        "get_battle",
        AsyncMock(return_value=SimpleNamespace(status="running")),
    )
    monkeypatch.setattr(
        battle_engine_router.battle_repository,
        "get_participant",
        AsyncMock(return_value=SimpleNamespace(user_id=user.id)),
    )
    monkeypatch.setattr(battle_engine_router.battle_gateway, "handle", gateway)

    await battle_engine_router.websocket_endpoint(
        websocket,
        "battle-1",
        "victim-user",
    )

    assert websocket.close_code == 4403
    gateway.assert_not_awaited()


async def _create_authenticated_account(client, prefix):
    unique = uuid.uuid4().hex[:12]
    email = f"{prefix}-{unique}@example.com"
    password = "StrongPass#123"
    registered = await client.post(
        "/auth/register",
        json={
            "username": f"{prefix}_{unique}",
            "email": email,
            "full_name": "WebSocket Authorization Tester",
            "password": password,
        },
    )
    assert registered.status_code == 201, registered.text
    login = await client.post(
        "/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, login.text
    return {
        "id": login.json()["user"]["id"],
        "access_token": login.json()["tokens"]["access_token"],
        "refresh_token": login.json()["tokens"]["refresh_token"],
        "headers": {
            "Authorization": f"Bearer {login.json()['tokens']['access_token']}",
        },
    }


@pytest.mark.asyncio
async def test_nonparticipant_cannot_read_or_mutate_another_battle(client, battle_question_bank):
    owner = await _create_authenticated_account(client, "socket_owner")
    outsider = await _create_authenticated_account(client, "socket_outsider")
    created = await client.post(
        "/battle/create",
        headers=owner["headers"],
        json={
            "title": "Private battle access test",
            "difficulty": "medium",
            "battle_type": "general",
            "battle_mode": "solo",
            "max_players": 1,
            "question_type": "mcq",
            "question_count": 1,
        },
    )
    assert created.status_code == 200, created.text
    battle_id = created.json()["id"]
    question_id = created.json()["questions_data"][0]["questions"][0]["id"]
    started = await client.post(
        f"/battle/{battle_id}/start",
        headers=owner["headers"],
    )
    assert started.status_code == 200, started.text

    requests = [
        client.get(f"/battle/{battle_id}", headers=outsider["headers"]),
        client.get(f"/battle/{battle_id}/participants", headers=outsider["headers"]),
        client.get(f"/battle/{battle_id}/timer", headers=outsider["headers"]),
        client.get(f"/battle/{battle_id}/result", headers=outsider["headers"]),
        client.post(
            f"/battle/{battle_id}/finish",
            headers=outsider["headers"],
        ),
        client.post(
            f"/battle/{battle_id}/submission/{question_id}/verify",
            headers=outsider["headers"],
            json={"question_type": "mcq", "mcq_option": "A"},
        ),
        client.post(
            "/battle/submit-answer",
            headers=outsider["headers"],
            json={
                "battle_id": battle_id,
                "question_id": question_id,
                "question_type": "mcq",
                "section_index": 0,
                "mcq_option": "A",
            },
        ),
    ]
    responses = await asyncio.gather(*requests)

    assert [response.status_code for response in responses] == [
        403,
        403,
        403,
        403,
        403,
        403,
        400,
    ]


@pytest.mark.asyncio
async def test_revoked_session_token_cannot_authenticate_websocket(client):
    account = await _create_authenticated_account(client, "socket_revoked")
    logout = await client.post(
        "/auth/logout",
        headers=account["headers"],
        json={"refresh_token": account["refresh_token"]},
    )
    assert logout.status_code == 200, logout.text

    websocket = FakeWebSocket([_auth_frame(account["access_token"])])
    user = await websocket_security.authenticate_websocket_user(websocket)

    assert user is None
    assert websocket.close_code == 4401
