# Controlled Release Plan

**Generated:** 2026-11-28

**Decision:** **NO-GO — do not deploy or migrate yet**

## Release identity

| Item | Value |
|---|---|
| Local branch/HEAD | `main` / `90ea5d4488c418807c1a452996d3cb0dab81aaab` |
| Vercel production frontend commit | `90ea5d4488c418807c1a452996d3cb0dab81aaab` |
| Render API/worker commit | Unknown; Render access is unavailable |
| Current local release candidate | None. The worktree contains uncommitted changes from prior work |
| Migration target in local graph | `f9a1b2c3d4e5`, parent `d1f5a8e7c2b4` |
| Production current migration revision | Unknown |

The complete pre-existing worktree change list is recorded in [`PRODUCTION_ENVIRONMENT_IDENTITY_REPORT.md`](./PRODUCTION_ENVIRONMENT_IDENTITY_REPORT.md). Do not stage or deploy the whole worktree as one release: it contains unrelated and generated/protected frontend changes as well as WebSocket/auth, battle, migration-policy, and deployment-manifest changes. The five readiness reports are documentation only and are not application deployment content.

The latest local MCQ/coding fixes are uncommitted in:

- `frontend/src/app/battle/[battleId]/page.tsx`
- `frontend/src/components/battle/BattleDetails.tsx`
- `frontend/src/components/battle/BattleDetailClient.tsx`
- `frontend/tests/battle-lifecycle.spec.ts`

They are not in the currently deployed Vercel commit. No deployment was performed.

## Blocking go/no-go gates

1. **Render identity:** Obtain authorized read-only access and record actual API/worker service IDs, current deployments, health configuration, commit SHAs, and environment-variable names/presence.
2. **Database identity:** Bind the deployed API to the exact database provider/project/branch/name/role. Run only a read-only preflight after that identity is verified. Current revision and schema-difference count are unknown.
3. **Judge isolation:** Verify the deployed runtime and remove the source's silent host fallback through an approved change. Enforce sandbox controls for both compilation and execution.
4. **Connectivity:** Fix/verify the readiness route so the public probe returns backend readiness JSON, and resolve or explicitly constrain the failing CORS preflight.
5. **Account-level validation:** Use authorized dedicated production test accounts only after approval. No production battle journey or WebSocket acceptance is currently verified.
6. **Release scope:** Separate and review the intended changes into a dedicated commit; do not deploy unrelated worktree edits.

## Required configuration and migration

- Frontend source requires `NEXT_PUBLIC_API_URL` for production builds. Its production setting was not enumerated; same-origin health proxy responses do not disclose the upstream hostname.
- The Render source manifest declares database/auth/config keys such as `DATABASE_URL`, `SECRET_KEY`, `ENVIRONMENT`, `ALLOWED_ORIGINS`, and Neon/Clerk auth settings. Actual deployed presence is unknown.
- Keep migration credentials out of API and worker services. The repository manifests omit `MIGRATION_DATABASE_URL`, `NEON_API_KEY`, and `STAGING_MIGRATION_APPROVED`.
- Do not assume the live database is at `d1f5a8e7c2b4` or that it still has 44 differences. Those are expected/historical states only.
- If an authorized read-only preflight proves the live database is at `d1f5a8e7c2b4` and matches the reviewed migration's assumptions, prepare a separate migration change record and data-recovery plan. The user must explicitly authorize production migration before execution.
- Do not use `downgrade` as routine rollback: the target migration drops added columns and tables on downgrade.

## Controlled sequence after gates pass

1. Preserve the current worktree; select the exact intended source/test files and resolve pre-existing changes with the repository owner. Record the resulting release commit SHA.
2. Complete read-only Render and database identity verification. Capture revision, schema comparison, relevant row/count checks, and backup/snapshot evidence without exposing credentials.
3. Review the migration artifact against live state and run it only as a separately authorized one-off operation. Verify post-migration revision, schema, and preserved data before application rollout.
4. Deploy the backend to the verified Render API service and verify its deployed SHA and `/health` plus direct `/ready` responses. Confirm no startup migration or fallback behavior is enabled.
5. Deploy the worker only after its identity, shared schema compatibility, and exact commit are verified.
6. Deploy the frontend to the verified Vercel project; verify the deployment reports the intended SHA and aliases `https://www.qubira.in`.
7. Run smoke checks: frontend page, API health, API database readiness, battle health, anonymous auth rejection, and authorized test-account session. Run battle/WebSocket journeys only with explicit authorization and dedicated test accounts; verify saved results and XP.

No commit, push, migration, deployment, service restart, or production write is authorized by this report.

## Rollback

- **Frontend:** Promote the previously verified Vercel production deployment and confirm the domain alias and health responses.
- **Backend/worker:** Roll back to the exact prior verified deployment/image only if it remains compatible with the post-migration schema; verify service identities and SHAs after rollback.
- **Database:** Do not automatically downgrade. Prefer a reviewed forward fix. Restore a verified pre-migration snapshot only under explicit incident authorization after assessing writes made since the snapshot and preserving data.
- After any rollback, verify API readiness and database/schema compatibility before resuming traffic.

## Current evidence and next action

Local regression: **37 passed** across battle lifecycle, WebSocket authentication, readiness, and migration-policy tests (61 warnings). Previous local acceptance also passed MCQ 1/1, coding 1/1, multiplayer 3/3, frontend tests 32/32, lint, TypeScript, and production build. These do not establish production readiness.

**Next action:** enable a read-only Render service/deployment/environment-metadata integration and confirm dedicated test-account authorization through a secure channel. Do not send secrets in chat. Then establish the database identity and perform the read-only preflight. Keep the release blocked until judge isolation and the readiness/CORS findings are addressed and a deployment/migration receives explicit approval.
