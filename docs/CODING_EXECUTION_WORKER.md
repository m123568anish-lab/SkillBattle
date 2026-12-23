# Coding Execution Worker

## Current state

Coding Practice calls `POST /api/v1/compiler/run` and
`POST /api/v1/compiler/submit`. Both use the shared
`app.modules.compiler.executor.execution_manager`. The existing
`DockerRunner` is the only executor used by that path; it runs allowlisted
language images with no network, a read-only root filesystem, a non-root UID,
CPU/memory/process limits, bounded output, and compile/run timeouts.

The API deployment in `render.yaml` is a native Python service. The repository
has no compiler worker service or execution queue in its Render configuration.
The existing Redis queues and placement worker serve other jobs. The Compose
files do not provide a compiler worker or Docker daemon access to the API
container. The current development host also has no Docker CLI. Consequently,
there is no verified live execution provider available in this environment.

Compiler health now reports worker/provider and per-language availability.
`/health` remains API liveness; `/ready` remains database/schema readiness;
`/api/v1/compiler/health` independently reports execution readiness. An
unavailable worker produces 503 for run/submit, before any submission record,
XP, streak, or daily progress is written.

## Provider selection

The API selects one provider at startup:

| `EXECUTION_PROVIDER` | Use |
|---|---|
| `remote_worker` | Production/staging default. Calls the authenticated execution worker over HTTPS. Missing URL/token or an invalid worker response fails closed. |
| `local_docker` | Development only. Uses the existing DockerRunner and local Docker Engine. Production and staging reject this provider. |

There is no automatic fallback between providers. The worker receives only
one allowlisted language, source file, and standard input per request. It does
not receive expected outputs, hidden-test catalogs, database credentials, or
application signing keys. The API retains test selection, output comparison,
verdict calculation, persistence, and XP behavior.

The worker exposes:

- `GET /health` — process liveness only.
- `GET /internal/v1/health` — authenticated Docker/image readiness by language.
- `POST /internal/v1/execute` — authenticated, bounded execution request.

Source files are limited to 256 KiB, standard input to 64 KiB, and the total
container stdout/stderr output to 1 MiB. Per-language time and memory limits
continue to come from the existing language registry; no user-supplied limit
can loosen them.

The worker app reuses `DockerRunner`; it does not add another compiler or
judge. The API provider makes one request per test case and never retries an
execution request, so a transport error cannot turn into a duplicate attempt
or a fabricated successful result.

## Required infrastructure

Run the worker as a separate, private service on a dedicated Linux host that
has a local Docker Engine and Docker CLI. `DockerRunner` bind-mounts a
per-execution temporary directory, so the worker process and Docker Engine
must share that filesystem namespace. Do not point it at a remote Docker
daemon whose host cannot see those paths.

The worker host should:

1. Have no production database access, application secrets, or unrelated
   workloads.
2. Accept traffic only from the API service over HTTPS/private networking.
3. Keep the Docker Engine control socket inaccessible to the API and public
   internet.
4. Pin image digests, preload, and verify all language images before
   production. The worker reads `backend/app/modules/compiler/docker/worker-images.json`
   for both readiness and execution. The development-only local provider
   retains the language registry tags. Execution uses `--pull=never`.

   On the dedicated host, from the backend directory with dependencies installed:

   ```bash
   python - <<'PY'
   import subprocess
   from app.modules.compiler.worker_app import worker_images
   for ref in worker_images().values():
       subprocess.run(["docker", "pull", ref], check=True)
   PY
   ```

   Update the four digests only after reviewing the image sources and testing
   the replacement versions. The compiler smoke workflow uses a disposable
   HTTPS listener on loopback, a short-lived test certificate, and a separate
   worker process. CI has no production endpoint or long-lived credentials.
5. Restrict worker concurrency and scale only after resource and queueing
   behavior is measured.

The worker start command is:

```text
uvicorn app.modules.compiler.worker_app:app --host 0.0.0.0 --port 8000
```

This command is not added as a Render service: no suitable Docker Engine host
has been confirmed or provisioned. Render's Docker documentation describes
building/running Docker-based services, but does not establish that the
current native Python service has a Docker daemon or that a Docker-in-Docker
configuration is supported. Render private services can receive same-network
traffic; background workers cannot receive inbound private-network requests.
Verify the worker host's Docker capability before creating a service.

## Environment variables

Set these only on backend services; never expose them to the frontend:

| Variable | API service | Worker |
|---|---|---|
| `EXECUTION_PROVIDER` | `remote_worker` in production/staging | Not required |
| `EXECUTION_WORKER_URL` | HTTPS base URL for the private worker | Not required |
| `EXECUTION_WORKER_TOKEN` | Shared random token, at least 32 characters | Same shared token |

The root production and staging Render blueprints declare these API variables
without values. The worker token must be generated and provisioned separately
in the two services' secret settings. No value has been generated, read, or
stored by this change.

## Architecture choice

| Approach | Complexity / maintenance | Cost / scale | Latency / language support | FastAPI fit |
|---|---|---|---|---|
| Dedicated isolated worker (recommended) | Moderate initial setup; maintain host, pinned image digests, updates, monitoring, and worker/API contract. | Host and bandwidth cost depends on the selected infrastructure; no price was verified. Scale worker instances after load testing. | Adds a private network hop; existing four language images and Docker limits are reused. | The API uses an HTTP client; the worker is an independent FastAPI app. |
| Managed provider (not selected) | Lower infrastructure maintenance; requires a provider account, API mapping, policy review, and vendor-specific verdict handling. | Pricing and quotas were not verified; no service was purchased or configured. | Adds network/provider latency and sends source code to a third party. Judge0 documents self-hosted and managed options, a JSON HTTP API, sandboxed execution, and support for 90+ languages; this does not verify its current price, account availability, or exact production guarantees. | An HTTP adapter fits; provider-specific response/status mapping still needs tests. |
| Local Docker (development only) | Lowest setup effort where Docker is already installed; developer maintains images and daemon. | Uses the developer's local resources; not a production scaling model. | Lowest network latency; current runner supports Python, JavaScript, C++, and Java. | Reuses the existing synchronous runner through FastAPI's threadpool. |

No compiler queue currently exists. The new provider uses the existing
synchronous API contract with bounded per-process concurrency. An asynchronous
queue should be considered only if measured execution time or traffic requires
it; it would need explicit job status, expiry, cancellation, and duplicate
submission semantics.

## Validation and release status

Automated worker/provider tests use HTTP and Docker mocks; they do not execute
submitted code on the API host or claim that a real Docker worker is available.
The actual live result for Python, JavaScript, C++, and Java remains
**unverified** until a dedicated worker with all four images is provisioned
and tested with trusted predefined examples.

Production readiness is **blocked** on worker-host selection, private HTTPS
connectivity, secret provisioning, image verification, and live per-language
smoke tests. Do not enable execution or award XP based on mock results.

## References

- [Render Docker services](https://render.com/docs/docker)
- [Render private services](https://render.com/docs/private-services)
- [Render private networking](https://render.com/docs/private-network)
- [Render background workers](https://render.com/docs/background-workers)
- [Judge0 project documentation](https://github.com/judge0/judge0/blob/master/README.md)
