import pytest
from unittest.mock import AsyncMock
from app.modules.battle_coach import coach_chat_router as coach


@pytest.mark.asyncio
async def test_coach_chat(client, monkeypatch):
    from uuid import uuid4
    path = "/api/v1/coach/chat"
    q = {"message":"Explain binary search"}
    assert (await client.post(path,json=q)).status_code == 401
    name = "coach_" + uuid4().hex[:9]
    login = dict(email=name+"@example.com", password="StrongPass#123")
    reg = await client.post("/auth/register",json=dict(**login,username=name,full_name="Coach Student"))
    assert reg.status_code == 201, reg.text
    token = (await client.post("/auth/login",json=login)).json()["tokens"]["access_token"]
    headers = {"Authorization":"Bearer "+token}
    monkeypatch.setattr(coach.settings,"AI_PROVIDER","openai")
    monkeypatch.setattr(coach.settings,"OPENAI_API_KEY","")
    stub = AsyncMock(return_value="Generated answer for testing")
    monkeypatch.setattr(coach.ai_provider,"generate",stub)
    res = await client.post(path,json=q,headers=headers)
    assert res.status_code == 200, res.text
    assert res.json()["source"]=="study_guide" and "mid" in res.json()["reply"]
    stub.assert_not_awaited()
    monkeypatch.setattr(coach.settings,"OPENAI_API_KEY","test")
    assert (await client.post(path,json=q,headers=headers)).json()["source"]=="openai"
    stub.side_effect=TimeoutError()
    assert (await client.post(path,json=q,headers=headers)).json()["source"]=="study_guide"


@pytest.mark.asyncio
async def test_gemini_adapter(monkeypatch):
    for key in ("ALL_PROXY", "all_proxy", "HTTPS_PROXY", "https_proxy", "http_proxy", "HTTP_PROXY"):
        monkeypatch.delenv(key, raising=False)
    import httpx
    from app.modules.ai.providers.gemini_provider import GeminiProvider

    async def fake_post(self, url, *, headers, json):
        assert headers["x-goog-api-key"] == "test-only"
        assert "test-only" not in url
        assert json["contents"][0]["parts"][0]["text"] == "question"
        return httpx.Response(200, request=httpx.Request("POST", url), json={
            "candidates": [{"content": {"parts": [{"text": "worked example"}]}}]
        })

    monkeypatch.setattr(coach.settings, "GEMINI_API_KEY", "test-only")
    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    assert await GeminiProvider().generate("question") == "worked example"
