"""Authenticated Python and synchronous JavaScript judge. One restricted WASI process per case."""
import asyncio
import hmac
import json
import os
from pathlib import Path
import subprocess
import sys
from fastapi import FastAPI, HTTPException, Request

app = FastAPI(openapi_url=None, docs_url=None, redoc_url=None)
token = os.environ["EXECUTION_WORKER_TOKEN"]
if len(token) < 48:
    raise RuntimeError("Missing worker configuration")
capacity = asyncio.Semaphore(2)

def authorize(request):
    if not hmac.compare_digest(request.headers.get("authorization","").encode(), ("Bearer "+token).encode()):
        raise HTTPException(401)

GUESTS = {"python":"guest.py","javascript":"js_guest.py"}

def execute(payload):
    guest = GUESTS[payload.get("language", "python")]
    try:
        proc = subprocess.run([sys.executable, "-I", str(Path(__file__).with_name(guest))],
            input=json.dumps(payload).encode(), capture_output=True, timeout=4,
            env={"RAYON_NUM_THREADS":"1", "LANG":"C.UTF-8"})
    except subprocess.TimeoutExpired:
        return dict(success=False, stdout="", stderr="Time limit exceeded", exit_code=124,
            runtime_ms=4000, memory_mb=0, timed_out=True, killed=True, stage="run",
            output_limited=False, memory_limited=False, memory_measured=False)
    if proc.returncode:
        raise HTTPException(503)
    return json.loads(proc.stdout)

def smoke():
    result = execute({"source_code":"print(sum(map(int,input().split())))","stdin":"3 5"})
    if not result["success"] or result["stdout"].strip() != "8":
        raise RuntimeError("WASI smoke failed")

    js = execute({"language":"javascript", "source_code":"console.log(require('fs').readFileSync(0,'utf8').split(' ').map(Number).reduce((x,y)=>x+y))", "stdin":"3 5"})
    if not js["success"] or js["stdout"] != "8\n":
        raise RuntimeError("QuickJS smoke failed")

smoke()

@app.get("/health")
async def health():
    return {"status":"ready","python":"smoke_passed","javascript":"smoke_passed"}

@app.get("/internal/v1/health")
async def inventory(request: Request):
    authorize(request)
    return dict(status="degraded",provider="qubira_wasi",available_languages=list(GUESTS),
        languages={lang:dict(available=lang in GUESTS,reason=None if lang in GUESTS else "unsupported")
                   for lang in ("python","javascript","cpp","java")})

@app.post("/internal/v1/execute")
async def judge(request: Request):
    authorize(request)
    if capacity.locked():
        raise HTTPException(503)
    async with capacity:
        body = bytearray()
        async for chunk in request.stream():
            if len(body)+len(chunk)>2100000:
                raise HTTPException(413)
            body.extend(chunk)
        try:
            payload = json.loads(body)
            if not isinstance(payload,dict) or payload.get("language") not in ("python","javascript"):
                raise HTTPException(503)
            code, data = payload["source_code"],payload.get("stdin","")
            if not isinstance(code,str) or not isinstance(data,str) or len(code)>262144 or len(data)>65536 or chr(0) in code:
                raise HTTPException(422)
            code.encode()
            data.encode()
        except (ValueError,KeyError,RecursionError):
            raise HTTPException(422)
        return await asyncio.to_thread(execute, {"language":payload["language"],"source_code":code,"stdin":data})
