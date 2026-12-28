"""Rotate validated questions without storing answers or creating a second bank."""
from random import SystemRandom
from sqlalchemy import select
from app.models.battle import BattleParticipant, BattleRoom

_rng = SystemRandom()


def fingerprint(prompt):
    return " ".join((prompt or "").split()).casefold()


async def recent_prompts(db, users):
    # Include abandoned rooms as well as completed ones, once per room.
    rooms = select(BattleParticipant.battle_id).where(BattleParticipant.user_id.in_(users))
    history = await db.scalars(
        select(BattleRoom.questions_data).where(BattleRoom.id.in_(rooms))
        .order_by(BattleRoom.created_at.desc()).limit(30)
    )
    seen = {}
    for age, sections in enumerate(history):
        for section in sections or []:
            for question in section.get("questions", []):
                seen.setdefault(fingerprint(question.get("description")), age)
    return seen


def rotate(rows, seen, used):
    """Unseen first, then oldest exposures. Prefer explained items on ties."""
    pool = list(rows)
    _rng.shuffle(pool)
    pool.sort(key=lambda q: (
        seen.get(fingerprint(q.description), 31),
        bool((q.explanation or "").strip()),
    ), reverse=True)
    unique = set(used)
    for q in pool:
        key = fingerprint(q.description)
        if key and key not in unique:
            unique.add(key)
            yield q
