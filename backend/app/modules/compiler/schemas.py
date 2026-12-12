from datetime import datetime
from typing import List

from pydantic import BaseModel, Field

from app.modules.compiler.executor.worker_protocol import (
    MAX_SOURCE_CODE_LENGTH,
    MAX_STANDARD_INPUT_LENGTH,
)


# ==========================================================
# Run Code
# ==========================================================

class PublicSample(BaseModel):
    input: str = Field(max_length=65536)
    output: str = Field(max_length=65536)


class SampleResult(BaseModel):
    input: str
    expected_output: str
    actual_output: str
    passed: bool
    status: str
    error: str = ""
    execution_time: int
    memory_used: int | None = None


class RunCodeRequest(BaseModel):

    language: str

    language_version: str | None = None

    source_code: str = Field(max_length=MAX_SOURCE_CODE_LENGTH)

    stdin: str = Field(default="", max_length=MAX_STANDARD_INPUT_LENGTH)

    custom_input: bool = True
    # Preview only. These client-supplied examples can never award XP.
    samples: list[PublicSample] | None = Field(default=None, min_length=1, max_length=4)

class RunCodeResponse(BaseModel):

    stdout: str

    stderr: str

    execution_time: int

    memory_used: int

    status: str
    memory_measured: bool = False
    test_cases: list[SampleResult] = Field(default_factory=list)


# ==========================================================
# Submit Code
# ==========================================================

class SubmitCodeRequest(BaseModel):

    problem_id: int = 1

    language: str

    source_code: str = Field(max_length=MAX_SOURCE_CODE_LENGTH)

    battle_id: str | None = None

    contest_id: str | None = None


class SubmitCodeResponse(BaseModel):

    submission_id: int

    verdict: str

    passed_tests: int

    total_tests: int

    execution_time: int

    memory_used: int

    xp_earned: int

    failed_test_index: int | None = None
    memory_measured: bool = False
    evaluation_status: str = "evaluated"

    xp_status: str = "not_eligible"


# ==========================================================
# Problem
# ==========================================================

class ProblemResponse(BaseModel):

    id: int

    title: str

    slug: str

    difficulty: str

    category: str

    description: str

    input_format: str

    output_format: str

    constraints: str

    sample_input: str

    sample_output: str

    explanation: str

    xp_reward: int

    model_config = {
        "from_attributes": True
    }


# ==========================================================
# Problem List
# ==========================================================

class ProblemListResponse(BaseModel):

    problems: List[ProblemResponse]


# ==========================================================
# Submission
# ==========================================================

class SubmissionResponse(BaseModel):

    id: int

    language: str

    verdict: str

    execution_time: int

    memory_used: int

    passed_tests: int

    total_tests: int

    submitted_at: datetime

    model_config = {
        "from_attributes": True
    }


# ==========================================================
# Judge Result
# ==========================================================

class JudgeResult(BaseModel):

    verdict: str

    passed_tests: int

    total_tests: int

    execution_time: int = 0

    memory_used: int = 0

    failed_test_index: int | None = None

    runtime_ms: float = 0.0

    memory_mb: float = 0.0
    memory_measured: bool = False

    score: int = 0


# ==========================================================
# Test Case Result
# ==========================================================

class TestCaseResult(BaseModel):

    input: str

    expected_output: str

    actual_output: str

    passed: bool


# ==========================================================
# Execution Result
# ==========================================================

class ExecutionResult(BaseModel):

    stdout: str

    stderr: str

    return_code: int

    execution_time: int

    memory_used: int

# ==========================================================
# Compiler Error
# ==========================================================

class CompilerError(BaseModel):

    message: str

    line: int | None = None

    column: int | None = None

# ==========================================================
# Execution Limits
# ==========================================================

class ExecutionLimits(BaseModel):

    cpu_seconds: int

    memory_mb: int

    timeout_seconds: int

# ==========================================================
# Language
# ==========================================================

class LanguageInfo(BaseModel):

    id: str

    name: str

    version: str

    extension: str
