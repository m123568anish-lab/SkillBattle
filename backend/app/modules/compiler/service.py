"""
=========================================================

SkillBattle

Compiler Service

Production Version

=========================================================
"""

from __future__ import annotations

import logging
import asyncio
from math import ceil

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.compiler import (
    CodeSubmission,
)
from app.models.user import User
from app.models.user_skill_stat import UserSkillStat
from app.models.xp import XPLedger
from app.modules.battle.websocket import battle_ws

from app.modules.battle.events import BattleEvent
from app.modules.problem.repository import (
    problem_repository,
)
from app.modules.problem.quality import problem_can_be_solved

from app.modules.compiler.repository import (
    compiler_repository,
)

from app.modules.compiler.executor.execution_manager import (
    execution_manager,
)

from app.modules.compiler.judge import (
    judge_engine, execution_failure,
)

from app.modules.compiler.schemas import (
    RunCodeRequest, SampleResult,
    SubmitCodeRequest,
    RunCodeResponse,
    SubmitCodeResponse,
)
from app.modules.xp.service import xp_service
from app.modules.compiler.utils.compare import compare_output

logger = logging.getLogger(__name__)


class CompilerService:

    # ==========================================================
    # Run Custom Code
    # ==========================================================

    async def run_code(
        self,
        request: RunCodeRequest,
    ) -> RunCodeResponse:

        logger.info(
            "Running custom code in %s",
            request.language,
        )

        def preview(stdin: str):
            return execution_manager.execute(
                language=request.language, source_code=request.source_code, stdin=stdin,
            )

        if request.samples:
            # Use the same output comparator as Submit. A public preview never
            # consults hidden tests and does not create a submission or award XP.
            cases = []
            for sample in request.samples:
                result = await asyncio.to_thread(preview, sample.input)
                failure = execution_failure(result)
                passed = failure is None and compare_output(sample.output, result.stdout)
                cases.append(SampleResult(
                    input=sample.input, expected_output=sample.output,
                    actual_output=result.stdout, passed=passed,
                    status=failure.value if failure else ("Success" if passed else "Wrong Answer"),
                    error=result.stderr, execution_time=int(result.runtime_ms),
                    memory_used=int(result.memory_mb) if getattr(result, "memory_measured", False) else None,
                ))
                if failure:
                    break
            first_error = next((case for case in cases if case.status not in ("Success", "Wrong Answer")), None)
            status = first_error.status if first_error else (
                "Success" if all(case.passed for case in cases) else "Wrong Answer"
            )
            return RunCodeResponse(
                stdout="", stderr="", status=status, test_cases=cases,
                execution_time=max(case.execution_time for case in cases),
                memory_used=max(case.memory_used or 0 for case in cases),
                memory_measured=all(case.memory_used is not None for case in cases),
            )

        result = await asyncio.to_thread(preview, request.stdin)
        failure = execution_failure(result)
        return RunCodeResponse(
            stdout=result.stdout, stderr=result.stderr,
            execution_time=int(result.runtime_ms), memory_used=int(result.memory_mb),
            memory_measured=getattr(result, "memory_measured", False),
            status=failure.value if failure else "Success",
        )

    # ==========================================================
    # Get Problem
    # ==========================================================

    async def _get_problem(
        self,
        db: AsyncSession,
        problem_id: int,
    ):

        problem = await problem_repository.get_problem(

            db,

            problem_id,

        )

        if problem is None:

            raise ValueError(
                "Problem not found."
            )

        return problem

    # ==========================================================
    # Extract Hidden Tests
    # ==========================================================

    def _hidden_testcases(
        self,
        problem,
    ) -> list[dict]:

        tests = []

        for testcase in getattr(problem, "test_cases", []):
            if getattr(
                testcase,
                "is_hidden",
                False,
            ):
                tests.append(
                    {
                        "input": testcase.input_data,
                        "output": testcase.expected_output,
                    }
                )

        return tests


        # ==========================================================
    # Submit Solution
    # ==========================================================

    async def submit_solution(
        self,
        db: AsyncSession,
        current_user,
        request: SubmitCodeRequest,
    ) -> SubmitCodeResponse:

        logger.info(

            "Submitting solution | user=%s problem=%s",

            current_user.id,

            request.problem_id,

        )

        # ------------------------------------------------------
        # Load Problem
        # ------------------------------------------------------

        problem = await self._get_problem(

            db,

            request.problem_id,

        )

        if not problem_can_be_solved(problem):
            raise ValueError(
                "Problem metadata needs repair; submission is disabled until a verified title and statement are restored."
            )

        # ------------------------------------------------------
        # Hidden Test Cases
        # ------------------------------------------------------

        hidden_tests = self._hidden_testcases(
            problem,
        )

        if not hidden_tests:

            raise ValueError(
                "No hidden grading tests are configured. Run the public examples instead."
            )

        judge_result = await asyncio.to_thread(
            judge_engine.judge, language=request.language,
            source_code=request.source_code, testcases=hidden_tests,
        )

        # Serialize the award decision, never the compiler wait.
        await db.execute(
            select(User.id)
            .where(User.id == current_user.id)
            .with_for_update()
        )

        previous_accepted = (
            await db.execute(
                select(CodeSubmission.id)
                .where(
                    CodeSubmission.user_id == current_user.id,
                    CodeSubmission.problem_id == request.problem_id,
                    CodeSubmission.verdict == "Accepted",
                )
                .limit(1)
            )
        ).scalar_one_or_none() is not None

        # ------------------------------------------------------
        # Create Submission
        # ------------------------------------------------------

        submission = CodeSubmission(

            user_id=current_user.id,

            problem_id=request.problem_id,

            language=request.language,

            source_code=request.source_code,

            verdict="Pending",

            execution_time=0,

            memory_used=0,

            passed_tests=0,

            total_tests=len(hidden_tests),

        )

        submission = await compiler_repository.create_submission(

            db,

            submission,

        )

        # ------------------------------------------------------
        # Update Submission
        # ------------------------------------------------------

        submission.verdict = judge_result.verdict

        submission.execution_time = ceil(
            judge_result.runtime_ms
        )

        submission.memory_used = int(
            judge_result.memory_mb
        )

        submission.passed_tests = (
            judge_result.passed_tests
        )

        submission.total_tests = (
            judge_result.total_tests
        )

        await compiler_repository.update_submission(

            db,

            submission,

        )

        skill_subject = problem.category or "Problem Solving"
        skill_stat = (
            await db.execute(
                select(UserSkillStat)
                .where(
                    UserSkillStat.user_id == current_user.id,
                    UserSkillStat.subject == skill_subject,
                )
                .with_for_update()
            )
        ).scalar_one_or_none()
        if skill_stat is None:
            skill_stat = UserSkillStat(
                user_id=current_user.id,
                subject=skill_subject,
                correct_attempts=0,
                total_attempts=0,
            )
            db.add(skill_stat)
        skill_stat.total_attempts += 1
        if submission.verdict == "Accepted":
            skill_stat.correct_attempts += 1

        # ------------------------------------------------------
        # Persist the evaluated submission and all qualifying rewards together
        # ------------------------------------------------------

        xp_earned = 0

        xp_status = "not_eligible"
        if judge_result.verdict == "Accepted" and not previous_accepted:
            difficulty_xp = {
                "easy": 100,
                "medium": 250,
                "hard": 500,
            }
            xp_earned = difficulty_xp.get(
                str(problem.difficulty).lower(),
                problem.xp_reward or 100,
            )

            if judge_result.runtime_ms <= 200:
                xp_earned += 50

            await xp_service.add_xp(
                db,
                current_user,
                xp_earned,
                commit=False,
                source="problem_submission",
                reference_id=str(submission.id),
                description=f"Problem {problem.id} submission {submission.id}",
            )
            xp_status = "granted"

        if judge_result.verdict == "Accepted":
            from app.modules.streak.service import streak_service
            await streak_service.record_activity(
                db,
                current_user.id,
                activity_type="problem_submission",
                reference_id=str(submission.id),
                xp_earned=xp_earned,
                commit=False,
            )

            from app.modules.practice.service import mark_daily_complete
            await mark_daily_complete(db, current_user.id, problem.id, submission.id)

        # Capture scalar values before commit. Some sessions expire ORM attributes.
        response = SubmitCodeResponse(
            submission_id=submission.id, verdict=submission.verdict,
            passed_tests=submission.passed_tests, total_tests=submission.total_tests,
            execution_time=submission.execution_time, memory_used=submission.memory_used,
            failed_test_index=getattr(judge_result, "failed_test_index", None),
            memory_measured=getattr(judge_result, "memory_measured", False),
            xp_earned=xp_earned, evaluation_status="evaluated", xp_status=xp_status,
        )
        await db.commit()

        try:
            await self.notify_battle(

                getattr(request, "battle_id", None),

                response.verdict,

            )
        except Exception:
            logger.exception("Battle notification failed for submission=%s", response.submission_id)

        # ------------------------------------------------------
        # Response
        # ------------------------------------------------------

        return response

    async def finalize_submission_xp(
        self,
        db: AsyncSession,
        current_user: User,
        submission_id: int,
    ) -> dict:
        """Retry XP finalization for an already-evaluated owned submission."""
        submission = await compiler_repository.get_submission(db, submission_id)
        if submission is None or str(submission.user_id) != str(current_user.id):
            raise ValueError("Submission not found.")
        if submission.verdict != "Accepted":
            return {"submission_id": submission.id, "xp_earned": 0, "xp_status": "not_eligible"}

        ledger_stmt = select(XPLedger).where(
            XPLedger.user_id == str(current_user.id),
            XPLedger.source == "problem_submission",
            XPLedger.reference_id == str(submission.id),
        )
        ledger_entry = (await db.execute(ledger_stmt)).scalar_one_or_none()
        if ledger_entry is not None:
            return {"submission_id": submission.id, "xp_earned": ledger_entry.amount, "xp_status": "granted"}

        earlier_accepted_stmt = select(CodeSubmission.id).where(
            CodeSubmission.user_id == current_user.id,
            CodeSubmission.problem_id == submission.problem_id,
            CodeSubmission.verdict == "Accepted",
            CodeSubmission.id < submission.id,
        ).limit(1)
        earlier_accepted = (await db.execute(earlier_accepted_stmt)).scalar_one_or_none()
        if earlier_accepted is not None:
            return {"submission_id": submission.id, "xp_earned": 0, "xp_status": "not_eligible"}

        problem = await self._get_problem(db, submission.problem_id)
        difficulty_xp = {"easy": 100, "medium": 250, "hard": 500}
        amount = difficulty_xp.get(str(problem.difficulty).lower(), problem.xp_reward or 100)
        if submission.execution_time <= 200:
            amount += 50

        await xp_service.add_xp(
            db,
            current_user,
            amount,
            commit=False,
            source="problem_submission",
            reference_id=str(submission.id),
            description=f"Problem {problem.id} submission {submission.id}",
        )
        from app.modules.streak.service import streak_service
        await streak_service.record_activity(
            db,
            current_user.id,
            activity_type="problem_submission",
            reference_id=str(submission.id),
            xp_earned=amount,
            commit=False,
        )
        from app.modules.practice.service import mark_daily_complete
        await mark_daily_complete(db, current_user.id, problem.id, submission.id)
        await db.commit()

        return {"submission_id": submission.id, "xp_earned": amount, "xp_status": "granted"}

        # ==========================================================
    # User Submission History
    # ==========================================================

    async def get_user_submissions(
        self,
        db: AsyncSession,
        current_user,
    ):

        return await compiler_repository.get_user_submissions(
            db,
            current_user.id,
        )

    # ==========================================================
    # Problem Submission History
    # ==========================================================

    async def get_problem_submissions(
        self,
        db: AsyncSession,
        problem_id: int,
    ):

        return await compiler_repository.get_problem_submissions(
            db,
            problem_id,
        )

    # ==========================================================
    # XP Integration Hook
    # ==========================================================

    async def award_xp(
        self,
        db: AsyncSession,
        current_user,
        amount: int,
    ):

        """
        Placeholder.

        Replace this after the XP module is migrated
        to AsyncSession.

        Example:

        await xp_service.add_xp(...)
        """

        logger.info(

            "XP Hook | user=%s amount=%s",

            current_user.id,

            amount,

        )

        return amount

    # ==========================================================
    # Achievement Hook
    # ==========================================================

    async def unlock_achievements(
        self,
        db: AsyncSession,
        current_user,
    ):

        """
        Placeholder.

        Future:

        await achievement_service.check(...)
        """

        logger.info(

            "Achievement Hook | user=%s",

            current_user.id,

        )

        return []

    # ==========================================================
    # Battle Hook
    # ==========================================================

    async def notify_battle(
        self,
        battle_id: str | None,
        verdict: str,
    ):
        if battle_id is None:
            return

        await battle_ws.broadcast(
            battle_id,
            BattleEvent.SUBMISSION.value,
            {
                "verdict": verdict,
            },
        )

    # ==========================================================
    # Leaderboard Hook
    # ==========================================================

    async def update_leaderboard(
        self,
        current_user,
        xp: int,
    ):

        """
        Future integration.
        """

        logger.info(

            "Leaderboard Hook | user=%s xp=%s",

            current_user.id,

            xp,

        )

        return

    # ==========================================================
    # Compiler Health
    # ==========================================================

    async def health(self):
        provider_health = await asyncio.to_thread(execution_manager.health)
        return {
            "module": "compiler",
            **provider_health,
        }


compiler_service = CompilerService()
