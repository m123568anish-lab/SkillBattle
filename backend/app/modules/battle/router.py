from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, Query
from fastapi import status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session
from sqlalchemy import select
import json
import logging
import math
from datetime import datetime

from app.database.session import get_db
from app.database.session import AsyncSessionLocal
from app.models.user import User
from app.core.dependencies import get_current_user
from app.core.security.websocket import authenticate_websocket_user
from app.models.battle import BattleParticipant, BattleResult, BattleRoom, BattleSubmission

from app.modules.battle.schemas import (
    CreateBattleRequest,
    JoinBattleRequest,
    LeaveBattleRequest,
    BattleResponse,
    BattleParticipantResponse,
    MatchmakingRequest,
    SoloFinishRequest,
    BattleConfigCreate,
    BattleConfigResponse,
    SubmitAnswerRequest,
    VerifyBattleSubmissionRequest,
    BattleSubmissionResponse,
    BattleSubmissionVerificationResponse,
    BattleResultResponse,
)

from app.modules.battle.placement_progress import router as placement_router
from app.modules.battle.service import BattleCreationConflict, battle_service
from app.modules.battle.config.service import battle_config_service
from app.modules.battle.question_engine import question_engine
from app.modules.battle.websocket import battle_ws
from app.modules.battle.events import BattleEvent
from app.modules.battle.replay import battle_replay_service
from app.modules.battle.timer import battle_timer
from app.modules.battle.repository import battle_repository
from app.modules.xp.service import xp_service
from app.modules.company.service import company_service
from app.modules.college.service import college_service
from app.modules.compiler.executor.execution_manager import RunnerUnavailable

router = APIRouter(
    prefix="/battle",
    tags=["Battle"],
)
router.include_router(placement_router)
logger = logging.getLogger(__name__)


def battle_to_response(battle, *, submitted_question_ids: list[int] | None = None) -> BattleResponse:
    completed = battle.status in {"completed", "finished", "finalized"}
    questions_data = question_engine.sanitize_sections_for_client(
        battle.questions_data or [],
        current_section_index=battle.current_section_index,
        is_completed=completed,
    )
    return BattleResponse(
        id=battle.id,
        title=battle.title,
        creator_id=battle.creator_id,
        mode=getattr(battle, "mode", getattr(battle, "battle_mode", "solo")) or "solo",
        type=getattr(battle, "type", getattr(battle, "battle_type", "general")) or "general",
        difficulty=battle.difficulty,
        problem_id=battle.problem_id,
        status=battle.status,
        current_round=getattr(battle, "current_round", 1) or 1,
        round_state=getattr(battle, "round_state", getattr(battle, "round_status", "created")) or "created",
        max_players=battle.max_players,
        config_id=battle.config_id,
        battle_type=battle.battle_type,
        current_section_index=battle.current_section_index,
        sections_config=battle.sections_config or [],
        questions_data=questions_data,
        started_at=battle.started_at,
        expires_at=getattr(battle, "expires_at", None),
        ended_at=battle.ended_at,
        created_at=battle.created_at,
        submitted_question_ids=submitted_question_ids or [],
    )

@router.get("/solo/mcq/availability")
async def solo_mcq_availability(
    difficulty: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Count playable questions using the same rules as battle creation."""
    from app.models.question import Question
    from app.modules.battle.question_engine import question_engine

    counts = dict.fromkeys(("Algorithms", "System Design", "SQL", "JavaScript"), 0)
    from sqlalchemy import func
    from app.modules.mcq_rotation import fingerprint
    unique = {topic: set() for topic in counts}
    rows = await db.stream(select(
        Question.title, Question.description, Question.options, Question.correct_option,
        Question.question_type, Question.is_validated, Question.skill_category,
    ).where(
        *([func.lower(func.trim(Question.difficulty)) == difficulty.lower()] if difficulty else []),
        Question.question_type == "mcq",
        Question.is_active.is_(True),
        Question.is_validated.is_(True),
    ))
    async for row in rows:
        if question_engine._is_adaptively_eligible(row):
            for topic in counts:
                if question_engine.category_matches(topic, row.skill_category):
                    unique[topic].add(fingerprint(row.description))
    return {topic: len(prompts) for topic, prompts in unique.items()}


@router.get("/health")
async def health():
    return {
        "module": "Battle",
        "status": "healthy",
    }

# ==========================================================
# Battle Types & Configs
# ==========================================================

@router.get("/types")
async def get_battle_types():
    return {
        "types": [
            {
                "id": "general",
                "name": "General Competitive Battle",
                "desc": "Standard 1v1 algorithmic duel.",
                "icon": "sword",
            },
            {
                "id": "placement",
                "name": "Hybrid Placement Assessment",
                "desc": "Full placement test with MCQs, Coding, Debugging & Technical Qs.",
                "icon": "trophy",
            },
            {
                "id": "company",
                "name": "Company-Style Assessment",
                "desc": "Assessment based on public company hiring patterns.",
                "icon": "building",
            },
            {
                "id": "college",
                "name": "College Placement Test",
                "desc": "Batch placement assessment configured by placement cells.",
                "icon": "graduation-cap",
            },
            {
                "id": "tournament",
                "name": "Tournament Battle",
                "desc": "High-stakes ranked tournament match.",
                "icon": "medal",
            },
            {
                "id": "practice",
                "name": "Solo Skill Practice",
                "desc": "Self-paced solo practice with MCQs and coding tasks.",
                "icon": "target",
            },
        ]
    }


@router.get("/configs", response_model=list[BattleConfigResponse])
async def list_battle_configs(
    battle_type: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    return await battle_config_service.list_configs(db, battle_type)


@router.post("/config", response_model=BattleConfigResponse)
async def create_battle_config(
    request: BattleConfigCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if request.company_id is not None and request.college_id is not None:
        raise HTTPException(status_code=400, detail="A battle configuration can belong to only one organization.")

    if request.company_id is not None:
        company = await company_service.get_company_for_user(db, current_user)
        if (
            not company
            or company.id != request.company_id
            or company.status != "verified"
            or request.battle_type.value != "company"
            or request.job_id is None
        ):
            raise HTTPException(status_code=403, detail="Verified company staff can configure assessments only for their own jobs.")
    elif request.job_id is not None or request.battle_type.value == "company":
        raise HTTPException(status_code=403, detail="Company assessments must be created by the verified job owner.")

    if request.college_id is not None:
        college = await college_service.get_user_college(db, current_user)
        if (
            not college
            or college.id != request.college_id
            or request.battle_type.value != "college"
        ):
            raise HTTPException(status_code=403, detail="College staff can configure assessments only for their own institution.")
    elif request.battle_type.value == "college":
        raise HTTPException(status_code=403, detail="College assessments require an institution owner.")

    return await battle_config_service.create_config(db, request)


# ==========================================================
# Create / Join / Leave Battle
# ==========================================================

@router.post("/create", response_model=BattleResponse)
async def create_battle(
    request: CreateBattleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        battle = await battle_service.create_battle(db, current_user, request)
        if battle.questions_data:
            battle.questions_data = question_engine.sanitize_sections_for_client(
                battle.questions_data,
                current_section_index=battle.current_section_index,
                is_completed=False,
            )
        return battle_to_response(battle)
    except BattleCreationConflict as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/join", response_model=BattleResponse)
async def join_battle(
    request: JoinBattleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        battle = await battle_service.join_battle(db, request.battle_id, current_user)
        return battle_to_response(battle)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/leave")
async def leave_battle(
    request: LeaveBattleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await battle_service.leave_battle(db, request.battle_id, current_user)
    return {"message": "Battle left successfully."}


@router.get("/waiting", response_model=list[BattleResponse])
async def waiting_battles(
    db: AsyncSession = Depends(get_db),
):
    battles = await battle_service.waiting_battles(db)
    return [battle_to_response(battle) for battle in battles]


@router.get("/history")
async def battle_history(
    limit: int = Query(default=10, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.models.battle import BattleRoom, BattleParticipant, BattleResult
    stmt = (
        select(BattleRoom, BattleParticipant, BattleResult)
        .join(BattleParticipant, BattleParticipant.battle_id == BattleRoom.id)
        .outerjoin(BattleResult, BattleResult.battle_id == BattleRoom.id)
        .where(BattleParticipant.user_id == current_user.id)
        .order_by(BattleRoom.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    rows = (await db.execute(stmt)).all()
    history = []
    for room, part, res in rows:
        history.append({
            "battle_id": room.id,
            "title": room.title,
            "battle_type": room.battle_type,
            "difficulty": room.difficulty,
            "status": room.status,
            "score": part.score,
            "rank": part.rank,
            "is_winner": bool(res and res.winner_id == current_user.id and not res.is_draw),
            "xp_earned": (
                150 if res and res.winner_id == current_user.id and not res.is_draw
                else 50 if res
                else 0
            ),
            "accuracy": float(res.accuracy_percentage if res else 0.0),
            "created_at": room.created_at.isoformat() if room.created_at else None,
        })
    return {"history": history, "total": len(history)}



# ==========================================================
# Battle Details (Sanitized for client)
# ==========================================================

@router.get("/{battle_id}", response_model=BattleResponse)
async def battle_details(
    battle_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    battle = await battle_service.get_battle(db, battle_id)
    if battle is None:
        raise HTTPException(status_code=404, detail="Battle not found.")
    if await battle_repository.get_participant(db, battle_id, current_user.id) is None:
        raise HTTPException(status_code=403, detail="Only battle participants can view this room.")

    # Sanitize payload questions if running
    is_completed = battle.status in ("completed", "finished", "finalized")
    if battle.questions_data:
        battle.questions_data = question_engine.sanitize_sections_for_client(
            battle.questions_data,
            current_section_index=battle.current_section_index,
            is_completed=is_completed,
        )

    submissions_result = await db.execute(
        select(BattleSubmission.question_id, BattleSubmission.mcq_option, BattleSubmission.verdict).where(
            BattleSubmission.battle_id == battle.id,
            BattleSubmission.user_id == current_user.id,
            BattleSubmission.question_id.is_not(None),
        )
    )
    saved = {qid: (answer, verdict) for qid, answer, verdict in submissions_result.all()}
    response = battle_to_response(battle, submitted_question_ids=list(saved))
    if battle.status in {"completed", "finished", "finalized"}:
        for section in response.questions_data:
            if section.get("question_type") == "mcq":
                for question in section["questions"]:
                    answer, verdict = saved.get(question["id"], (None, None))
                    question["my_answer"] = answer
                    question["my_correct"] = verdict == "Correct"
    return response


@router.post("/{battle_id}/start", response_model=BattleResponse)
async def start_battle(
    battle_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        battle = await battle_service.start_battle(db, battle_id, current_user)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return battle_to_response(battle)


@router.post("/{battle_id}/advance-round", response_model=BattleResponse)
async def advance_round(
    battle_id: str,
    request: dict | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    target_round = None
    if request:
        target_round = request.get("target_round")
    try:
        battle = await battle_service.advance_battle_round(db, battle_id, current_user, target_round)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return battle_to_response(battle)


@router.get("/{battle_id}/participants", response_model=list[BattleParticipantResponse])
async def participants(
    battle_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if await battle_repository.get_participant(db, battle_id, current_user.id) is None:
        raise HTTPException(status_code=403, detail="Only battle participants can view the leaderboard.")
    return await battle_service.participants(db, battle_id)


# ==========================================================
# Submit Answer (MCQ, Coding, Debugging, Technical)
# ==========================================================

@router.post("/submit-answer", response_model=BattleSubmissionResponse)
async def submit_answer(
    request: SubmitAnswerRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await battle_service.submit_answer(db, current_user, request)
    except RunnerUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The code runner is unavailable. Please try again later.",
        ) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post(
    "/{battle_id}/submission/{question_id}/verify",
    response_model=BattleSubmissionVerificationResponse,
)
async def verify_battle_submission(
    battle_id: str,
    question_id: int,
    request: VerifyBattleSubmissionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    battle = await battle_service.get_battle(db, battle_id)
    if battle is None:
        raise HTTPException(status_code=404, detail="Battle not found.")
    if await battle_repository.get_participant(db, battle_id, current_user.id) is None:
        raise HTTPException(status_code=403, detail="Only battle participants can verify a submission.")
    return await battle_service.verify_saved_submission(
        db,
        current_user,
        battle_id,
        question_id,
        request,
    )


# ==========================================================
# Anti-Cheat Telemetry Endpoint
# ==========================================================

@router.post("/{battle_id}/anti-cheat")
async def record_anti_cheat(
    battle_id: str,
    event_type: str = Query(..., description="tab_switch, focus_lost, copy_paste"),
    metadata: dict | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await battle_service.record_anti_cheat_event(
        db, battle_id, current_user, event_type, metadata or {}
    )


# ==========================================================
# Finish Battle & Comprehensive Result
# ==========================================================

@router.post("/{battle_id}/finish")
async def finish_battle(
    battle_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    battle = await battle_service.get_battle(db, battle_id)
    if battle is None:
        raise HTTPException(status_code=404, detail="Battle not found.")
    participant = await battle_repository.get_participant(db, battle_id, current_user.id)
    if participant is None and not (current_user.is_superuser or current_user.role.lower() == "admin"):
        raise HTTPException(status_code=403, detail="Only battle participants or platform admins can finish this battle.")

    try:
        res = await battle_service.finish_battle(db, battle_id)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if res is None:
        raise HTTPException(status_code=404, detail="Battle not found or already finished.")
    return res


@router.get("/{battle_id}/result", response_model=BattleResultResponse)
async def get_battle_result(
    battle_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    battle = await battle_service.get_battle(db, battle_id)
    if battle is None:
        raise HTTPException(status_code=404, detail="Battle not found.")
    participant = await battle_repository.get_participant(db, battle_id, current_user.id)
    authorized = participant is not None or current_user.is_superuser or current_user.role.lower() == "admin"
    if not authorized and battle.company_id is not None:
        company = await company_service.get_company_for_user(db, current_user)
        authorized = company is not None and str(company.id) == battle.company_id
    if not authorized and battle.college_id is not None:
        college = await college_service.get_user_college(db, current_user)
        authorized = college is not None and str(college.id) == battle.college_id
    if not authorized:
        raise HTTPException(status_code=403, detail="You do not have access to this battle result.")

    stmt = select(BattleResult).where(BattleResult.battle_id == battle_id)
    res = (await db.execute(stmt)).scalar_one_or_none()
    if not res:
        # Generate result on the fly if needed
        try:
            res_data = await battle_service.finish_battle(db, battle_id)
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc
        if not res_data:
            raise HTTPException(status_code=404, detail="Battle result not found.")
        res = (await db.execute(stmt)).scalar_one_or_none()

    return res


# ==========================================================
# WebSocket Endpoint with Reconnect & Sync Support
# ==========================================================

async def _authenticate_battle_websocket(
    websocket: WebSocket,
    battle_id: str,
) -> User | None:
    current_user = await authenticate_websocket_user(
        websocket,
        claimed_user_id=websocket.query_params.get("user_id"),
    )
    if current_user is None:
        return None

    async with AsyncSessionLocal() as db:
        battle = await battle_repository.get_battle(db, battle_id)
        participant = await battle_repository.get_participant(
            db, battle_id, str(current_user.id)
        )
    if battle is None or participant is None:
        await websocket.close(code=4403)
        return None
    # Joining the last seat moves a room to ready while clients may be reconnecting.
    if battle.status not in {"waiting", "ready", "running"}:
        await websocket.close(code=4403)
        return None

    return current_user


@router.websocket("/ws/{battle_id}")
async def battle_socket(
    websocket: WebSocket,
    battle_id: str,
):
    current_user = await _authenticate_battle_websocket(websocket, battle_id)
    if current_user is None:
        return

    user_id = str(current_user.id)
    if not await battle_ws.connect(battle_id, websocket, user_id=user_id):
        return

    try:
        await battle_ws.broadcast(
            battle_id,
            BattleEvent.PLAYER_JOINED.value,
            {"players": battle_ws.room_size(battle_id)},
        )

        while battle_ws.is_connected(websocket):
            raw = await websocket.receive_text()
            try:
                message = json.loads(raw)
            except json.JSONDecodeError:
                continue
            if not isinstance(message, dict):
                continue

            event = message.get("event")
            data = message.get("data")
            data = data if isinstance(data, dict) else {}

            # Handle heartbeats or sync
            if event == "ping":
                await websocket.send_text(json.dumps({"event": "pong"}))
                continue

            # Defensive validation: Only permit approved client event types
            allowed_events = {"ping", "chat", "telemetry", "typing", "ready"}
            if event in allowed_events:
                await battle_ws.broadcast(
                    battle_id,
                    event,
                    {**data, "user_id": user_id},
                )

    except WebSocketDisconnect:
        logger.debug("Battle WebSocket disconnected normally: battle_id=%s", battle_id)
    except RuntimeError:
        if battle_ws.is_connected(websocket):
            raise
        logger.debug(
            "Battle WebSocket closed during send/receive: battle_id=%s",
            battle_id,
        )
    finally:
        if battle_ws.is_registered(battle_id, websocket):
            disconnected_user_id = battle_ws.disconnect(battle_id, websocket)
            if disconnected_user_id is not None:
                await battle_ws.broadcast(
                    battle_id,
                    BattleEvent.PLAYER_LEFT.value,
                    {"players": battle_ws.room_size(battle_id)},
                )


# ==========================================================
# Queue & Matchmaking Endpoints
# ==========================================================

@router.post("/queue/join")
async def join_queue(
    request: MatchmakingRequest | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await battle_service.join_queue(db, current_user, request)


@router.get("/queue/status")
async def queue_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.modules.battle.matchmaking.engine import matchmaking_engine
    active = await battle_repository.get_active_battle_for_user(db, current_user.id)
    status = {
        "matched": active is not None,
        "queue_size": matchmaking_engine.queue_size(),
    }
    if active is not None:
        status["battle_id"] = active.battle_id
    return status


@router.post("/queue/leave")
async def leave_queue(
    current_user: User = Depends(get_current_user),
):
    return await battle_service.leave_queue(current_user)


# ==========================================================
# Timer, Replay & Solo Finish
# ==========================================================

@router.get("/{battle_id}/timer")
async def timer(
    battle_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    battle = await battle_service.get_battle(db, battle_id)
    if battle is None:
        raise HTTPException(status_code=404, detail="Battle not found.")
    if await battle_repository.get_participant(db, battle_id, current_user.id) is None:
        raise HTTPException(status_code=403, detail="Only battle participants can view this timer.")

    if battle.status != "running":
        remaining_seconds = 0
    elif battle.expires_at is not None:
        remaining_seconds = max(
            0,
            math.ceil((battle.expires_at - datetime.utcnow()).total_seconds()),
        )
    else:
        remaining_seconds = battle_timer.remaining(battle_id)

    return {
        "remaining_seconds": remaining_seconds,
        "running": battle.status == "running" and remaining_seconds > 0,
    }


@router.get("/{battle_id}/replay")
def replay(battle_id: str, db: Session = Depends(get_db)):
    return battle_replay_service.replay(db, battle_id)


@router.post("/solo/finish")
async def solo_finish(
    request: SoloFinishRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if request.xp_earned > 0 or request.coding_solved:
        raise HTTPException(
            status_code=410,
            detail="Client-reported battle results are no longer accepted. Submit answers through a server-created battle.",
        )

    correct_count = 0
    for res in request.mcq_results or []:
        from app.models.user_skill_stat import UserSkillStat
        stmt = select(UserSkillStat).where(
            UserSkillStat.user_id == current_user.id,
            UserSkillStat.subject == res.category,
        )
        stat = (await db.execute(stmt)).scalar_one_or_none()
        if not stat:
            stat = UserSkillStat(
                user_id=current_user.id,
                subject=res.category,
                correct_attempts=0,
                total_attempts=0,
            )
            db.add(stat)
        stat.total_attempts += 1
        if res.correct:
            stat.correct_attempts += 1
            correct_count += 1

    mcq_xp = correct_count * 15
    if mcq_xp > 0:
        await xp_service.add_xp(db, current_user, mcq_xp, commit=False)

    await db.commit()
    progression = await xp_service.get_user_xp(db, current_user)
    return {
        "status": "success",
        "xp_added": mcq_xp,
        "total_xp": progression.total_xp,
        "level": progression.level,
    }
