import uuid

import pytest


async def _authenticated_user(client):
    unique = uuid.uuid4().hex[:12]
    email = f"battle-flow-{unique}@example.com"
    password = "StrongPass#123"
    registered = await client.post(
        "/auth/register",
        json={
            "username": f"battle_{unique}",
            "email": email,
            "full_name": "Battle Flow Tester",
            "password": password,
        },
    )
    assert registered.status_code == 201, registered.text
    login = await client.post(
        "/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, login.text
    token = login.json()["tokens"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_social(client):
    a,b,c=[await _authenticated_user(client) for _ in range(3)]
    path="/api/v1/friend"
    async def me(h):
        return (await client.get(path+"/me",headers=h)).json()
    async def people(h,q=""):
        return (await client.get(path+"/network",params={"q":q},headers=h)).json()["people"]
    async def claim(h,v):
        return await client.put(path+"/username",headers=h,json={"username":v})
    assert (await client.get(path+"/me")).status_code==401
    assert (await me(a))["confirmed"] is False
    assert (await claim(a,"@Alpha_42")).status_code==200
    assert (await claim(b,"ALPHA_42")).status_code==409
    assert (await claim(b,"a b")).status_code==422
    assert (await claim(b,"Beta_42")).status_code==200
    assert (await me(a))["confirmed"] and (await me(a))["level"]==1
    aid,bid,cid=[(await me(h))["id"] for h in (a,b,c)]
    assert (await people(a,"@BET"))==[dict(id=bid,username="beta_42",following=False,follower=False)]
    assert await people(a,(await me(c))["username"])==[]
    async def follow(h,uid):
        return (await client.post(path+"/",headers=h,json={"friend_id":uid})).status_code
    assert await follow(a,aid)==400
    assert await follow(a,cid)==404
    assert await follow(a,bid)==201
    assert await follow(a,bid)==409
    assert (await people(b))[0]["follower"] and not (await people(b))[0]["following"]
    assert await follow(b,aid)==201
    assert (await people(a))[0]["follower"]
    assert await people(c)==[]
    await client.delete(path+"/"+bid+"?direction=follower",headers=c)
    assert (await people(a))[0]["following"]
    await client.delete(path+"/"+bid+"?direction=follower",headers=a)
    assert not (await people(a))[0]["follower"]
    await client.delete(path+"/"+bid,headers=a)
    assert await people(b)==[]
    assert await follow(a,bid)==201 and await follow(b,aid)==201
    await client.delete(path+"/"+bid+"?direction=both",headers=a)
    assert await people(a)==[]
    assert (await claim(a,"Alpha_New")).status_code==200
    assert not await people(b,"alpha_42")
    await client.put("/profile",headers=c,json={"onboarding_preferences":{"public_handle_v1":(await me(c))["username"]}})
    assert not (await me(c))["confirmed"]
    await client.put("/profile",headers=a,json={"onboarding_preferences":{"goal":"coding"}})
    assert (await me(a))["confirmed"]
