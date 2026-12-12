from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.modules.compiler.languages import LANGUAGES

MAX_SOURCE_CODE_LENGTH = 262_144
MAX_STANDARD_INPUT_LENGTH = 65_536
MAX_EXECUTION_OUTPUT_LENGTH = 1_048_576
MAX_WORKER_RESPONSE_BYTES = 7 * 1_048_576

SupportedLanguage = Literal["python", "javascript", "cpp", "java"]


class WorkerExecutionRequest(BaseModel):
    language: SupportedLanguage
    source_code: str = Field(max_length=MAX_SOURCE_CODE_LENGTH)
    stdin: str = Field(default="", max_length=MAX_STANDARD_INPUT_LENGTH)


class WorkerExecutionResponse(BaseModel):
    success: bool
    stdout: str = Field(max_length=MAX_EXECUTION_OUTPUT_LENGTH)
    stderr: str = Field(max_length=MAX_EXECUTION_OUTPUT_LENGTH)
    exit_code: int
    runtime_ms: float = Field(ge=0)
    memory_mb: float = Field(ge=0)
    timed_out: bool
    killed: bool
    stage: Literal["compile", "run"]
    output_limited: bool
    memory_limited: bool
    memory_measured: bool

    @model_validator(mode="after")
    def validate_execution_state(self):
        output_bytes = len(self.stdout.encode("utf-8")) + len(
            self.stderr.encode("utf-8")
        )
        if output_bytes > MAX_EXECUTION_OUTPUT_LENGTH:
            raise ValueError("Execution output exceeds the configured limit.")
        limited = self.timed_out or self.output_limited or self.memory_limited
        if self.success and (
            self.exit_code != 0
            or self.stage == "compile"
            or self.killed
            or limited
        ):
            raise ValueError("Inconsistent successful execution result.")
        if not self.success and self.exit_code == 0 and not self.killed and not limited:
            raise ValueError("Inconsistent failed execution result.")
        return self


class LanguageAvailability(BaseModel):
    available: bool
    reason: str | None = None


class WorkerHealthResponse(BaseModel):
    status: Literal["ready", "degraded", "unavailable"]
    provider: str
    available_languages: list[str]
    languages: dict[str, LanguageAvailability]

    @model_validator(mode="after")
    def validate_language_availability(self):
        expected_languages = set(LANGUAGES)
        if set(self.languages) != expected_languages:
            raise ValueError("Worker language inventory is incomplete.")
        if len(set(self.available_languages)) != len(self.available_languages):
            raise ValueError("Worker language inventory contains duplicates.")
        reported_available = {
            language
            for language, result in self.languages.items()
            if result.available
        }
        if set(self.available_languages) != reported_available:
            raise ValueError("Worker availability summary is inconsistent.")
        expected_status = (
            "ready"
            if len(reported_available) == len(expected_languages)
            else "degraded"
            if reported_available
            else "unavailable"
        )
        if self.status != expected_status:
            raise ValueError("Worker readiness status is inconsistent.")
        return self


def unavailable_health(provider: str, reason: str) -> dict:
    languages = {
        language: {"available": False, "reason": reason}
        for language in LANGUAGES
    }
    return {
        "status": "unavailable",
        "provider": provider,
        "available_languages": [],
        "languages": languages,
    }


def health_from_languages(provider: str, languages: dict[str, dict]) -> dict:
    available = [
        language
        for language, result in languages.items()
        if result.get("available") is True
    ]
    expected_count = len(LANGUAGES)
    status = (
        "ready"
        if len(available) == expected_count
        else "degraded"
        if available
        else "unavailable"
    )
    return {
        "status": status,
        "provider": provider,
        "available_languages": available,
        "languages": languages,
    }
