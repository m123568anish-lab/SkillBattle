"""Read-only admin views. Project only the fields needed for each activity."""
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_admin
from app.database.session import get_db
from app.models.user import User
from app.models.profile import Profile
from app.models.campaign_attempt import CampaignAttempt
from app.models.battle.battle_participant import BattleParticipant as Player
from app.models.battle.battle_room import BattleRoom as Room
from app.models.roadmap import Roadmap, RoadmapWeek as Week, RoadmapTask as Task
from app.models.question import Question, UserSubmission as Submission
from app.models.college import CollegeAssessment, CollegeAssessmentSubmission as CollegeResult
from app.models.compiler import CodeSubmission as Code
from app.models.problem import Problem
from app.models.daily_practice import DailyPracticeSession as Daily
from app.models.assessment_engine import AssessmentAttempt as Attempt, UnifiedAssessment
from app.models.interview import InterviewSession as Interview
from app.models.quest_map import QuestProgress as Quest, QuestMapLevel
from app.models.xp import XPLedger

router = APIRouter(prefix="/activity", dependencies=[Depends(get_current_admin)])
Kind = Literal["matches", "tasks", "coding", "practice", "assessments", "interviews", "quests", "xp", "rounds", "campaigns", "compiler", "college"]


@router.get("")
async def directory(
    response: Response, q: str = Query("", max_length=100),
    role: str = Query("", max_length=50), enabled: bool | None = None,
    offset: int = Query(0, ge=0), db: AsyncSession = Depends(get_db),
):
    response.headers["Cache-Control"] = "private, no-store"
    filters = []
    term = q.strip().removeprefix("@")
    if term:
        filters.append(or_(*(col.icontains(term, autoescape=True)
                             for col in (User.full_name, User.username, User.email, User.id))))
    if role:
        filters.append(User.role == role)
    if enabled is not None:
        filters.append(User.is_active == enabled)
    total = await db.scalar(select(func.count()).select_from(User).where(*filters))
    rows = await db.execute(select(
        User.id, User.username, User.full_name, User.email, User.role, User.is_active,
        User.is_superuser, User.created_at, User.last_login, User.login_count,
    ).where(*filters).order_by(User.created_at.desc(), User.id).offset(offset).limit(20))
    return {"total": total, "users": rows.mappings().all()}


def history(kind, uid):
    def events(model, time, title, status, *metrics):
        return select(model.id, time.label("at"), title.label("title"),
                      status.label("status"), *metrics).select_from(model)

    if kind == "matches":
        stmt = events(Player, Player.joined_at, Room.title, Room.status, Player.score,
                      Player.rank, Room.battle_mode, Room.battle_type, Room.ended_at,
                      Player.status.label("participation")).join(Room, Room.id == Player.battle_id)
        return stmt.where(Player.user_id == uid)
    if kind == "tasks":
        stmt = events(Task, Task.completed_at, Task.topic,
                      case((Task.completed, "Completed"), else_="Pending"),
                      Roadmap.title.label("plan"), Week.week_number, Task.day, Task.difficulty)
        return (stmt.join(Week, Week.id == Task.week_id).join(Roadmap, Roadmap.id == Week.roadmap_id)
                .where(Roadmap.user_id == uid))
    if kind == "college":
        stmt = events(CollegeResult, CollegeResult.submitted_at, CollegeAssessment.title,
                      CollegeResult.status, CollegeResult.total_score, CollegeResult.percentage,
                      CollegeResult.coding_score, CollegeResult.mcq_score)
        return stmt.join(CollegeAssessment, CollegeAssessment.id == CollegeResult.assessment_id).where(
            CollegeResult.student_id == uid)
    if kind == "coding":
        stmt = events(Submission, Submission.created_at, Question.title,
                      case((Submission.solved, "Solved"), else_="Attempted"),
                      Submission.language, Submission.passed_tests, Submission.total_tests)
        return stmt.join(Question, Question.id == Submission.question_id).where(Submission.user_id == uid)
    if kind == "compiler":
        stmt = events(Code, Code.submitted_at, Problem.title, Code.verdict,
                      Code.language, Code.passed_tests, Code.total_tests)
        return stmt.join(Problem, Problem.id == Code.problem_id).where(Code.user_id == uid)
    if kind == "practice":
        stmt = events(Daily, Daily.updated_at, Problem.title, Daily.status, Daily.session_date)
        return stmt.join(Problem, Problem.id == Daily.problem_id).where(Daily.user_id == uid)
    if kind == "assessments":
        stmt = events(Attempt, Attempt.start_time, UnifiedAssessment.title, Attempt.status,
                      Attempt.score, Attempt.max_possible_score, Attempt.submitted_at)
        return stmt.join(UnifiedAssessment, UnifiedAssessment.id == Attempt.assessment_id).where(
            Attempt.user_id == uid)
    if kind == "interviews":
        return events(Interview, Interview.started_at, Interview.role, Interview.status,
                      Interview.interview_type, Interview.overall_score,
                      Interview.total_questions).where(Interview.user_id == uid)
    if kind == "quests":
        stmt = events(Quest, Quest.updated_at, QuestMapLevel.title, Quest.status,
                      Quest.stars, Quest.attempts, Quest.best_accuracy)
        return stmt.join(QuestMapLevel, QuestMapLevel.id == Quest.level_id).where(Quest.user_id == uid)
    if kind == "campaigns":
        return events(CampaignAttempt, CampaignAttempt.updated_at, CampaignAttempt.track,
                      CampaignAttempt.status, CampaignAttempt.level_id).where(CampaignAttempt.user_id == uid)
    return events(XPLedger, XPLedger.created_at, XPLedger.source,
                  XPLedger.amount).where(XPLedger.user_id == uid)


@router.get("/{user_id}/{kind}")
async def activity(user_id: str, kind: Kind, response: Response,
                   offset: int = Query(0, ge=0), db: AsyncSession = Depends(get_db)):
    response.headers["Cache-Control"] = "private, no-store"
    if not await db.scalar(select(User.id).where(User.id == user_id)):
        raise HTTPException(404, "Account not found")
    if kind == "rounds":
        prefs = await db.scalar(select(Profile.onboarding_preferences).where(Profile.user_id == user_id))
        tracks = (prefs or {}).get("placement_rounds_v1") or {}
        items = []
        for title in ("MCQ", "Aptitude", "Coding", "Interview"):
            record = tracks.get(title)
            if not isinstance(record, dict):
                continue
            item = {"id": title, "title": title, "status": "Synced", "at": None}
            fields = ["rounds", "attempted"]
            if title == "Interview":
                item["status"] = "Unscored"
            else:
                fields.extend(["latest", "best"])
            for field in fields:
                if type(record.get(field)) is int:
                    item[field] = record[field]
            items.append(item)
        return {"items": items[offset:], "more": False}
    stmt = history(kind, user_id)
    cols = stmt.selected_columns
    order = cols.at.desc().nulls_first() if kind == "tasks" else cols.at.desc().nulls_last()
    rows = (await db.execute(stmt.order_by(order, cols.id.desc()).offset(offset).limit(13))).mappings().all()
    return {"items": rows[:12], "more": len(rows) > 12}
