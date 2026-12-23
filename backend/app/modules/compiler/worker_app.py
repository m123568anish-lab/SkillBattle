from __future__ import annotations

import asyncio
import hmac
import json
import os
import re
from pathlib import Path
from dataclasses import asdict

from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.responses import JSONResponse

from app.modules.compiler.executor.execution_manager import (
    DockerExecutionProvider,
    ExecutionManager,
    RunnerUnavailable,
)
from app.modules.compiler.executor.worker_protocol import (
    WorkerExecutionRequest,
    WorkerExecutionResponse,
)

def worker_images() -> dict[str, str]:
    path = Path(__file__).parent / "docker" / "worker-images.json"
    images = json.loads(path.read_text(encoding="utf-8"))
    repos = {"python": "python", "javascript": "node", "cpp": "gcc", "java": "eclipse-temurin"}
    if set(images) != set(repos) or not all(
        re.fullmatch(re.escape(repo) + r"@sha256:[a-f0-9]{64}", images[lang])
        for lang, repo in repos.items()
    ):
        raise RuntimeError("Invalid worker image lock")
    return images


worker_execution_manager = ExecutionManager(
    provider=DockerExecutionProvider(images=worker_images())
)
app = FastAPI(
    title="Qubira Isolated Execution Worker",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)


def require_worker_token(authorization: str | None = Header(default=None)) -> None:
    expected = os.getenv("EXECUTION_WORKER_TOKEN", "").strip()
    if len(expected) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Execution worker authentication is not configured.",
        )
    scheme, separator, supplied = (authorization or "").partition(" ")
    if (
        not separator
        or scheme.casefold() != "bearer"
        or not hmac.compare_digest(supplied, expected)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized execution worker request.",
        )


@app.get("/health")
async def liveness():
    return {"component": "execution_worker", "status": "alive"}


@app.get("/internal/v1/health")
async def execution_health(_: None = Depends(require_worker_token)):
    health = await asyncio.to_thread(worker_execution_manager.health)
    status_code = (
        status.HTTP_200_OK
        if health["available_languages"]
        else status.HTTP_503_SERVICE_UNAVAILABLE
    )
    return JSONResponse(status_code=status_code, content=health)


@app.post(
    "/internal/v1/execute",
    response_model=WorkerExecutionResponse,
)
async def execute(
    request: WorkerExecutionRequest,
    _: None = Depends(require_worker_token),
) -> WorkerExecutionResponse:
    try:
        result = await asyncio.to_thread(
            worker_execution_manager.execute,
            request.language,
            request.source_code,
            request.stdin,
        )
    except RunnerUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The isolated code runner is unavailable.",
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid execution request.",
        ) from exc
    return WorkerExecutionResponse.model_validate(asdict(result))
