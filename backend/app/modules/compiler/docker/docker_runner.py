"""Bounded, disposable compile and run containers for the coding workflow.

Use a dedicated Docker worker with the configured images preloaded. The Docker
daemon and this process must see the same job path. Never pass app secrets in.
"""
from __future__ import annotations

import subprocess
import tempfile
import time
import uuid
from pathlib import Path
from threading import Event, Lock, Thread

from .limits import ExecutionLimits
from app.modules.compiler.executor.result import ExecutionResult


def _capture(command: list[str], data: bytes, seconds: int, max_bytes: int):
    """Drain both pipes concurrently. Bound combined output even without newlines."""
    out, err = bytearray(), bytearray()
    overflow, broken = Event(), Event()
    lock = Lock()
    started = time.monotonic()
    proc = subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, bufsize=0)
    assert proc.stdin is not None and proc.stdout is not None and proc.stderr is not None

    def feed(pipe):
        try:
            with pipe:
                view = memoryview(data)
                while view:
                    written = pipe.write(view[:16384])
                    if not written:
                        break
                    view = view[written:]
        except BrokenPipeError:
            pass  # The program may exit without reading stdin.
        except OSError:
            broken.set()

    def read(pipe, target):
        try:
            with pipe:
                while chunk := pipe.read(16384):
                    with lock:
                        space = max_bytes - len(out) - len(err)
                        target.extend(chunk[:space])
                        if len(chunk) > space:
                            overflow.set()
                            return
        except OSError:
            broken.set()

    workers = [Thread(target=feed, args=(proc.stdin,), daemon=True),
               Thread(target=read, args=(proc.stdout, out), daemon=True),
               Thread(target=read, args=(proc.stderr, err), daemon=True)]
    expired = False
    try:
        for worker in workers:
            worker.start()
        while proc.poll() is None:
            remaining = seconds - (time.monotonic() - started)
            if remaining <= 0:
                expired = True
                break
            if overflow.wait(min(0.01, remaining)) or broken.is_set():
                break
    finally:
        if proc.poll() is None:
            proc.kill()
        proc.wait(timeout=3)
        for worker in workers:
            if worker.ident is not None:
                worker.join(timeout=2)
    if any(t.is_alive() for t in workers) or (broken.is_set() and not (expired or overflow.is_set())):
        raise RuntimeError("Runner stream failed.")
    return (out.decode("utf-8", "replace"), err.decode("utf-8", "replace"),
            expired, overflow.is_set(), (time.monotonic() - started) * 1000, proc.returncode)


class DockerRunner:
    @staticmethod
    def probe_images(images: dict[str, str]) -> dict[str, dict[str, bool | str | None]]:
        try:
            subprocess.run(
                ["docker", "info", "--format", "{{.ServerVersion}}"],
                check=True,
                capture_output=True,
                text=True,
                timeout=3,
            )
        except (OSError, subprocess.SubprocessError):
            return {
                language: {"available": False, "reason": "docker_unavailable"}
                for language in images
            }

        results: dict[str, dict[str, bool | str | None]] = {}
        for language, image in images.items():
            try:
                inspected = subprocess.run(
                    ["docker", "image", "inspect", "--format", "{{.Id}}", image],
                    check=True,
                    capture_output=True,
                    text=True,
                    timeout=3,
                )
                available = bool(inspected.stdout.strip())
            except (OSError, subprocess.SubprocessError):
                available = False
            results[language] = {
                "available": available,
                "reason": None if available else "image_missing",
            }
        return results

    @staticmethod
    def _phase(workspace, image, command, stdin, limits, stage):
        compiling = stage == "compile"
        wall = limits.compile_timeout_seconds if compiling else limits.timeout_seconds
        cpu = limits.compile_timeout_seconds if compiling else limits.cpu_seconds
        name = "qubira-" + uuid.uuid4().hex
        mount = f"type=bind,src={workspace},dst=/workspace"
        if not compiling:
            mount += ",readonly"
        args = [
            "docker", "create", "--name", name, "--pull=never", "--interactive",
            "--network", "none", "--read-only", "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges", "--user", "65534:65534",
            "--memory", f"{limits.memory_mb}m", "--memory-swap", f"{limits.memory_mb}m",
            "--cpus", str(limits.cpu_quota), "--ulimit", f"cpu={cpu}:{cpu+1}",
            "--pids-limit", str(limits.process_limit), "--ulimit", "fsize=33554432:33554432",
            "--tmpfs", "/tmp:rw,noexec,nosuid,nodev,size=64m,mode=1777",
            "--workdir", "/workspace", "--env", "HOME=/tmp", "--log-driver", "none",
            "--mount", mount, image, *command,
        ]
        created = False
        try:
            subprocess.run(args, check=True, capture_output=True, timeout=10)
            created = True
            stdout, stderr, expired, overflow, elapsed, cli_code = _capture(
                ["docker", "start", "--attach", "--interactive", name],
                stdin.encode("utf-8"), wall, limits.output_limit_kb * 1024,
            )
            if expired or overflow:
                return ExecutionResult(
                    success=False, exit_code=-1, runtime_ms=elapsed, stage=stage,
                    timed_out=expired, output_limited=overflow, killed=True,
                    stderr="Output Limit Exceeded" if overflow else "Time Limit Exceeded",
                )
            # Use daemon state to distinguish application exit from a CLI error.
            info = subprocess.run(
                ["docker", "inspect", "--format",
                 "{{.State.Status}} {{.State.ExitCode}} {{.State.OOMKilled}}", name],
                text=True, check=True, capture_output=True, timeout=4,
            ).stdout.strip().split()
            if len(info) != 3 or info[0] != "exited" or info[2] not in ("true", "false"):
                raise RuntimeError("Missing runner exit status.")
            code = int(info[1])
            if cli_code != code:
                raise RuntimeError("Runner did not deliver a confirmed result.")
            oom = info[2] == "true"
            return ExecutionResult(
                success=code == 0 and not oom, stdout=stdout, stderr=stderr,
                exit_code=code, runtime_ms=elapsed, stage=stage, memory_limited=oom,
                timed_out=code == 152 and not oom,
                # A configured memory ceiling is not a measurement.
                memory_mb=0, memory_measured=False,
            )
        finally:
            # Killing the CLI alone does not terminate a running container.
            cleanup = subprocess.run(["docker", "rm", "--force", "--volumes", name],
                                     capture_output=True, timeout=6)
            if created and cleanup.returncode != 0:
                raise RuntimeError("Could not confirm container removal.")

    def run(self, image: str, compile_cmd: list[str] | None, run_cmd: list[str],
            filename: str, source_code: str, stdin: str, limits: ExecutionLimits) -> ExecutionResult:
        with tempfile.TemporaryDirectory(prefix="skillbattle_") as parent:
            # The parent is private. Only the job directory is mounted in Docker.
            workspace = Path(parent) / "job"
            workspace.mkdir()
            source = workspace / filename
            source.write_text(source_code, encoding="utf-8")
            source.chmod(0o444)
            workspace.chmod(0o777 if compile_cmd else 0o755)
            if compile_cmd:
                compiled = self._phase(workspace, image, compile_cmd, "", limits, "compile")
                if not compiled.success:
                    return compiled
            return self._phase(workspace, image, run_cmd, stdin, limits, "run")


docker_runner = DockerRunner()
