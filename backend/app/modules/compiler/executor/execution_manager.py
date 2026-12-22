"""Single entry point used by the coding practice run and judge paths."""

from __future__ import annotations

import ipaddress
import json
import logging
from threading import BoundedSemaphore
from typing import Protocol
from urllib.parse import urlsplit

import httpx
from pydantic import ValidationError

from app.core.config import settings
from app.modules.compiler.languages import LANGUAGES
from app.modules.compiler.docker.docker_runner import docker_runner
from app.modules.compiler.docker.limits import ExecutionLimits
from app.modules.compiler.executor.result import ExecutionResult
from app.modules.compiler.executor.worker_protocol import (
    MAX_WORKER_RESPONSE_BYTES,
    WorkerExecutionRequest,
    WorkerExecutionResponse,
    WorkerHealthResponse,
    health_from_languages,
    unavailable_health,
)

logger = logging.getLogger(__name__)
LOCAL_EXECUTION_ENVIRONMENTS = {"dev", "development", "local", "test"}


class RunnerUnavailable(RuntimeError):
    """No trustworthy result was obtained. Never count this as a failed solution."""


class ExecutionProvider(Protocol):
    name: str

    def execute(self, language: str, source_code: str, stdin: str) -> ExecutionResult: ...

    def health(self) -> dict: ...


class DockerExecutionProvider:
    name = "local_docker"

    def __init__(self, *, images: dict[str, str] | None = None):
        self._images = dict(images) if images is not None else None

    def _image(self, language: str) -> str:
        if self._images is not None:
            return self._images[language]
        return LANGUAGES[language]["image"]

    def execute(self, language: str, source_code: str, stdin: str) -> ExecutionResult:
        config = LANGUAGES[language]
        limits = ExecutionLimits(
            timeout_seconds=config["timeout"],
            memory_mb=config["memory"],
        )
        return docker_runner.run(
            image=self._image(language),
            compile_cmd=config["compile"],
            run_cmd=config["run"],
            filename="Main" + config["extension"],
            source_code=source_code,
            stdin=stdin,
            limits=limits,
        )

    def health(self) -> dict:
        images = {language: self._image(language) for language in LANGUAGES}
        languages = docker_runner.probe_images(images)
        return health_from_languages(self.name, languages)


class RemoteWorkerProvider:
    name = "remote_worker"
    request_timeout_seconds = 60
    health_timeout_seconds = 3

    def __init__(
        self,
        worker_url: str,
        worker_token: str,
        *,
        environment: str,
        transport: httpx.BaseTransport | None = None,
    ):
        self._worker_url = worker_url.strip().rstrip("/")
        self._worker_token = worker_token.strip()
        self._environment = environment.strip().lower()
        self._transport = transport

    def _is_configured(self) -> bool:
        if len(self._worker_token) < 32 or not self._worker_url:
            return False
        try:
            parsed = urlsplit(self._worker_url)
            _ = parsed.port
        except ValueError:
            return False
        if (
            not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.query
            or parsed.fragment
            or parsed.path not in ("", "/")
        ):
            return False
        if parsed.scheme == "https":
            return True
        if (
            parsed.scheme != "http"
            or self._environment not in LOCAL_EXECUTION_ENVIRONMENTS
        ):
            return False
        try:
            return parsed.hostname.casefold() == "localhost" or ipaddress.ip_address(
                parsed.hostname
            ).is_loopback
        except ValueError:
            return False

    def _client(self, timeout: float) -> httpx.Client:
        return httpx.Client(
            timeout=timeout,
            verify=True,
            trust_env=False,
            follow_redirects=False,
            transport=self._transport,
        )

    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self._worker_token}"}

    def execute(self, language: str, source_code: str, stdin: str) -> ExecutionResult:
        if not self._is_configured():
            raise RunnerUnavailable("The isolated code runner is not configured.")

        request = WorkerExecutionRequest(
            language=language,
            source_code=source_code,
            stdin=stdin,
        )
        try:
            with self._client(self.request_timeout_seconds) as client:
                with client.stream(
                    "POST",
                    f"{self._worker_url}/internal/v1/execute",
                    headers=self._headers(),
                    json=request.model_dump(),
                ) as response:
                    if response.status_code != 200:
                        logger.warning(
                            "Remote execution worker returned HTTP %s.",
                            response.status_code,
                        )
                        raise RunnerUnavailable("The isolated code runner is unavailable.")
                    content_length = response.headers.get("content-length")
                    if content_length and int(content_length) > MAX_WORKER_RESPONSE_BYTES:
                        raise RunnerUnavailable(
                            "The isolated code runner returned an invalid result."
                        )
                    body = bytearray()
                    for chunk in response.iter_bytes():
                        body.extend(chunk)
                        if len(body) > MAX_WORKER_RESPONSE_BYTES:
                            raise RunnerUnavailable(
                                "The isolated code runner returned an invalid result."
                            )
            result = WorkerExecutionResponse.model_validate(json.loads(body))
        except RunnerUnavailable:
            raise
        except (httpx.HTTPError, ValueError, TypeError, ValidationError) as exc:
            logger.warning(
                "Remote execution worker request failed (%s).",
                type(exc).__name__,
            )
            raise RunnerUnavailable("The isolated code runner is unavailable.") from exc

        return ExecutionResult(**result.model_dump())

    def health(self) -> dict:
        if not self._is_configured():
            return unavailable_health(self.name, "not_configured")
        try:
            with self._client(self.health_timeout_seconds) as client:
                response = client.get(
                    f"{self._worker_url}/internal/v1/health",
                    headers=self._headers(),
                )
            if response.status_code not in (200, 503):
                return unavailable_health(self.name, "worker_unavailable")
            health = WorkerHealthResponse.model_validate(response.json())
        except (httpx.HTTPError, ValueError, TypeError, ValidationError) as exc:
            logger.warning(
                "Remote execution worker health check failed (%s).",
                type(exc).__name__,
            )
            return unavailable_health(self.name, "worker_unavailable")

        result = health.model_dump()
        result["worker_provider"] = result["provider"]
        result["provider"] = self.name
        return result


class UnavailableExecutionProvider:
    name = "unavailable"

    def __init__(self, reason: str):
        self._reason = reason

    def execute(self, language: str, source_code: str, stdin: str) -> ExecutionResult:
        raise RunnerUnavailable("The isolated code runner is unavailable.")

    def health(self) -> dict:
        return unavailable_health(self.name, self._reason)


def create_execution_provider():
    environment = settings.ENVIRONMENT.strip().lower()
    provider = settings.EXECUTION_PROVIDER.strip().lower()
    local_environment = environment in LOCAL_EXECUTION_ENVIRONMENTS
    if not provider:
        provider = "local_docker" if local_environment else "remote_worker"

    if provider == "remote_worker":
        return RemoteWorkerProvider(
            settings.EXECUTION_WORKER_URL,
            settings.EXECUTION_WORKER_TOKEN,
            environment=environment,
        )
    if provider == "local_docker":
        if not local_environment:
            logger.error(
                "Local Docker execution is disabled outside development and test."
            )
            return UnavailableExecutionProvider("local_execution_forbidden")
        return DockerExecutionProvider()

    logger.error("Unsupported execution provider configuration.")
    return UnavailableExecutionProvider("provider_not_supported")


class ExecutionManager:
    # Bound work per API worker. Deployment-wide quotas belong at the worker tier.
    def __init__(
        self,
        max_active: int = 2,
        provider: ExecutionProvider | None = None,
    ):
        self._slots = BoundedSemaphore(max_active)
        self._provider = provider or create_execution_provider()

    def execute(self, language: str, source_code: str, stdin: str = "") -> ExecutionResult:
        if language not in LANGUAGES:
            raise ValueError("Unsupported language.")
        try:
            request = WorkerExecutionRequest(
                language=language,
                source_code=source_code,
                stdin=stdin,
            )
        except ValidationError as exc:
            raise ValueError("Invalid code or input.") from exc
        if not self._slots.acquire(blocking=False):
            raise RunnerUnavailable("All execution slots are in use.")
        try:
            return self._provider.execute(
                request.language,
                request.source_code,
                request.stdin,
            )
        except RunnerUnavailable:
            raise
        except Exception as exc:
            logger.error(
                "Execution provider failed (%s).",
                type(exc).__name__,
            )
            raise RunnerUnavailable("The isolated code runner is unavailable.") from exc
        finally:
            self._slots.release()

    def health(self) -> dict:
        try:
            return self._provider.health()
        except Exception as exc:
            logger.error(
                "Execution provider health check failed (%s).",
                type(exc).__name__,
            )
            return unavailable_health(
                getattr(self._provider, "name", "unknown"),
                "health_check_failed",
            )


execution_manager = ExecutionManager()
