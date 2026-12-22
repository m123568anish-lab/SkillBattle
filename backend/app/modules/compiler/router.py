"""
=========================================================

SkillBattle

Compiler Router

Production Version

=========================================================
"""

from __future__ import annotations

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
)
from fastapi.responses import JSONResponse

from sqlalchemy.ext.asyncio import AsyncSession

from app.database.session import get_db

from app.core.dependencies import (
    get_current_user,
)

from app.models.user import User

from app.modules.compiler.schemas import (
    RunCodeRequest,
    RunCodeResponse,
    SubmitCodeRequest,
    SubmitCodeResponse,
)

from app.modules.compiler.executor.execution_manager import RunnerUnavailable
from app.modules.compiler.service import (
    compiler_service,
)

router = APIRouter(

    prefix="/compiler",

    tags=["Compiler"],

)


# ==========================================================
# Health
# ==========================================================

@router.get(
    "/health",
)
async def health():
    result = await compiler_service.health()
    return JSONResponse(
        status_code=(
            status.HTTP_200_OK
            if result["available_languages"]
            else status.HTTP_503_SERVICE_UNAVAILABLE
        ),
        content=result,
    )


# ==========================================================
# Run Code
# ==========================================================

@router.post(
    "/run",
    response_model=RunCodeResponse,
)
async def run_code(

    request: RunCodeRequest,

    current_user: User = Depends(get_current_user),

):

    try:

        return await compiler_service.run_code(

            request,

        )

    except RunnerUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The code runner is unavailable. Please try again later.",
        ) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail="Invalid code or language.") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Execution could not be completed.") from exc


# ==========================================================
# Submit Solution
# ==========================================================

@router.post(
    "/submit",
    response_model=SubmitCodeResponse,
)
async def submit_solution(

    request: SubmitCodeRequest,

    db: AsyncSession = Depends(get_db),

    current_user: User = Depends(
        get_current_user,
    ),

):

    try:

        return await compiler_service.submit_solution(

            db,

            current_user,

            request,

        )

    except RunnerUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The code runner is unavailable. Please try again later.",
        ) from exc
    except ValueError as exc:

        detail = str(exc)
        response_status = status.HTTP_404_NOT_FOUND if "not found" in detail.lower() else status.HTTP_422_UNPROCESSABLE_ENTITY

        raise HTTPException(

            status_code=response_status,

            detail=detail,

        )

    except Exception as exc:

        import logging
        logging.getLogger(__name__).exception("Compiler submission failed")

        raise HTTPException(

            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,

            detail="Submission evaluation failed. Please retry.",

        )


# ==========================================================
# My Submissions
# ==========================================================

@router.post("/submissions/{submission_id}/finalize-xp")
async def finalize_submission_xp(
    submission_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return await compiler_service.finalize_submission_xp(db, current_user, submission_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))

@router.get(
    "/submissions/me",
)
async def my_submissions(

    db: AsyncSession = Depends(get_db),

    current_user: User = Depends(
        get_current_user,
    ),

):

    return await compiler_service.get_user_submissions(

        db,

        current_user,

    )


# ==========================================================
# Problem Submissions
# ==========================================================

@router.get(
    "/problem/{problem_id}/submissions",
)
async def problem_submissions(

    problem_id: int,

    db: AsyncSession = Depends(get_db),

):

    return await compiler_service.get_problem_submissions(

        db,

        problem_id,

    )
