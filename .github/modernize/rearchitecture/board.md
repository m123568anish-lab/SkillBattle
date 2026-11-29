## User Input

> Implement the user's confirmed request using the visible requirements in the read-only brief at `C:\Users\manish gupta\AppData\Roaming\Code\agentSessionData\07c483a1-6452-4709-8967-5e9c97f358ca\attachments\8e26f2fc-57f1-4487-b7e5-3dfdf0296529\Pasted text #1.txt`. The user confirmed to begin from the visible requirements; the brief ends midway through Phase 7. Repository is D:\BattleAI. Current base includes locally verified role-routing/session fixes committed at 4428a765b40bcd81fa6057caf1c527985b94a927.
>
> Bounded objective: inspect the actual current backend/frontend architecture, then implement the highest-impact VERIFIED backend/Battle Arena reliability/security defects that can be fixed and regression-tested without schema or production changes. Do not do a blind rewrite, do not stop after an audit/artifacts, and do not claim the entire product rebuilt if scope exceeds this task. Preserve existing authentication/role protections, WebSocket auth, XP idempotency, question validation, migration/schema compatibility guards, users and data. Follow the active analyzing-architecture skill where applicable, but keep evidence artifacts subordinate to implementation. Read the repo's AGENTS.md and relevant Next.js 16 local docs before frontend code edits.
>
> Database/deployment safety: do not connect to, modify, migrate, or deploy to production or staging; do not run migrations or stamp revisions. Do not create/configure Neon resources or request credentials. Do not infer identity from .neon/render.yaml. Local/disposable-only database tests are okay only if already configured safely; never substitute SQLite for PostgreSQL compatibility evidence. Do not change secrets/env config. Preserve existing worktree changes; inspect before editing.
>
> Run targeted backend and browser tests available for each fix; report exact passed/failed/skipped counts. Address pending async-task warnings only if root cause is proven. Finish with exact files changed, root causes, actual implemented scope, local-only validation, and blockers. Stop if an issue requires an uncertain external database, production access, or a migration.

## Confirmed Scope

The user explicitly authorized a full visible-scope rearchitecture: preserve data, authentication, roles, onboarding, and existing features; refactor backend and Battle Arena where evidence justifies it; inspect and fix sessions/Alembic/auth/RBAC/battle/WebSockets/XP/frontend; run backend, frontend, isolated PostgreSQL, and Playwright tests; commit completed work in logical stages. Never touch the original production DB or environment, deploy, or deploy unverified migrations without explicit approval. Continue independent work if credentials are unavailable. Do not wait for more clarification unless a genuinely destructive or production-impacting choice arises.

**Project started**: 2026-11-29T16:59:42Z

## Tasks

### Phase: Foundation
- ✅ t1 [teamlead] Establish rearchitecture constitution and safety invariants (2026-11-29T17:07:12Z→2026-11-29T17:09:48Z, 2m 36s)

### Phase: Analysis
- ⏳ t2 [G1] [pm] Inventory backend features and observable API behavior [deps: t1]
- ⏳ t3 [G2] [pm] Inventory frontend and Battle Arena journeys [deps: t1]
- ⏳ t4 [G1] [architect] Analyze backend architecture and reliability risks [deps: t1]
- ⏳ t5 [G2] [architect] Analyze frontend and Battle Arena architecture [deps: t1]
- ⏳ t6 [G1] [security] Audit backend auth, RBAC, sessions, WebSockets, and XP boundaries [deps: t2, t4]
- ⏳ t7 [G2] [security] Audit frontend auth and authorization boundaries [deps: t3, t5]
- ⏳ t8 [G1] [dba] Assess Alembic and schema compatibility constraints [deps: t2, t4]
- ⏳ t9 [G2] [ux] Specify preserved Battle Arena journeys and interaction constraints [deps: t3]

### Phase: Design
- ⏳ t10 [architect] Design backend/frontend architecture and API compatibility boundaries [deps: t2, t3, t4, t5, t6, t7, t8, t9]

### Phase: Test Strategy
- ⏳ t11 [teamlead] Define safe backend, PostgreSQL, frontend, and Playwright validation strategy [deps: t2, t3, t4, t5, t6, t7, t8, t9]

### Phase: Implementation Planning
- ⏳ t12 [teamlead] Build traceable implementation plan and execution tasks [deps: t10, t11]

### Phase: Plan Quality
- ⏳ t13 [teamlead] Validate plan coverage, dependencies, and test traceability [deps: t12, t11]

⏳ [Execute + Validate phases — pending deep planning completion]
