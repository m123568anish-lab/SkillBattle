"""Private practice checkpoints and a server-scored weekly multiplayer league."""
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StrictInt, model_validator
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.models.battle import BattleParticipant, BattleRoom
from app.models.profile import Profile
from app.models.user import User

router = APIRouter()
IST = timezone(timedelta(hours=5, minutes=30))
KEY = "placement_rounds_v1"


class Checkpoint(BaseModel):
    track: Literal["MCQ", "Aptitude", "Coding", "Interview"]
    order: list[StrictInt] = Field(min_length=50, max_length=50)
    rounds: StrictInt = Field(ge=1, le=1000000)
    best: StrictInt = Field(ge=0, le=5)
    latest: StrictInt = Field(ge=0, le=5)
    attempted: StrictInt = Field(ge=0, le=5)

    @model_validator(mode="after")
    def validate_round(self):
        size = 2 if self.track == "Coding" else 5
        if sorted(self.order) != list(range(50)):
            raise ValueError("Expected a permutation of the track")
        if self.latest > self.attempted or self.attempted > size or not self.latest <= self.best <= size:
            raise ValueError("Invalid round score")
        if self.track == "Interview" and self.best:
            raise ValueError("Interview reflections are unscored")
        return self


@router.get("/placement/progress")
async def progress(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    prefs = await db.scalar(select(Profile.onboarding_preferences).where(Profile.user_id == user.id))
    return {"tracks": (prefs or {}).get(KEY, {})}


@router.put("/placement/progress")
async def save_checkpoint(payload: Checkpoint, db: AsyncSession = Depends(get_db),
                          user: User = Depends(get_current_user)):
    profile = await db.scalar(select(Profile).where(Profile.user_id == user.id).with_for_update())
    if profile is None:
        raise HTTPException(409, "Profile unavailable")
    prefs = dict(profile.onboarding_preferences or {})
    tracks = dict(prefs.get(KEY, {}))
    old = tracks.get(payload.track, {})
    # A delayed retry from a second device must never overwrite newer progress.
    if payload.rounds <= old.get("rounds", 0):
        return {"tracks": tracks}
    today = datetime.now(IST).date().isoformat()
    days = set(old.get("days", []))
    if payload.attempted:
        days.add(today)
    size = 2 if payload.track == "Coding" else 5
    tracks[payload.track] = {
        "order": payload.order,
        "rounds": payload.rounds,
        "offset": (payload.rounds * size - 1) % 50 + 1,
        "days": sorted(days)[-7:],
        "best": max(payload.best, old.get("best", 0)),
        "latest": payload.latest,
        "attempted": payload.attempted,
    }
    profile.onboarding_preferences = {**prefs, KEY: tracks}
    await db.commit()
    return {"tracks": tracks}


@router.get("/placement/league")
async def league(period: Literal["day", "week"] = "week", db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    now = datetime.now(IST)
    monday = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    boundary = now.replace(hour=0, minute=0, second=0, microsecond=0) if period == "day" else monday
    start = boundary.astimezone(timezone.utc).replace(tzinfo=None)
    points = func.sum(BattleParticipant.score)
    ranks = (
        select(BattleParticipant.user_id.label("uid"), points.label("points"),
               func.dense_rank().over(order_by=points.desc()).label("place"))
        .join(BattleRoom, BattleRoom.id == BattleParticipant.battle_id)
        .where(BattleRoom.max_players > 1, BattleRoom.status == "completed",
               BattleRoom.battle_type == "general", BattleRoom.ended_at >= start,
               BattleRoom.ended_at < start + timedelta(days=1 if period == "day" else 7))
        .group_by(BattleParticipant.user_id)
        .subquery()
    )
    # Never publish participant identifiers or accept scores from practice clients.
    rows = (await db.execute(select(ranks.c.place, ranks.c.points, (ranks.c.uid == user.id).label("mine"))
                             .where((ranks.c.place <= 3) | (ranks.c.uid == user.id))
                             .distinct().order_by(ranks.c.place))).mappings().all()
    mine = next((r for r in rows if r["mine"]), None)
    return {"period": period, "since": boundary.date(), "week": monday.date(), "rank": mine["place"] if mine else None,
            "points": mine["points"] if mine else 0,
            "leaders": sorted({r["points"] for r in rows if r["place"] <= 3}, reverse=True)}

