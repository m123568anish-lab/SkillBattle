"""
=========================================================

Execution Result

=========================================================
"""

from dataclasses import dataclass


@dataclass(slots=True)
class ExecutionResult:

    success: bool

    stdout: str = ""

    stderr: str = ""

    exit_code: int = 0

    runtime_ms: float = 0

    memory_mb: float = 0

    timed_out: bool = False

    killed: bool = False

    # Keep the original positional fields for callers and distinguish failure stages.
    stage: str = "run"
    output_limited: bool = False
    memory_limited: bool = False
    memory_measured: bool = False
