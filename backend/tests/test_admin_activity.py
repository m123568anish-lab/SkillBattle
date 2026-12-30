import pytest
from app.core.dependencies import get_current_user, get_current_admin
from app.database.session import AsyncSessionLocal
from app.main import app
from app.models.user import User
from app.models.xp import XPLedger
from app.models.profile import Profile
from app.models.question import Question, UserSubmission
from app.models.roadmap import Roadmap, RoadmapWeek, RoadmapTask
from app.models.battle.battle_participant import BattleParticipant
from app.models.battle.battle_room import BattleRoom


@pytest.mark.asyncio
async def test_monitor(client):
    url = "/api/v1/admin/activity"
    async with AsyncSessionLocal() as db:
        for key in ("monitor1", "monitor2"):
            db.add(User(id=key, username=key, full_name=key, email=key+"@example.org",
                        password_hash="hidden", role="student", account_type="student"))
        await db.flush()
        db.add(XPLedger(user_id="monitor1", source="quiz", amount=12, reference_id="private"))
        plan = Roadmap(user_id="monitor1", title="Placement", duration_weeks=1)
        week = RoadmapWeek(roadmap=plan, week_number=1, title="Week one")
        db.add_all([RoadmapTask(week=week, day=1, topic="Arrays", difficulty="easy") for _ in range(13)])
        room = BattleRoom(title="Quiz", creator_id="monitor1", battle_type="MCQ", battle_mode="solo", difficulty="easy")
        db.add(room)
        await db.flush()
        db.add(BattleParticipant(user_id="monitor1", battle_id=room.id, score=19))
        db.add(Profile(user_id="monitor1", onboarding_preferences={
            "placement_rounds_v1": {"Interview": {"rounds": 2, "latest": 0, "order": [1]}}}))
        question = Question(title="Monitor arrays", slug="monitor-arrays", difficulty="easy", description="Test")
        db.add(question)
        await db.flush()
        db.add(UserSubmission(user_id="monitor1", question_id=question.id, solved=True,
                              language="python", source_code="private_code"))
        await db.commit()
    app.dependency_overrides[get_current_user] = lambda: User(role="student", account_type="student")
    for path in ("", "/monitor1/xp"):
        assert (await client.get(url+path)).status_code == 403
    app.dependency_overrides[get_current_admin] = lambda: User(role="admin")
    res = await client.get(url+"?q=%40MONITOR1")
    assert res.json()["total"] == 1 and "hidden" not in res.text
    for kind in ("matches", "tasks", "practice", "assessments", "coding", "quests", "interviews", "xp"):
        data = await client.get(url+"/monitor2/"+kind)
        assert data.json() == {"items": [], "more": False}
    res = await client.get(url+"/monitor1/xp")
    assert res.json()["items"][0]["status"] == 12 and "private" not in res.text
    page = (await client.get(url+"/monitor1/tasks")).json()
    assert page["more"] and len(page["items"]) == 12
    last = (await client.get(url+"/monitor1/tasks?offset=12")).json()
    assert not last["more"] and last["items"][0]["status"] == "Pending"
    matches = (await client.get(url+"/monitor1/matches")).json()
    assert matches["items"][0]["score"] == 19
    rounds = (await client.get(url+"/monitor1/rounds")).json()["items"]
    assert rounds == [{"id": "Interview", "title": "Interview", "at": None,
                       "status": "Unscored", "rounds": 2}]
    coding = await client.get(url+"/monitor1/coding")
    assert coding.json()["items"][0]["status"] == "Solved"
    assert "private_code" not in coding.text
