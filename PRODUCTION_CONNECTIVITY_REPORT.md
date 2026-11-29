# Production Connectivity Report

**Generated:** 2026-11-28

**Environment:** Public production frontend, read-only probes

## Results

| Probe | Result | What it establishes |
|---|---|---|
| `GET https://www.qubira.in/` | HTTP 200 | Frontend page is available |
| `GET https://www.qubira.in/api/health` | HTTP 200, JSON `status=healthy` | The health rewrite returns an API health response; this endpoint is liveness-only |
| `GET https://www.qubira.in/api/v1/battle/health` | HTTP 200, JSON `status=healthy` | The battle health route responds through the public routing path |
| `GET https://www.qubira.in/api/ready` | HTTP 200, `text/html` | **Not readiness:** the request returns the frontend HTML, not the backend readiness JSON |
| `GET https://www.qubira.in/api/auth/get-session` | HTTP 200, no authenticated session | Anonymous session endpoint responds; no authorized account was tested |
| `GET https://www.qubira.in/api/v1/auth/me` | HTTP 401 | Unauthenticated backend-protected endpoint rejects the request |
| `OPTIONS /api/v1/battle/health` with origin `https://www.qubira.in` and requested `Authorization` header | HTTP 400; no `Access-Control-Allow-Origin` | The tested cross-origin preflight is rejected |

The `/api/ready` result is a false-positive HTTP 200 for readiness monitoring. Source `next.config.ts` rewrites `/api/health`, `/api/v1/*`, and `/api/battle/*`, but does not rewrite `/api/ready`. The backend readiness endpoint is `/ready` and performs database/schema preflight; it was not reached by this public URL. The live API hostname is unknown, so a direct backend readiness request was not attempted.

The failed CORS preflight does not block the current same-origin browser API pattern by itself: frontend requests use Next.js same-origin rewrites. It does mean direct cross-origin access from the tested Qubira origin is not verified and the preflight currently fails through the public path. The exact upstream service/configuration cause cannot be attributed without Render identity and runtime settings.

## Authentication and functional boundaries

- No production test-account credentials or authorization for battle writes were available.
- The anonymous session response and unauthenticated 401 are not authenticated-session validation.
- No production MCQ/coding battle, result write, XP write, or WebSocket session was attempted.
- No production multiplayer or reconnect journey is claimed as passed.
- No outage was induced to test frontend error behavior.
- No production database was queried or changed.

## Overall connectivity assessment

**Partially verified, not production-ready evidence.** The frontend and two health routes respond. Database readiness, actual Render API identity, authenticated user flows, battle persistence, and authenticated WebSocket behavior remain unverified. The public readiness URL must be routed to the backend before its result can be used as a readiness signal.
