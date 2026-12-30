"""Private social lists. A row is one follow, reciprocal rows are friends."""
import re
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import delete, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.models.friend import Friendship as Edge
from app.models.profile import Profile
from app.models.user import User
from app.models.xp import XP
from .schemas import AddFriendRequest, FriendListResponse, FriendResponse, UsernameRequest
from .service import friend_service

router = APIRouter(prefix="/friend", tags=["Friend"])
KEY = "public_handle_v1"


def public_users():
    return select(User).join(Profile, Profile.user_id == User.id).where(
        User.is_active.is_(True), User.status == "ACTIVE",
        Profile.onboarding_preferences[KEY].as_string() == User.username,
    )


@router.get("/me")
async def identity(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    handle, level = (await db.execute(select(
        select(Profile.onboarding_preferences[KEY].as_string()).where(
            Profile.user_id == user.id).scalar_subquery(),
        select(XP.level).where(XP.user_id == user.id).scalar_subquery(),
    ))).one()
    return {"id": user.id, "username": user.username, "confirmed": handle == user.username,
            "level": level if level and level > 0 else None}


@router.put("/username")
async def claim(payload: UsernameRequest, db: AsyncSession = Depends(get_db),
                user: User = Depends(get_current_user)):
    handle = payload.username.strip().removeprefix("@").lower()
    if not re.fullmatch(r"[a-z0-9_]{3,30}", handle) or handle in {
        "admin", "administrator", "qubira", "support", "moderator", "system", "official"
    }:
        raise HTTPException(422, "Choose 3–30 letters, digits or underscores. Official names are reserved.")
    await db.refresh(user, with_for_update=True)
    if await db.scalar(select(User.id).where(func.lower(User.username) == handle, User.id != user.id)):
        raise HTTPException(409, "That username is taken. Try another.")
    profile = await db.scalar(select(Profile).where(Profile.user_id == user.id).with_for_update())
    if not profile:
        profile = Profile(user_id=user.id, avatar=user.avatar_url or "")
        db.add(profile)
    profile.onboarding_preferences = {**(profile.onboarding_preferences or {}), KEY: handle}
    user.username = handle
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "That username is taken. Try another.")
    return {"username": handle}


@router.get("/network")
async def network(q: str = Query("", max_length=31), db: AsyncSession = Depends(get_db),
                  user: User = Depends(get_current_user)):
    me = user.id
    edges = (await db.execute(select(Edge.user_id, Edge.friend_id).where(
        or_(Edge.user_id == me, Edge.friend_id == me)))).all()
    outgoing = {b for a, b in edges if a == me}
    incoming = {a for a, b in edges if b == me}
    query = public_users().where(User.id != me).order_by(User.username)
    if q:
        prefix = q.strip().removeprefix("@").lower()
        if not re.fullmatch(r"[a-z0-9_]{3,30}", prefix):
            raise HTTPException(422, "Enter at least 3 username characters.")
        query = query.where(User.username.startswith(prefix, autoescape=True)).limit(20)
    else:
        query = query.where(User.id.in_(outgoing | incoming))
    people = (await db.scalars(query)).all()
    return {"people": [{"id": p.id, "username": p.username, "following": p.id in outgoing,
                        "follower": p.id in incoming} for p in people]}


@router.get("", response_model=FriendListResponse, include_in_schema=False)
@router.get("/", response_model=FriendListResponse)
async def list_friends(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = await friend_service.get_friends(db, current_user)
    return FriendListResponse(friends=[
        FriendResponse(user_id=e.friend_id, username=e.friend.username, full_name=e.friend.username,
                       avatar_url=None, created_at=str(e.created_at))
        for e in rows if e.friend and e.friend.is_active and e.friend.status == "ACTIVE"
    ])


@router.post("", response_model=FriendResponse, status_code=201, include_in_schema=False)
@router.post("/", response_model=FriendResponse, status_code=201)
async def add_friend(request: AddFriendRequest, db: AsyncSession = Depends(get_db),
                     current_user: User = Depends(get_current_user)):
    if current_user.id == request.friend_id:
        raise HTTPException(400, "You cannot follow yourself.")
    if not await db.scalar(public_users().where(User.id == current_user.id)):
        raise HTTPException(403, "Choose your username before following people.")
    target = await db.scalar(public_users().where(User.id == request.friend_id))
    if not target:
        raise HTTPException(404, "Username unavailable.")
    try:
        edge = await friend_service.add_friend(db, current_user, target)
    except IntegrityError:
        await db.rollback()
        edge = None
    if not edge:
        raise HTTPException(409, "Already following.")
    return FriendResponse(user_id=target.id, username=target.username, full_name=target.username,
                          avatar_url=None, created_at=str(edge.created_at))


@router.delete("/{friend_id}", status_code=204)
async def remove_friend(friend_id: str, direction: Literal["following", "follower", "both"] = "following",
                        db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    outgoing = (Edge.user_id == current_user.id) & (Edge.friend_id == friend_id)
    incoming = (Edge.friend_id == current_user.id) & (Edge.user_id == friend_id)
    condition = {"following": outgoing, "follower": incoming, "both": outgoing | incoming}[direction]
    await db.execute(delete(Edge).where(condition))
    await db.commit()
