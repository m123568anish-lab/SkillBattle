"""Regression tests for coding practice. Never launch a real runner or touch a DB."""
import asyncio
import io
import importlib
from types import SimpleNamespace as NS
from unittest.mock import AsyncMock, Mock

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.modules.compiler.executor.execution_manager import (
    DockerExecutionProvider, ExecutionManager, RunnerUnavailable, docker_runner, execution_manager,
)
from app.modules.compiler.docker.limits import ExecutionLimits
from app.modules.compiler.executor.result import ExecutionResult
from app.modules.compiler.judge import execution_failure, judge_engine, Verdict
from app.modules.compiler.schemas import RunCodeRequest, SubmitCodeRequest
from app.modules.compiler.service import compiler_service
from app.modules.compiler.router import run_code, submit_solution

docker_module = importlib.import_module("app.modules.compiler.docker.docker_runner")
service_module = importlib.import_module("app.modules.compiler.service")


@pytest.mark.parametrize("language", ["python", "javascript", "java", "cpp"])
def test_unavailable_runner_never_runs_on_host(monkeypatch, language):
    broken = Mock(side_effect=FileNotFoundError("fixture failure"))
    monkeypatch.setattr(docker_runner, "run", broken)
    with pytest.raises(RunnerUnavailable):
        ExecutionManager(provider=DockerExecutionProvider()).execute(language, "fixture")
    broken.assert_called_once()


def test_pool_full_rejects_extra_job(monkeypatch):
    manager = ExecutionManager(1)
    runner = Mock()
    monkeypatch.setattr(docker_runner, "run", runner)
    with manager._slots, pytest.raises(RunnerUnavailable):
        manager.execute("python", "fixture")
    runner.assert_not_called()


@pytest.mark.parametrize(("fields", "expected"), [
    ({"stage": "compile", "stderr": "missing symbol"}, Verdict.COMPILATION_ERROR),
    ({"stage": "run", "stderr": "error"}, Verdict.RUNTIME_ERROR),
    ({"timed_out": True}, Verdict.TIME_LIMIT_EXCEEDED),
    ({"memory_limited": True}, Verdict.MEMORY_LIMIT_EXCEEDED),
    ({"output_limited": True}, Verdict.OUTPUT_LIMIT_EXCEEDED),
])
def test_typed_failures(fields, expected):
    assert execution_failure(ExecutionResult(success=False, exit_code=1, **fields)) == expected


def test_bad_language_and_missing_tests_are_rejected():
    with pytest.raises(ValueError):
        ExecutionManager().execute("unknown", "fixture")
    with pytest.raises(ValueError):
        judge_engine.judge("python", "fixture", [])


def test_hidden_tests_only():
    public = NS(input_data="1", expected_output="2", is_hidden=False)
    private = NS(input_data="3", expected_output="4", is_hidden=True)
    extract = compiler_service._hidden_testcases
    assert extract(NS(test_cases=[])) == []
    assert extract(NS(test_cases=[public])) == []
    assert extract(NS(test_cases=[public, private])) == [{"input": "3", "output": "4"}]


def test_first_failure_and_partial_summary(monkeypatch):
    fake = Mock(side_effect=[ExecutionResult(True, "2"), ExecutionResult(True, "0")])
    monkeypatch.setattr(execution_manager, "execute", fake)
    result = judge_engine.judge("python", "fixture", [{"input":"1","output":"2"}] * 3)
    assert (result.verdict, result.passed_tests, result.total_tests) == ("Wrong Answer", 1, 3)
    assert result.failed_test_index == 1
    assert fake.call_count == 2


def test_custom_stdin_warning_and_unknown_memory(monkeypatch):
    fake = Mock(return_value=ExecutionResult(True, "5", "warning", runtime_ms=4.2))
    monkeypatch.setattr(execution_manager, "execute", fake)
    result = asyncio.run(compiler_service.run_code(
        RunCodeRequest(language="python", source_code="fixture", stdin="a\nb\n")))
    assert fake.call_args.kwargs["stdin"] == "a\nb\n"
    assert result.status == "Success" and result.stderr == "warning"
    assert not result.memory_measured and result.test_cases == []


def test_sample_batch_and_first_execution_failure(monkeypatch):
    fake = Mock(side_effect=[ExecutionResult(True, "3"), ExecutionResult(True, "-4"),
                             ExecutionResult(False, timed_out=True)])
    monkeypatch.setattr(execution_manager, "execute", fake)
    samples = [{"input": "1 2","output":"3"}, {"input":"-8 3","output":"-5"}] * 2
    request = RunCodeRequest(language="python", source_code="fixture", samples=samples)
    result = asyncio.run(compiler_service.run_code(request))
    assert [row.passed for row in result.test_cases] == [True, False, False]
    assert result.test_cases[1].actual_output == "-4"
    assert result.status == "Time Limit Exceeded"
    assert fake.call_count == 3
    assert "xp_earned" not in result.model_dump()
    with pytest.raises(ValidationError):
        RunCodeRequest(language="python", source_code="fixture", samples=samples * 2)


def test_preview_and_submit_use_the_same_output_comparator(monkeypatch):
    fake = Mock(return_value=ExecutionResult(True, "1\n2\n"))
    monkeypatch.setattr(execution_manager, "execute", fake)
    sample = {"input": "", "output": "1 2"}
    preview = asyncio.run(compiler_service.run_code(
        RunCodeRequest(language="python", source_code="fixture", samples=[sample])
    ))
    judged = judge_engine.judge("python", "fixture", [{"input": "", "output": "1 2"}])
    assert preview.test_cases[0].passed is True
    assert judged.verdict == "Accepted"


@pytest.mark.parametrize("submit", [True, False])
def test_unavailable_returns_503_before_persistence(monkeypatch, submit):
    db = AsyncMock()
    user = NS(id=7)
    item = NS(test_cases=[NS(is_hidden=True, input_data="0", expected_output="0")])
    create_submission = AsyncMock()
    update_submission = AsyncMock()
    add_xp = AsyncMock()
    monkeypatch.setattr(compiler_service, "_get_problem", AsyncMock(return_value=item))
    monkeypatch.setattr(service_module, "problem_can_be_solved", lambda _: True)
    monkeypatch.setattr(docker_runner, "run", Mock(side_effect=OSError("runner details")))
    monkeypatch.setattr(service_module.compiler_repository, "create_submission", create_submission)
    monkeypatch.setattr(service_module.compiler_repository, "update_submission", update_submission)
    monkeypatch.setattr(service_module.xp_service, "add_xp", add_xp)
    with pytest.raises(HTTPException) as err:
        if submit:
            asyncio.run(submit_solution(SubmitCodeRequest(problem_id=2, language="cpp",
                                                         source_code="fixture"), db, user))
        else:
            asyncio.run(run_code(RunCodeRequest(language="java", source_code="fixture"), user))
    assert err.value.status_code == 503
    assert err.value.detail == "The code runner is unavailable. Please try again later."
    db.execute.assert_not_called()
    db.add.assert_not_called()
    db.commit.assert_not_called()
    create_submission.assert_not_called()
    update_submission.assert_not_called()
    add_xp.assert_not_called()


def test_no_hidden_tests_no_judge_or_writes(monkeypatch):
    db = AsyncMock()
    item = NS(test_cases=[NS(is_hidden=False)])
    monkeypatch.setattr(compiler_service, "_get_problem", AsyncMock(return_value=item))
    monkeypatch.setattr(service_module, "problem_can_be_solved", lambda _: True)
    fake = Mock()
    monkeypatch.setattr(execution_manager, "execute", fake)
    with pytest.raises(HTTPException) as err:
        asyncio.run(submit_solution(SubmitCodeRequest(language="python", source_code="fixture"),
                                    db, NS(id=1)))
    assert err.value.status_code == 422
    fake.assert_not_called()
    db.commit.assert_not_called()


@pytest.mark.parametrize(("exit_state", "oom"), [("exited 0 false", False), ("exited 137 true", True)])
def test_docker_stages_use_same_limits_and_feed_input(monkeypatch, exit_state, oom):
    commands, feeds = [], []
    def command(argv, **kwargs):
        commands.append(argv)
        return NS(returncode=0, stdout="exited 0 false" if len(feeds) == 1 else exit_state)
    def capture(argv, data, seconds, limit):
        feeds.append((argv, data, seconds, limit))
        return ("", "", False, False, 4.0, 137 if len(feeds) == 2 and oom else 0)
    monkeypatch.setattr(docker_module.subprocess, "run", command)
    monkeypatch.setattr(docker_module, "_capture", capture)
    result = docker_runner.run("fixture", ["compile"], ["run"], "Main.cpp",
                               "fixture", "3 5\n", ExecutionLimits())
    assert result.memory_limited is oom
    assert result.memory_mb == 0 and not result.memory_measured
    assert [f[1] for f in feeds] == [b"", b"3 5\n"]
    created = [c for c in commands if c[1] == "create"]
    assert len(created) == 2
    for c in created:
        assert c[c.index("--network") + 1] == "none"
        assert "--read-only" in c and "--interactive" in c and "--pids-limit" in c
    assert created[1][created[1].index("--mount") + 1].endswith(",readonly")
    assert len([c for c in commands if c[1] == "rm"]) == 2


def test_output_cap_counts_both_streams(monkeypatch):
    process = Mock(stdin=io.BytesIO(), stdout=io.BytesIO(b"abc"), stderr=io.BytesIO(b"def"),
                   returncode=0)
    process.poll.return_value = 0
    monkeypatch.setattr(docker_module.subprocess, "Popen", Mock(return_value=process))
    stdout, stderr, timed_out, limited, *_ = docker_module._capture(["mock"], b"", 1, 4)
    assert limited and not timed_out and len(stdout + stderr) == 4


@pytest.mark.parametrize(("accepted", "previous", "runtime_ms", "awarded", "stored_runtime"), [
    (True, False, 40, 150, 40),
    (True, False, 200, 150, 200),
    (True, False, 200.9, 100, 201),
    (True, True, 200.9, 0, 201),
    (False, False, 200.9, 0, 201),
])
def test_persist_result_and_refresh_existing_integrations(
    monkeypatch, accepted, previous, runtime_ms, awarded, stored_runtime
):
    """Exercise the actual service with mock storage, reward and battle dependencies."""
    from app.modules.streak.service import streak_service
    practice = importlib.import_module("app.modules.practice.service")
    saved = []
    async def create(db, item):
        item.id = 141
        saved.append(item)
        return item

    class Statement:
        def where(self, *args):
            return self
        def with_for_update(self):
            return self
        def limit(self, _n):
            return self

    monkeypatch.setattr(service_module, "select", lambda *_args: Statement())
    user = NS(id=20)
    stat = NS(correct_attempts=0, total_attempts=0)
    db = NS(execute=AsyncMock(side_effect=[
        None, NS(scalar_one_or_none=lambda: 7 if previous else None),
        NS(scalar_one_or_none=lambda:stat),
    ]), commit=AsyncMock())
    item = NS(id=23, category="Math", difficulty="easy", xp_reward=100, test_cases=[
        NS(is_hidden=False, input_data="public", expected_output="9"),
        NS(is_hidden=True, input_data="private", expected_output="5"),
    ])
    monkeypatch.setattr(compiler_service, "_get_problem", AsyncMock(return_value=item))
    monkeypatch.setattr(service_module, "problem_can_be_solved", lambda _: True)
    monkeypatch.setattr(service_module.compiler_repository, "create_submission", create)
    monkeypatch.setattr(service_module.compiler_repository, "update_submission", AsyncMock())
    monkeypatch.setattr(service_module.xp_service, "add_xp", AsyncMock())
    monkeypatch.setattr(streak_service, "record_activity", AsyncMock())
    monkeypatch.setattr(practice, "mark_daily_complete", AsyncMock())
    monkeypatch.setattr(
        compiler_service,
        "notify_battle",
        AsyncMock(side_effect=RuntimeError("synthetic battle notification failure")),
    )
    execute = Mock(return_value=ExecutionResult(True, "5" if accepted else "2", runtime_ms=runtime_ms))
    monkeypatch.setattr(execution_manager, "execute", execute)
    response = asyncio.run(compiler_service.submit_solution(
        db, user, SubmitCodeRequest(problem_id=23, language="python", source_code="fixture")))
    execute.assert_called_once_with(language="python", source_code="fixture", stdin="private")
    assert len(saved) == 1 and saved[0].verdict == response.verdict
    assert saved[0].execution_time == stored_runtime
    assert response.xp_earned == awarded
    assert response.passed_tests == int(accepted)
    assert response.failed_test_index == (None if accepted else 0)
    assert "private" not in response.model_dump_json()
    assert stat.total_attempts == 1 and stat.correct_attempts == int(accepted)
    assert service_module.xp_service.add_xp.await_count == int(bool(awarded))
    assert practice.mark_daily_complete.await_count == int(accepted)
    assert streak_service.record_activity.await_count == int(accepted)
    db.commit.assert_awaited_once()
    compiler_service.notify_battle.assert_awaited_once_with(None, response.verdict)
