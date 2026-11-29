# Production Environment Identity Report

**Generated:** 2026-11-28

**Repository:** `m123568anish-lab/SkillBattle`

**Scope:** Read-only production identity and health checks

## Executive result

The production frontend is positively identified in Vercel. The deployed frontend commit is `90ea5d4488c418807c1a452996d3cb0dab81aaab`, matching local `HEAD`. The current worktree changes are uncommitted and therefore are **not** included in that deployment.

The Render API and worker services, their deployment commits, and the API's configured database cannot be positively identified with the available access. The production database was not contacted. Do not infer actual Render identities from repository manifests.

## Verified Vercel production identity

| Item | Read-only evidence |
|---|---|
| Project | `skill-battle-frontend` |
| Project ID | `prj_Sp9Hgs3GCUA0fMeg9JWUUF3sp3Xx` |
| Owner/scope | Sybernetics |
| Project root/framework | `frontend` / Next.js |
| Node version | `24.x` |
| Production domain | `https://www.qubira.in` |
| Latest production deployment returned by `vercel ls` | `skill-battle-frontend-m3270znj0-sybernetics.vercel.app` |
| Deployment state/target | `READY` / `production` |
| Deployed source ref/SHA | `main` / `90ea5d4488c418807c1a452996d3cb0dab81aaab` |

The Vercel CLI was authenticated. Project listing and inspection succeeded. Production environment-variable listing did not: the CLI returned `Project Settings could not be retrieved` for a temporary, project-scoped read-only context. No environment values were printed or persisted. The code contract requires `NEXT_PUBLIC_API_URL` outside development/test, but its production setting and value were not independently inspected.

## Render API and worker identity

**Not verified.** No Render CLI or Render MCP integration was available, and neither `RENDER_API_KEY` nor `RENDER_API_TOKEN` was present in the process environment. Consequently, the actual API service name/ID, worker service name/ID, current deployment SHAs/statuses, start commands, health-check paths, and configured environment-variable presence are unknown.

Repository configuration contains candidate definitions, not proof of deployed services:

| Repository file | Candidate declaration only |
|---|---|
| `render.yaml` | `skillbattle-api`, `skillbattle-placement-worker`; Python runtime; API `uvicorn` start; `/health` health check |
| `render.staging.yaml` | `qubira-staging-api`, `qubira-placement-worker-staging`; Python runtime; auto-deploy disabled |

These names and settings are **not reported as actual Render identities**.

The repository's GitHub Actions inventory contains CI/build workflows but no named deployment workflow. The latest Backend CI, Frontend Build Check, and CI runs for SHA `90ea5d4488c418807c1a452996d3cb0dab81aaab` succeeded. These are CI results, not evidence of a Render deployment.

## Production environment variables

Values were never displayed. Source/configuration names and observed presence are:

| Variable(s) | Repository contract | Actual production presence |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Required by `frontend/src/lib/api-origin.mjs` in production | Not enumerated; production health proxy succeeds, proving an effective route but not the variable's exact setting |
| `DATABASE_URL`, `SECRET_KEY`, `ENVIRONMENT`, `ALLOWED_ORIGINS`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `CLERK_*` | Declared or supported by backend configuration/Render blueprint | Unknown; Render access unavailable |
| `MIGRATION_DATABASE_URL`, `NEON_API_KEY`, `STAGING_MIGRATION_APPROVED` | Used only by the explicit migration process; absent from Render service manifests | Runtime presence unknown; no values inspected |

The effective API origin/hostname used by the Vercel deployment was not obtained. The public same-origin health rewrites work, but they do not reveal or verify the upstream service identity.

## Git and worktree baseline

At inspection:

- Branch: `main`
- Local `HEAD`: `90ea5d4488c418807c1a452996d3cb0dab81aaab`
- `origin/main`: same SHA
- The changes below were already present and were preserved. They were not staged, committed, discarded, or deployed during this investigation.

Exact pre-report worktree changes:

```text
M  backend/app/core/dependencies.py
M  backend/app/core/security/jwt.py
M  backend/app/modules/auth/services/auth_service.py
M  backend/app/modules/battle/router.py
M  backend/app/modules/battle/websocket/manager.py
M  backend/app/modules/battle_engine/managers/connection_manager.py
M  backend/app/modules/battle_engine/router.py
M  backend/app/modules/battle_engine/websocket/gateway.py
M  backend/app/modules/matchmaking/router.py
M  backend/tests/api/test_auth.py
M  backend/tests/migration_infrastructure/test_startup_migration_policy.py
M  backend/tests/modules/test_battle_real_lifecycle.py
M  backend/tests/modules/test_battle_repository.py
M  backend/tests/modules/test_battle_websocket_reliability.py
M  docs/NEON_STAGING_RENDER_CONFIGURATION.md
M  frontend/next-env.d.ts
M  frontend/src/app/battle/[battleId]/page.tsx
M  frontend/src/components/battle/BattleDetailClient.tsx
M  frontend/src/components/battle/BattleDetails.tsx
M  frontend/src/hooks/useBattleSocket.ts
M  frontend/src/lib/api.ts
D  frontend/test-results/.last-run.json
M  frontend/tests/battle-lifecycle.spec.ts
M  frontend/tsconfig.json
M  render.yaml
?? backend/app/core/security/websocket.py
?? backend/tests/modules/test_battle_websocket_auth.py
?? frontend/src/app/battle/[battleId]/loading.tsx
```

The latest MCQ/coding UI changes are in the battle page, `BattleDetails`, and `BattleDetailClient`; their acceptance additions are in `battle-lifecycle.spec.ts`. All remain uncommitted. The `.last-run.json` deletion was already part of the baseline worktree.

## Production probes

Read-only requests to `https://www.qubira.in` returned:

- Frontend `/`: HTTP 200.
- `/api/health`: HTTP 200, JSON `status=healthy`.
- `/api/v1/battle/health`: HTTP 200, JSON `status=healthy`.

These results verify frontend availability and health proxy responses only. They do not identify the upstream Render service or establish database readiness.

## Access still needed

Provide a read-only Render integration/credential with permission to list services, deployments, and environment-variable **names/presence only**, or enable the authorized Render integration. Do not paste credentials into chat. A verified mapping from the deployed API service to its database is required before database inspection.
