"""
=========================================================

SkillBattle

Judge Engine

Production Version

=========================================================
"""

from __future__ import annotations

from enum import Enum

from app.modules.compiler.executor.execution_manager import (
    execution_manager,
)

from app.modules.compiler.utils.compare import (
    compare_output,
)

from app.modules.compiler.schemas import (
    JudgeResult,
)


class Verdict(str, Enum):

    ACCEPTED = "Accepted"

    WRONG_ANSWER = "Wrong Answer"

    COMPILATION_ERROR = "Compilation Error"

    RUNTIME_ERROR = "Runtime Error"

    TIME_LIMIT_EXCEEDED = "Time Limit Exceeded"

    MEMORY_LIMIT_EXCEEDED = "Memory Limit Exceeded"

    OUTPUT_LIMIT_EXCEEDED = "Output Limit Exceeded"


def execution_failure(result) -> Verdict | None:
    """Use execution metadata. A warning on stderr is not an exit status."""
    if getattr(result, "output_limited", False):
        return Verdict.OUTPUT_LIMIT_EXCEEDED
    if result.timed_out:
        return Verdict.TIME_LIMIT_EXCEEDED
    if getattr(result, "memory_limited", False):
        return Verdict.MEMORY_LIMIT_EXCEEDED
    if result.success and result.exit_code == 0:
        return None
    if getattr(result, "stage", "run") == "compile":
        return Verdict.COMPILATION_ERROR
    return Verdict.RUNTIME_ERROR


class JudgeEngine:

    def judge(
        self,
        language: str,
        source_code: str,
        testcases: list[dict],
    ) -> JudgeResult:

        if not testcases:
            raise ValueError("No grading cases are configured.")
        measured = True
        passed = 0

        runtime = 0.0

        memory = 0.0

        failed_test = None

        verdict = Verdict.ACCEPTED

        for index, testcase in enumerate(testcases):

            result = execution_manager.execute(

                language=language,

                source_code=source_code,

                stdin=testcase["input"],

            )

            runtime = max(
                runtime,
                result.runtime_ms,
            )

            memory = max(
                memory,
                result.memory_mb,
            )

            measured = measured and getattr(result, "memory_measured", False)
            failure = execution_failure(result)
            if failure is not None:
                verdict = failure
                failed_test = index
                break

            if not compare_output(

                testcase["output"],

                result.stdout,

            ):

                verdict = Verdict.WRONG_ANSWER

                failed_test = index

                break

            passed += 1

        score = int(

            passed * 100 / len(testcases)

        )

        return JudgeResult(

            verdict=verdict.value,

            passed_tests=passed,

            total_tests=len(testcases),

            execution_time=int(runtime),

            memory_used=int(memory),

            runtime_ms=runtime,

            memory_mb=memory,
            memory_measured=measured,

            score=score,

            failed_test_index=failed_test,

        )


judge_engine = JudgeEngine()
