"""Single entry point used by the coding practice run and judge paths."""

from __future__ import annotations

from threading import BoundedSemaphore

from app.modules.compiler.languages import LANGUAGES
from app.modules.compiler.docker.docker_runner import docker_runner
from app.modules.compiler.docker.limits import ExecutionLimits
from app.modules.compiler.executor.result import ExecutionResult


class RunnerUnavailable(RuntimeError):
    """No trustworthy result was obtained. Never count this as a failed solution."""


class ExecutionManager:
    # Bound work per API worker. Deployment-wide quotas belong at the worker tier.
    def __init__(self, max_active: int = 2):
        self._slots = BoundedSemaphore(max_active)

    def execute(self, language: str, source_code: str, stdin: str = "") -> ExecutionResult:
        if language not in LANGUAGES:
            raise ValueError("Unsupported language.")
        config = LANGUAGES[language]
        limits = ExecutionLimits(
            timeout_seconds=config["timeout"],
            memory_mb=config["memory"],
        )
        if not self._slots.acquire(blocking=False):
            raise RunnerUnavailable("All execution slots are in use.")
        try:
            return docker_runner.run(
                image=config["image"],
                compile_cmd=config["compile"],
                run_cmd=config["run"],
                filename="Main" + config["extension"],
                source_code=source_code,
                stdin=stdin,
                limits=limits,
            )
        except Exception as exc:
            # Docker, image, workspace or cleanup failure is an infrastructure error.
            # The API process must never compile or execute a user's source itself.
            raise RunnerUnavailable("The isolated code runner is unavailable.") from exc
        finally:
            self._slots.release()


execution_manager = ExecutionManager()
