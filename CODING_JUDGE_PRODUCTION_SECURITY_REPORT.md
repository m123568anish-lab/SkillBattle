# Coding Judge Production Security Report

**Generated:** 2026-11-28

**Scope:** Source inspection and local-runtime capability check; no production judge execution

## Verdict

**Production container isolation is not verified. The current source has a fail-open host-execution fallback.** Do not represent this judge as securely isolated or production-ready until the deployed runtime and executor path are verified and the fallback risk is removed through an approved change.

## Runtime evidence

- The local environment has no Docker CLI; `docker info` could not be run.
- No Render API access was available, so Docker availability in the actual production runtime is unknown.
- Repository Render manifests declare Python runtimes and direct Python start commands, not a Docker-based service. This is a candidate configuration, not proof of the deployed runtime.
- The actual Render backend commit is unknown. The following findings describe repository source, not a confirmed live process.

## Control review

| Control | Source behavior | Assessment |
|---|---|---|
| Docker execution | `DockerRunner` calls `docker run` | Present in source; production runtime unavailable to verify |
| Host fallback | `ExecutionManager.execute()` catches any `Exception` from Docker and invokes host executors | **Critical:** Docker absence, image errors, or other failures silently execute untrusted code on the API host |
| Runtime network | Run container uses `--network none` | Applied only to execution container, not compilation; host fallback has no network isolation |
| Runtime memory/CPU | Run command passes `--memory` and `--cpus` | Applied only to run phase. `cpu_seconds` is passed as Docker's CPU quota value, not a wall-clock duration |
| Runtime timeout | `subprocess.run` wrapping Docker has `timeout_seconds` | Run timeout exists; compilation `docker run` has no timeout |
| Process limit | `ExecutionLimits.process_limit` exists | Not passed to Docker |
| Read-only filesystem | `ExecutionLimits.read_only_rootfs` exists | Not passed to Docker; workspace is mounted writable |
| Output bound | `ExecutionLimits.output_limit_kb` exists | Not enforced; subprocess output is captured without a size cap |
| Filesystem isolation | Per-submission temporary workspace is mounted into container | Container has a writable host-mounted directory; no explicit non-root user, read-only root filesystem, or capability restrictions were found in the run command |
| Cleanup | `finally` calls `shutil.rmtree(..., ignore_errors=True)`; Docker uses `--rm` | Cleanup is attempted, but filesystem deletion errors are ignored and cleanup is not verified |
| Concurrency | `tempfile.mkdtemp()` gives separate workspaces | Workspace collision is avoided, but no global submission/concurrency/resource quota was verified |
| Result handling | stdout/stderr are captured into result objects | No output-size limit; excessive output can consume host memory before result handling |

Relevant source: [`execution_manager.py`](./backend/app/modules/compiler/executor/execution_manager.py), [`docker_runner.py`](./backend/app/modules/compiler/docker/docker_runner.py), and [`limits.py`](./backend/app/modules/compiler/docker/limits.py).

## Local judge evidence

The accepted local coding journey used real backend evaluation without mocked success responses. Docker was unavailable, so execution fell through to host subprocess executors. The test established functional evaluation and persistence, **not** secure isolation.

## Required production architecture

Before production coding submissions are enabled or described as secure:

1. Make sandbox startup fail closed; never execute on the API host after Docker failure.
2. Run submissions in a dedicated, isolated execution service or microVM sandbox, separated from API/database credentials.
3. Apply no-network policy to both compilation and execution; use non-root identities, read-only root filesystem, restricted capabilities, and per-job writable scratch space.
4. Enforce wall-clock, CPU, memory, process/PID, and output limits for both compile and run phases.
5. Pin execution images, bound concurrency and queues, and verify cleanup rather than ignoring cleanup failures.
6. Add deployment-runtime checks and regression tests that prove the production path cannot fall back to host execution.

No infrastructure or source change was made; such a change needs an approved design and deployment plan.
