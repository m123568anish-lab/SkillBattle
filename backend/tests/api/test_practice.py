from uuid import uuid4

import pytest

from app.database.session import AsyncSessionLocal
from app.models.challenge import Challenge
from app.models.compiler import CodeSubmission
from app.models.problem import Problem
from app.models.problem_starter_code import ProblemStarterCode
from app.models.problem_tag import ProblemTag
from app.models.problem_testcase import ProblemTestCase


async def _headers(client) -> dict[str, str]:
    key = uuid4().hex[:8]
    registration = await client.post("/auth/register", json={
        "username": f"practice_{key}", "email": f"practice_{key}@example.com",
        "full_name": "Practice User", "password": "StrongPass#123",
    })
    assert registration.status_code == 201
    login = await client.post("/auth/login", json={"email": f"practice_{key}@example.com", "password": "StrongPass#123"})
    return {"Authorization": f"Bearer {login.json()['tokens']['access_token']}"}


@pytest.mark.asyncio
async def test_practice_catalogue_and_daily_session_are_persisted(client):
    headers = await _headers(client)
    key = uuid4().hex[:8]
    async with AsyncSessionLocal() as db:
        problem = Problem(
            title=f"Daily Array Rotation {key}", slug=f"daily-arrays-{key}", difficulty="Easy", category="Arrays",
            description="Given an array and a rotation count, return the rotated array.", input_format="integer list",
            output_format="integer list", constraints="1 <= n <= 1000",
            xp_reward=100, is_active=True,
        )
        db.add(problem)
        db.add(Challenge(title=f"Arrays challenge {key}", difficulty="Easy", category="Arrays", xp_reward=50))
        await db.commit()

    catalogue = await client.get("/api/v1/practice/problems", headers=headers)
    assert catalogue.status_code == 200
    assert any(item["slug"] == f"daily-arrays-{key}" for item in catalogue.json()["items"])

    started = await client.post("/api/v1/practice/daily/start", headers=headers)
    assert started.status_code == 200
    session_id = started.json()["session"]["id"]
    assert started.json()["session"]["status"] == "IN_PROGRESS"

    repeated = await client.post("/api/v1/practice/daily/start", headers=headers)
    assert repeated.status_code == 200
    assert repeated.json()["session"]["id"] == session_id


@pytest.mark.asyncio
async def test_inactive_problem_is_not_exposed_in_public_catalogue(client):
    key = uuid4().hex[:8]
    async with AsyncSessionLocal() as db:
        inactive = Problem(
            title=f"Inactive generated problem {key}",
            slug=f"inactive-generated-{key}",
            difficulty="Easy",
            category="Arrays",
            description="Inactive content should not be exposed.",
            input_format="",
            output_format="",
            constraints="",
            is_active=False,
        )
        db.add(inactive)
        await db.commit()
        inactive_id = inactive.id

    headers = await _headers(client)
    catalogue = await client.get("/api/v1/practice/problems", headers=headers)
    assert catalogue.status_code == 200
    assert all(problem["slug"] != f"inactive-generated-{key}" for problem in catalogue.json()["items"])

    from app.modules.problem.repository import problem_repository

    async with AsyncSessionLocal() as db:
        assert await problem_repository.get_problem(db, inactive_id) is None
        assert all(problem.slug != f"inactive-generated-{key}" for problem in await problem_repository.list_problems(db))


@pytest.mark.asyncio
async def test_practice_catalogue_paginates_and_filters_user_progress(client):
    headers = await _headers(client)
    user_response = await client.get("/auth/me", headers=headers)
    assert user_response.status_code == 200
    user_id = user_response.json()["id"]
    key = uuid4().hex[:8]
    async with AsyncSessionLocal() as db:
        problems = [
            Problem(
                title=f"Array challenge {key} {index:02}",
                slug=f"array-challenge-{key}-{index:02}",
                difficulty="Easy",
                category="Arrays",
                description="Given a sequence of values, return the value at the requested position.",
                input_format="integer",
                output_format="integer",
                constraints="n > 0",
                is_active=True,
            )
            for index in range(23)
        ]
        db.add_all(problems)
        await db.flush()
        db.add_all([
            CodeSubmission(
                user_id=user_id,
                problem_id=problems[0].id,
                language="python",
                source_code="print(1)",
                verdict="Accepted",
            ),
            CodeSubmission(
                user_id=user_id,
                problem_id=problems[1].id,
                language="python",
                source_code="print(1)",
                verdict="Wrong Answer",
            ),
        ])
        await db.commit()

    params = {"q": f"Array challenge {key}", "page_size": 10}
    first_page = await client.get("/api/v1/practice/problems", headers=headers, params=params)
    second_page = await client.get("/api/v1/practice/problems", headers=headers, params={**params, "page": 2})
    final_page = await client.get("/api/v1/practice/problems", headers=headers, params={**params, "page": 3})

    assert first_page.status_code == second_page.status_code == final_page.status_code == 200
    first, second, final = first_page.json(), second_page.json(), final_page.json()
    assert [first["total"], second["total"], final["total"]] == [23, 23, 23]
    assert [len(first["items"]), len(second["items"]), len(final["items"])] == [10, 10, 3]
    all_ids = [item["id"] for page in (first, second, final) for item in page["items"]]
    assert len(all_ids) == len(set(all_ids)) == 23

    solved = await client.get(
        "/api/v1/practice/problems",
        headers=headers,
        params={**params, "status": "solved"},
    )
    attempted = await client.get(
        "/api/v1/practice/problems",
        headers=headers,
        params={**params, "status": "attempted"},
    )
    unsolved = await client.get(
        "/api/v1/practice/problems",
        headers=headers,
        params={**params, "status": "unsolved"},
    )
    assert solved.json()["total"] == 1
    assert solved.json()["items"][0]["status"] == "solved"
    assert attempted.json()["total"] == 1
    assert attempted.json()["items"][0]["status"] == "attempted"
    assert unsolved.json()["total"] == 22
    progress = await client.get("/api/v1/practice/summary", headers=headers)
    assert progress.status_code == 200
    assert progress.json()["solved"] == 1
    assert progress.json()["attempted"] == 2


@pytest.mark.asyncio
async def test_catalogue_search_filters_verified_topics_and_flags_placeholder_content(client):
    headers = await _headers(client)
    user_response = await client.get("/auth/me", headers=headers)
    assert user_response.status_code == 200
    user_id = user_response.json()["id"]
    key = uuid4().hex[:8]
    async with AsyncSessionLocal() as db:
        placeholder = Problem(
            title=f"Catalog page {key} 01",
            slug=f"catalog-page-quality-{key}",
            difficulty="Easy",
            category="Arrays",
            description="Return the requested value.",
            input_format="integer",
            output_format="integer",
            constraints="n > 0",
            is_active=True,
        )
        two_sum = Problem(
            title=f"Two Sum {key}",
            slug=f"two-sum-quality-{key}",
            difficulty="Easy",
            category="Arrays",
            description="Given an integer array and a target, return the indices of two values that sum to the target.",
            input_format="integer array and target",
            output_format="two indices",
            constraints="2 <= nums.length <= 1000",
            is_active=True,
        )
        graph = Problem(
            title=f"Shortest Path {key}",
            slug=f"shortest-path-quality-{key}",
            difficulty="Hard",
            category="Graphs",
            description="Given a weighted graph, find the minimum-cost path between the requested vertices.",
            input_format="graph and two vertices",
            output_format="minimum path cost",
            constraints="1 <= vertices <= 1000",
            is_active=True,
        )
        descriptive_problem_title = Problem(
            title=f"Problem Statement {key}",
            slug=f"problem-statement-quality-{key}",
            difficulty="Easy",
            category="Other",
            description="Given a sequence, return the value at the requested position.",
            input_format="sequence and index",
            output_format="value",
            constraints="n > 0",
            is_active=True,
        )
        db.add_all([placeholder, two_sum, graph, descriptive_problem_title])
        await db.flush()
        db.add_all([
            ProblemTag(problem_id=two_sum.id, tag="Hashing"),
            ProblemTag(problem_id=two_sum.id, tag="Arrays"),
            ProblemTag(problem_id=graph.id, tag="Graphs"),
        ])
        db.add(CodeSubmission(
            user_id=user_id,
            problem_id=placeholder.id,
            language="python",
            source_code="print(1)",
            verdict="Accepted",
        ))
        await db.commit()
        placeholder_id = placeholder.id

    tag_search = await client.get(
        "/api/v1/practice/problems",
        headers=headers,
        params={"q": "Hashing"},
    )
    topic_filter = await client.get(
        "/api/v1/practice/problems",
        headers=headers,
        params={"topic": "Graphs"},
    )
    category_and_difficulty = await client.get(
        "/api/v1/practice/problems",
        headers=headers,
        params={"category": "Arrays", "difficulty": "easy", "q": key},
    )
    difficulty_sort = await client.get(
        "/api/v1/practice/problems",
        headers=headers,
        params={"q": key, "sort_by": "difficulty"},
    )
    ready_only = await client.get(
        "/api/v1/practice/problems",
        headers=headers,
        params={"q": key, "ready_only": "true"},
    )
    detail = await client.get(
        f"/api/v1/practice/problems/{placeholder_id}",
        headers=headers,
    )
    rejected_submission = await client.post(
        "/api/v1/compiler/submit",
        headers=headers,
        json={
            "problem_id": placeholder_id,
            "language": "python",
            "source_code": "print(1)",
        },
    )

    assert tag_search.status_code == 200
    assert [item["title"] for item in tag_search.json()["items"]] == [f"Two Sum {key}"]
    assert topic_filter.status_code == 200
    assert [item["title"] for item in topic_filter.json()["items"]] == [f"Shortest Path {key}"]
    assert category_and_difficulty.status_code == 200
    assert [item["title"] for item in category_and_difficulty.json()["items"]] == [f"Two Sum {key}"]
    assert difficulty_sort.status_code == 200
    assert [item["difficulty"] for item in difficulty_sort.json()["items"]] == ["Easy", "Easy", "Hard"]
    assert ready_only.status_code == 200
    assert {item["title"] for item in ready_only.json()["items"]} == {
        f"Two Sum {key}",
        f"Shortest Path {key}",
        f"Problem Statement {key}",
    }
    assert detail.status_code == 200
    assert detail.json()["title"] is None
    assert detail.json()["metadata_status"] == "needs_repair"
    assert detail.json()["can_solve"] is False
    assert "placeholder content" in " ".join(detail.json()["metadata_warnings"])
    assert rejected_submission.status_code == 422
    assert "metadata needs repair" in rejected_submission.json()["detail"].lower()
    progress = await client.get("/api/v1/practice/summary", headers=headers)
    assert progress.status_code == 200
    assert progress.json()["solved"] == 0
    assert progress.json()["attempted"] == 0


@pytest.mark.asyncio
async def test_coding_problem_details_preserve_public_data_and_exclude_hidden_cases(client):
    headers = await _headers(client)
    key = uuid4().hex[:8]
    private_input = f"private-input-{key}"
    private_output = f"private-output-{key}"
    private_explanation = f"private-explanation-{key}"
    sum_case = ("3 5\n", "8\n", False, "Three plus five is eight.")
    fixtures = {
        "mixed": {
            "title": f"Add two integers {key}",
            "description": "Read two integers and print their sum.",
            "cases": [sum_case, (private_input, private_output, True, private_explanation)],
        },
        "missing_title": {
            "title": f"Problem {int(key[:4], 16)}",
            "description": "Read two integers and print their sum.",
            "cases": [sum_case],
        },
        "missing_statement": {
            "title": f"Retained title {key}",
            "description": "",
            "cases": [sum_case],
        },
        "public_only": {
            "title": f"Echo input {key}",
            "description": "Print the input unchanged; an empty input produces empty output.",
            "cases": [
                ("", "", False, "The empty string remains empty."),
                ("Hello\n", "Hello\n", False, "The input is returned unchanged."),
            ],
        },
        "hidden_only": {
            "title": f"Hidden cases only {key}",
            "description": "Read two integers and print their sum.",
            "cases": [(private_input, private_output, True, private_explanation)],
        },
        "no_cases": {
            "title": f"No cases {key}",
            "description": "Read two integers and print their sum.",
            "cases": [],
        },
    }

    problem_ids = {}
    async with AsyncSessionLocal() as db:
        for name, fixture in fixtures.items():
            problem = Problem(
                title=fixture["title"],
                slug=f"step03-{name}-{key}",
                difficulty="Easy",
                category="Math",
                description=fixture["description"],
                input_format="Two integers separated by a space.",
                output_format="Their sum.",
                constraints="-10 <= a, b <= 10",
                explanation="Add the two input integers.",
                is_active=True,
            )
            db.add(problem)
            await db.flush()
            problem_ids[name] = problem.id
            db.add(ProblemTag(problem_id=problem.id, tag="Synthetic"))
            for input_data, expected_output, is_hidden, explanation in fixture["cases"]:
                db.add(ProblemTestCase(
                    problem_id=problem.id,
                    input_data=input_data,
                    expected_output=expected_output,
                    is_hidden=is_hidden,
                    explanation=explanation,
                ))
            if name == "mixed":
                db.add(ProblemStarterCode(
                    problem_id=problem.id,
                    language="python",
                    code="a, b = map(int, input().split())\nprint(a + b)\n",
                ))
        await db.commit()

    details = {}
    for name, problem_id in problem_ids.items():
        response = await client.get(f"/api/v1/practice/problems/{problem_id}", headers=headers)
        assert response.status_code == 200
        details[name] = response.json()

    mixed = details["mixed"]
    assert mixed["title"] == fixtures["mixed"]["title"]
    assert mixed["description"] == fixtures["mixed"]["description"]
    assert mixed["input_format"] == "Two integers separated by a space."
    assert mixed["output_format"] == "Their sum."
    assert mixed["constraints"] == "-10 <= a, b <= 10"
    assert mixed["explanation"] == "Add the two input integers."
    assert mixed["difficulty"] == "Easy"
    assert mixed["tags"] == ["Synthetic"]
    assert mixed["starter_codes"] == {
        "python": "a, b = map(int, input().split())\nprint(a + b)\n"
    }
    assert mixed["can_solve"] is True
    assert mixed["has_hidden_tests"] is True
    assert mixed["samples"] == [
        {"input": "3 5\n", "output": "8\n", "explanation": "Three plus five is eight."}
    ]

    missing_title = details["missing_title"]
    assert missing_title["title"] is None
    assert missing_title["description"] == fixtures["missing_title"]["description"]
    assert missing_title["can_solve"] is False
    assert missing_title["samples"] == [
        {"input": "3 5\n", "output": "8\n", "explanation": "Three plus five is eight."}
    ]
    assert any("title is missing" in warning for warning in missing_title["metadata_warnings"])

    missing_statement = details["missing_statement"]
    assert missing_statement["title"] == fixtures["missing_statement"]["title"]
    assert missing_statement["description"] == ""
    assert missing_statement["can_solve"] is False
    assert missing_statement["samples"] == [
        {"input": "3 5\n", "output": "8\n", "explanation": "Three plus five is eight."}
    ]
    assert any("statement is placeholder" in warning for warning in missing_statement["metadata_warnings"])

    public_only = details["public_only"]
    assert public_only["can_solve"] is True
    assert public_only["has_hidden_tests"] is False
    assert public_only["samples"] == [
        {"input": "", "output": "", "explanation": "The empty string remains empty."},
        {"input": "Hello\n", "output": "Hello\n", "explanation": "The input is returned unchanged."},
    ]

    hidden_only = details["hidden_only"]
    assert hidden_only["can_solve"] is True
    assert hidden_only["has_hidden_tests"] is True
    assert hidden_only["samples"] == []

    no_cases = details["no_cases"]
    assert no_cases["can_solve"] is True
    assert no_cases["has_hidden_tests"] is False
    assert no_cases["samples"] == []

    serialized_details = str(details)
    assert private_input not in serialized_details
    assert private_output not in serialized_details
    assert private_explanation not in serialized_details


@pytest.mark.asyncio
async def test_coding_submission_xp_is_idempotent_and_runtime_bonus_uses_rounded_up_ms(
    client, monkeypatch
):
    from datetime import datetime, timezone
    from sqlalchemy import select

    from app.models.daily_practice import DailyPracticeSession
    from app.models.streak import Streak, UserDailyActivity
    from app.models.user_skill_stat import UserSkillStat
    from app.models.xp import XP, XPLedger
    from app.modules.compiler.executor.execution_manager import execution_manager
    from app.modules.compiler.executor.result import ExecutionResult

    headers = await _headers(client)
    user_response = await client.get("/auth/me", headers=headers)
    user_id = user_response.json()["id"]
    key = uuid4().hex[:8]
    async with AsyncSessionLocal() as db:
        problem = Problem(
            title=f"Reward boundary {key}",
            slug=f"reward-boundary-{key}",
            difficulty="Easy",
            category="Math",
            description="Read two integers and print their sum.",
            input_format="Two integers.",
            output_format="Their sum.",
            constraints="a, b are small integers.",
            is_active=True,
        )
        db.add(problem)
        await db.flush()
        db.add(ProblemTestCase(
            problem_id=problem.id,
            input_data="3 5",
            expected_output="8",
            is_hidden=True,
        ))
        db.add(DailyPracticeSession(
            user_id=user_id,
            session_date=datetime.now(timezone.utc).date(),
            problem_id=problem.id,
            status="IN_PROGRESS",
        ))
        problem_id = problem.id
        await db.commit()

    monkeypatch.setattr(
        execution_manager,
        "execute",
        lambda **_kwargs: ExecutionResult(True, "8", runtime_ms=200.9),
    )
    first = await client.post(
        "/api/v1/compiler/submit",
        headers=headers,
        json={"problem_id": problem_id, "language": "python", "source_code": "trusted fixture"},
    )
    assert first.status_code == 200
    first_result = first.json()
    assert first_result["verdict"] == "Accepted"
    assert first_result["execution_time"] == 201
    assert first_result["xp_earned"] == 100
    assert first_result["xp_status"] == "granted"

    for _ in range(2):
        finalized = await client.post(
            f"/api/v1/compiler/submissions/{first_result['submission_id']}/finalize-xp",
            headers=headers,
        )
        assert finalized.status_code == 200
        assert finalized.json()["xp_earned"] == 100

    second = await client.post(
        "/api/v1/compiler/submit",
        headers=headers,
        json={"problem_id": problem_id, "language": "python", "source_code": "another fixture attempt"},
    )
    assert second.status_code == 200
    assert second.json()["verdict"] == "Accepted"
    assert second.json()["xp_earned"] == 0
    assert second.json()["xp_status"] == "not_eligible"

    async with AsyncSessionLocal() as db:
        ledger = (await db.execute(
            select(XPLedger).where(
                XPLedger.user_id == user_id,
                XPLedger.source == "problem_submission",
            )
        )).scalars().all()
        xp = (await db.execute(select(XP).where(XP.user_id == user_id))).scalar_one()
        attempts = (await db.execute(
            select(CodeSubmission).where(
                CodeSubmission.user_id == user_id,
                CodeSubmission.problem_id == problem_id,
            )
        )).scalars().all()
        skill = (await db.execute(
            select(UserSkillStat).where(
                UserSkillStat.user_id == user_id,
                UserSkillStat.subject == "Math",
            )
        )).scalar_one()
        activities = (await db.execute(
            select(UserDailyActivity).where(UserDailyActivity.user_id == user_id)
        )).scalars().all()
        streak = (await db.execute(
            select(Streak).where(Streak.user_id == user_id)
        )).scalar_one()
        daily = (await db.execute(
            select(DailyPracticeSession).where(
                DailyPracticeSession.user_id == user_id,
                DailyPracticeSession.problem_id == problem_id,
            )
        )).scalar_one()

    history = await client.get("/api/v1/compiler/submissions/me", headers=headers)
    assert len(ledger) == 1 and ledger[0].amount == 100
    assert xp.total_xp == 100
    assert len(attempts) == 2
    assert all(attempt.execution_time == 201 for attempt in attempts)
    assert skill.total_attempts == 2 and skill.correct_attempts == 2
    assert len(activities) == 1 and activities[0].xp_earned == 100
    assert streak.current_streak == 1 and streak.best_streak == 1
    assert daily.status == "COMPLETED"
    assert daily.submission_id == first_result["submission_id"]
    assert history.status_code == 200 and len(history.json()) == 2


@pytest.mark.asyncio
async def test_coding_submission_runner_outage_creates_no_attempt_or_reward(client, monkeypatch):
    from sqlalchemy import select
    from app.models.xp import XPLedger
    from app.modules.compiler.executor.execution_manager import RunnerUnavailable, execution_manager

    headers = await _headers(client)
    user_id = (await client.get("/auth/me", headers=headers)).json()["id"]
    key = uuid4().hex[:8]
    async with AsyncSessionLocal() as db:
        problem = Problem(
            title=f"Unavailable runner {key}",
            slug=f"unavailable-runner-{key}",
            difficulty="Easy",
            category="Math",
            description="Read two integers and print their sum.",
            input_format="Two integers.",
            output_format="Their sum.",
            constraints="a, b are small integers.",
            is_active=True,
        )
        db.add(problem)
        await db.flush()
        db.add(ProblemTestCase(
            problem_id=problem.id, input_data="3 5", expected_output="8", is_hidden=True
        ))
        problem_id = problem.id
        await db.commit()

    def unavailable(**_kwargs):
        raise RunnerUnavailable("runner details are private")

    monkeypatch.setattr(execution_manager, "execute", unavailable)
    response = await client.post(
        "/api/v1/compiler/submit",
        headers=headers,
        json={"problem_id": problem_id, "language": "python", "source_code": "trusted fixture"},
    )
    assert response.status_code == 503
    assert "runner details" not in response.text

    async with AsyncSessionLocal() as db:
        attempts = (await db.execute(
            select(CodeSubmission).where(
                CodeSubmission.user_id == user_id,
                CodeSubmission.problem_id == problem_id,
            )
        )).scalars().all()
        ledger = (await db.execute(
            select(XPLedger).where(XPLedger.user_id == user_id)
        )).scalars().all()
    assert attempts == []
    assert ledger == []


@pytest.mark.asyncio
async def test_coding_submission_rolls_back_attempt_and_rewards_on_progress_failure(
    client, monkeypatch
):
    from sqlalchemy import select

    from app.models.streak import UserDailyActivity
    from app.models.xp import XP, XPLedger
    from app.modules.compiler.executor.execution_manager import execution_manager
    from app.modules.compiler.executor.result import ExecutionResult
    from app.modules.practice import service as practice_service_module

    headers = await _headers(client)
    user_id = (await client.get("/auth/me", headers=headers)).json()["id"]
    key = uuid4().hex[:8]
    async with AsyncSessionLocal() as db:
        problem = Problem(
            title=f"Rollback fixture {key}",
            slug=f"rollback-fixture-{key}",
            difficulty="Easy",
            category="Math",
            description="Read two integers and print their sum.",
            input_format="Two integers.",
            output_format="Their sum.",
            constraints="a, b are small integers.",
            is_active=True,
        )
        db.add(problem)
        await db.flush()
        db.add(ProblemTestCase(
            problem_id=problem.id, input_data="3 5", expected_output="8", is_hidden=True
        ))
        problem_id = problem.id
        await db.commit()

    monkeypatch.setattr(
        execution_manager,
        "execute",
        lambda **_kwargs: ExecutionResult(True, "8", runtime_ms=40),
    )

    async def fail_daily_progress(*_args, **_kwargs):
        raise RuntimeError("synthetic progress failure")

    monkeypatch.setattr(practice_service_module, "mark_daily_complete", fail_daily_progress)
    response = await client.post(
        "/api/v1/compiler/submit",
        headers=headers,
        json={"problem_id": problem_id, "language": "python", "source_code": "trusted fixture"},
    )
    assert response.status_code == 500

    async with AsyncSessionLocal() as db:
        attempts = (await db.execute(
            select(CodeSubmission).where(
                CodeSubmission.user_id == user_id,
                CodeSubmission.problem_id == problem_id,
            )
        )).scalars().all()
        xp = (await db.execute(select(XP).where(XP.user_id == user_id))).scalar_one_or_none()
        ledger = (await db.execute(
            select(XPLedger).where(XPLedger.user_id == user_id)
        )).scalars().all()
        activities = (await db.execute(
            select(UserDailyActivity).where(UserDailyActivity.user_id == user_id)
        )).scalars().all()
    assert attempts == []
    assert xp is None or xp.total_xp == 0
    assert ledger == []
    assert activities == []
