from __future__ import annotations

import asyncio
import json
import threading
from types import SimpleNamespace
from unittest.mock import Mock

import httpx
import pytest
from fastapi.testclient import TestClient

from app.modules.compiler.docker.docker_runner import docker_runner
from app.modules.compiler.executor.execution_manager import (
    DockerExecutionProvider,
    ExecutionManager,
    RemoteWorkerProvider,
    RunnerUnavailable,
)
from app.modules.compiler.docker import docker_runner as docker_runner_module
from app.modules.compiler.executor.result import ExecutionResult
from app.modules.compiler.executor.worker_protocol import (
    MAX_EXECUTION_OUTPUT_LENGTH,
    WorkerExecutionResponse,
    health_from_languages,
    unavailable_health,
)
from app.modules.compiler import worker_app
from app.modules.compiler.router import health as compiler_health_route


WORKER_TOKEN = "test-worker-token-" + ("x" * 40)
WORKER_URL = "https://worker.example.test"


def _execution_response(**overrides):
    payload = WorkerExecutionResponse(
        success=True,
        stdout="trusted fixture",
        stderr="",
        exit_code=0,
        runtime_ms=12.5,
        memory_mb=0,
        timed_out=False,
        killed=False,
        stage="run",
        output_limited=False,
        memory_limited=False,
        memory_measured=False,
    ).model_dump()
    payload.update(overrides)
    return payload


def _remote_provider(handler):
    return RemoteWorkerProvider(
        WORKER_URL,
        WORKER_TOKEN,
        environment="production",
        transport=httpx.MockTransport(handler),
    )


def test_remote_provider_returns_validated_worker_result_and_sends_one_request():
    calls = []

    def handle(request):
        calls.append(request)
        return httpx.Response(200, json=_execution_response())

    provider = _remote_provider(handle)
    result = provider.execute("python", "trusted fixture", "one\ntwo")

    assert result == ExecutionResult(
        success=True,
        stdout="trusted fixture",
        exit_code=0,
        runtime_ms=12.5,
        stage="run",
    )
    assert len(calls) == 1
    assert calls[0].headers["authorization"] == f"Bearer {WORKER_TOKEN}"
    assert calls[0].read() == (
        b'{"language":"python","source_code":"trusted fixture","stdin":"one\\ntwo"}'
    )


def test_remote_provider_rejects_malformed_response():
    provider = _remote_provider(lambda _: httpx.Response(200, json={"success": True}))

    with pytest.raises(RunnerUnavailable):
        provider.execute("python", "trusted fixture", "")


def test_remote_provider_rejects_inconsistent_success_verdict():
    provider = _remote_provider(
        lambda _: httpx.Response(
            200,
            json=_execution_response(success=True, exit_code=1),
        )
    )

    with pytest.raises(RunnerUnavailable):
        provider.execute("python", "trusted fixture", "")


def test_remote_provider_accepts_maximum_json_escaped_output():
    output = "\x00" * MAX_EXECUTION_OUTPUT_LENGTH
    provider = _remote_provider(
        lambda _: httpx.Response(
            200,
            json=_execution_response(stdout=output),
        )
    )

    assert provider.execute("python", "trusted fixture", "").stdout == output


def test_remote_provider_rejects_output_over_the_combined_limit():
    output = "x" * (MAX_EXECUTION_OUTPUT_LENGTH // 2 + 1)
    provider = _remote_provider(
        lambda _: httpx.Response(
            200,
            json=_execution_response(stdout=output, stderr=output),
        )
    )

    with pytest.raises(RunnerUnavailable):
        provider.execute("python", "trusted fixture", "")


def test_remote_provider_does_not_retry_failed_execution_requests():
    calls = []

    def handle(request):
        calls.append(request)
        return httpx.Response(503, json={"detail": "unavailable"})

    provider = _remote_provider(handle)
    with pytest.raises(RunnerUnavailable):
        provider.execute("java", "trusted fixture", "")

    assert len(calls) == 1


def test_remote_provider_reports_per_language_readiness():
    language_health = {
        "python": {"available": True, "reason": None},
        "javascript": {"available": False, "reason": "image_missing"},
        "cpp": {"available": True, "reason": None},
        "java": {"available": False, "reason": "image_missing"},
    }
    worker_health = health_from_languages("docker", language_health)
    provider = _remote_provider(
        lambda _: httpx.Response(200, json=worker_health)
    )

    health = provider.health()

    assert health["status"] == "degraded"
    assert health["provider"] == "remote_worker"
    assert health["worker_provider"] == "docker"
    assert health["available_languages"] == ["python", "cpp"]
    assert health["languages"]["java"]["available"] is False


def test_remote_provider_rejects_inconsistent_language_health():
    payload = unavailable_health("docker", "docker_unavailable")
    payload["status"] = "ready"
    payload["available_languages"] = ["python"]
    provider = _remote_provider(lambda _: httpx.Response(200, json=payload))

    health = provider.health()
    assert health["status"] == "unavailable"
    assert health["available_languages"] == []


def test_remote_provider_refuses_plain_http_in_production():
    calls = []
    provider = RemoteWorkerProvider(
        "http://worker.internal",
        WORKER_TOKEN,
        environment="production",
        transport=httpx.MockTransport(
            lambda request: calls.append(request)
            or httpx.Response(200, json=health_from_languages("docker", {}))
        ),
    )

    assert provider.health()["status"] == "unavailable"
    assert calls == []


def test_remote_provider_refuses_plain_http_outside_local_environments():
    calls = []
    provider = RemoteWorkerProvider(
        "http://127.0.0.1",
        WORKER_TOKEN,
        environment="preview",
        transport=httpx.MockTransport(
            lambda request: calls.append(request)
            or httpx.Response(200, json=health_from_languages("docker", {}))
        ),
    )

    assert provider.health()["status"] == "unavailable"
    assert calls == []


def test_docker_probe_reports_missing_daemon_without_execution(monkeypatch):
    docker_command = Mock(side_effect=FileNotFoundError("docker missing"))
    monkeypatch.setattr(docker_runner_module.subprocess, "run", docker_command)

    availability = docker_runner.probe_images(
        {"python": "python:3.12-slim", "java": "eclipse-temurin:21"}
    )

    assert availability == {
        "python": {"available": False, "reason": "docker_unavailable"},
        "java": {"available": False, "reason": "docker_unavailable"},
    }
    docker_command.assert_called_once()


def test_local_docker_provider_reports_partial_language_readiness(monkeypatch):
    monkeypatch.setattr(
        docker_runner,
        "probe_images",
        Mock(
            return_value={
                "python": {"available": True, "reason": None},
                "javascript": {"available": False, "reason": "image_missing"},
                "cpp": {"available": False, "reason": "image_missing"},
                "java": {"available": False, "reason": "image_missing"},
            }
        ),
    )

    health = DockerExecutionProvider().health()

    assert health["status"] == "degraded"
    assert health["available_languages"] == ["python"]
    assert health["languages"]["javascript"]["available"] is False


def test_unconfigured_remote_provider_fails_closed_without_docker_fallback(monkeypatch):
    monkeypatch.setattr(
        "app.modules.compiler.executor.execution_manager.settings",
        SimpleNamespace(
            ENVIRONMENT="production",
            EXECUTION_PROVIDER="remote_worker",
            EXECUTION_WORKER_URL="",
            EXECUTION_WORKER_TOKEN="",
        ),
    )
    docker_run = Mock()
    monkeypatch.setattr(docker_runner, "run", docker_run)

    manager = ExecutionManager()
    with pytest.raises(RunnerUnavailable):
        manager.execute("python", "trusted fixture", "")

    assert manager.health()["status"] == "unavailable"
    docker_run.assert_not_called()


def test_production_cannot_select_local_docker_provider(monkeypatch):
    monkeypatch.setattr(
        "app.modules.compiler.executor.execution_manager.settings",
        SimpleNamespace(
            ENVIRONMENT="production",
            EXECUTION_PROVIDER="local_docker",
            EXECUTION_WORKER_URL="",
            EXECUTION_WORKER_TOKEN="",
        ),
    )
    docker_run = Mock()
    monkeypatch.setattr(docker_runner, "run", docker_run)

    manager = ExecutionManager()
    with pytest.raises(RunnerUnavailable):
        manager.execute("python", "trusted fixture", "")

    assert manager.health()["status"] == "unavailable"
    docker_run.assert_not_called()


def test_unknown_environment_defaults_to_remote_worker_without_fallback(monkeypatch):
    monkeypatch.setattr(
        "app.modules.compiler.executor.execution_manager.settings",
        SimpleNamespace(
            ENVIRONMENT="preview",
            EXECUTION_PROVIDER="",
            EXECUTION_WORKER_URL="",
            EXECUTION_WORKER_TOKEN="",
        ),
    )
    docker_run = Mock()
    monkeypatch.setattr(docker_runner, "run", docker_run)

    manager = ExecutionManager()
    with pytest.raises(RunnerUnavailable):
        manager.execute("python", "trusted fixture", "")

    assert manager.health()["provider"] == "remote_worker"
    docker_run.assert_not_called()


def test_execution_manager_rejects_overlapping_work_when_capacity_is_full():
    entered = threading.Event()
    release = threading.Event()

    class BlockingProvider:
        name = "fixture"

        def execute(self, language, source_code, stdin):
            entered.set()
            release.wait(timeout=2)
            return ExecutionResult(success=True)

        def health(self):
            return unavailable_health(self.name, "fixture")

    manager = ExecutionManager(max_active=1, provider=BlockingProvider())
    thread = threading.Thread(
        target=manager.execute,
        args=("python", "trusted fixture", ""),
    )
    thread.start()
    assert entered.wait(timeout=2)
    try:
        with pytest.raises(RunnerUnavailable):
            manager.execute("python", "second trusted fixture", "")
    finally:
        release.set()
        thread.join(timeout=2)
    assert not thread.is_alive()


def test_worker_requires_token_before_calling_provider(monkeypatch):
    monkeypatch.delenv("EXECUTION_WORKER_TOKEN", raising=False)
    execute = Mock(return_value=ExecutionResult(success=True))
    monkeypatch.setattr(worker_app.worker_execution_manager, "execute", execute)
    client = TestClient(worker_app.app)

    response = client.post(
        "/internal/v1/execute",
        json={"language": "python", "source_code": "trusted fixture", "stdin": ""},
    )

    assert response.status_code == 503
    execute.assert_not_called()


def test_worker_authenticates_and_returns_execution_metadata(monkeypatch):
    monkeypatch.setenv("EXECUTION_WORKER_TOKEN", WORKER_TOKEN)
    execute = Mock(
        return_value=ExecutionResult(
            success=False,
            stderr="Compilation failed",
            exit_code=1,
            stage="compile",
        )
    )
    monkeypatch.setattr(worker_app.worker_execution_manager, "execute", execute)
    client = TestClient(worker_app.app)

    response = client.post(
        "/internal/v1/execute",
        headers={"Authorization": f"Bearer {WORKER_TOKEN}"},
        json={"language": "cpp", "source_code": "trusted fixture", "stdin": ""},
    )

    assert response.status_code == 200
    assert response.json()["stage"] == "compile"
    assert response.json()["success"] is False
    execute.assert_called_once_with("cpp", "trusted fixture", "")


def test_worker_rejects_oversized_source_without_execution(monkeypatch):
    monkeypatch.setenv("EXECUTION_WORKER_TOKEN", WORKER_TOKEN)
    execute = Mock(return_value=ExecutionResult(success=True))
    monkeypatch.setattr(worker_app.worker_execution_manager, "execute", execute)
    client = TestClient(worker_app.app)

    response = client.post(
        "/internal/v1/execute",
        headers={"Authorization": f"Bearer {WORKER_TOKEN}"},
        json={"language": "python", "source_code": "x" * 262_145, "stdin": ""},
    )

    assert response.status_code == 422
    execute.assert_not_called()


def test_worker_readiness_reports_runner_unavailable(monkeypatch):
    monkeypatch.setenv("EXECUTION_WORKER_TOKEN", WORKER_TOKEN)
    unavailable = unavailable_health("local_docker", "docker_unavailable")
    monkeypatch.setattr(
        worker_app.worker_execution_manager,
        "health",
        Mock(return_value=unavailable),
    )
    client = TestClient(worker_app.app)

    response = client.get(
        "/internal/v1/health",
        headers={"Authorization": f"Bearer {WORKER_TOKEN}"},
    )

    assert response.status_code == 503
    assert response.json()["status"] == "unavailable"
    assert response.json()["available_languages"] == []


@pytest.mark.parametrize(
    ("available_languages", "expected_status"),
    [([], 503), (["python"], 200)],
)
def test_compiler_health_reflects_execution_readiness(
    monkeypatch, available_languages, expected_status
):
    health = {
        "status": "degraded" if available_languages else "unavailable",
        "provider": "remote_worker",
        "available_languages": available_languages,
        "languages": {},
    }
    monkeypatch.setattr(
        "app.modules.compiler.service.execution_manager",
        SimpleNamespace(health=Mock(return_value=health)),
    )

    response = asyncio.run(compiler_health_route())

    assert response.status_code == expected_status
    assert json.loads(response.body)["available_languages"] == available_languages
