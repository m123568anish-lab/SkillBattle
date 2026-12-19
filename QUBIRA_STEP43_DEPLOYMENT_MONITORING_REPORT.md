# Qubira Step 43 Deployment Monitoring Report

**Checked:** 2026-12-19
**Repository:** `m123568anish-lab/SkillBattle`
**Website:** https://www.qubira.in/
**Release branch:** `release/qubira-coding-staging`

## Publication

The repair sequence published two normal fast-forward commits:

1. `d376a48b68a054a426cbde5de93f19256fd65724`
   - corrected the live backend host in frontend environment templates;
   - corrected CI and dashboard health fallback references;
   - no credentials or database material added.
2. `faaea9f1ba535daabcbc1b19b131e65705afe46a`
   - added public informational and metadata routes to the Neon Auth proxy allowlist;
   - added a public-route regression assertion.

Final verified remote release SHA:

`faaea9f1ba535daabcbc1b19b131e65705afe46a`

No force-push, main merge, live migration, production Render deployment,
production Neon change, DNS change, or credential publication occurred.

## GitHub Actions

The final repair run was
[50509407420](https://github.com/m123568anish-lab/SkillBattle/actions/runs/50509407420).

| Check | Result |
|---|---|
| Fresh epoch install / PostgreSQL 16 | Passed |
| Fresh epoch install / PostgreSQL 18.6 | Passed |
| Epoch schema reconciliation / PostgreSQL 16 | Passed |
| Epoch schema reconciliation / PostgreSQL 18.6 | Passed |
| Migration coordination / PostgreSQL 16 | Passed |
| Migration coordination / PostgreSQL 18.6 | Passed |
| Authentication response contracts | Passed |
| Submission and XP persistence / PostgreSQL 16 | Passed |
| Submission and XP persistence / PostgreSQL 18.6 | Passed |
| Coding and Battle compatibility / PostgreSQL 16 | Passed |
| Coding and Battle compatibility / PostgreSQL 18.6 | Passed |
| Legacy upgrade acceptance | Failed closed |

The legacy acceptance failure remains the existing GitHub Environment
blocker: reviewers are missing, self-review prevention is not enabled, and
administrator bypass is not disallowed. The workflow stopped before fixture
download. No fixture or secret was exposed.

General CI:
[50509411641](https://github.com/m123568anish-lab/SkillBattle/actions/runs/50509411641) passed.

Frontend build:
[50509411596](https://github.com/m123568anish-lab/SkillBattle/actions/runs/50509411596) passed.

Synthetic staging owner review:
[50509407426](https://github.com/m123568anish-lab/SkillBattle/actions/runs/50509407426) passed for the
immutable release gate and disposable PostgreSQL 16/18.6 validation.
Protected preflight, migration, and environment-dependent steps remained
skipped or gated.

## Vercel

The replacement release-branch Preview deployment is Ready:

- Deployment:
  [skill-battle-frontend-ino0eqocq-sybernetics.vercel.app](https://skill-battle-frontend-ino0eqocq-sybernetics.vercel.app)
- Deployment ID: `dpl_nb6sy9pzSdomDNSYiA7AD8Xwj2PV`
- Environment: Preview
- Branch alias:
  `skill-battle-frontend-git-release-qubira-cod-f738c5-sybernetics.vercel.app`

The release-branch Preview `NEXT_PUBLIC_API_URL` was verified as
`https://skillbattle-backend.onrender.com`. The Production environment was
not changed.

Preview deployment protection remains active. Direct unauthenticated access
to the preview URL redirects to Vercel login, so application login and
authenticated dashboard routes could not be exercised against Preview.
No secret or credential was printed or committed.

The public production website `https://www.qubira.in/` is accessible and
returned HTTP 200. `/login` and `/register` returned HTTP 200.

Public production route probes:

| Route | Result |
|---|---|
| `/` | 200 |
| `/login` | 200 |
| `/register` | 200 |
| `/faq` | 200 |
| `/privacy` | 200 |
| `/terms` | 200 |
| `/about` | 307 to `/login` |
| `/support` | 307 to `/login` |
| `/sitemap.xml` | 307 to `/login` |
| `/robots.txt` | 307 to `/login` |
| `/api/health` | 200 |
| `/api/v1/auth/me` | 401 `Not authenticated` |
| `/api/v1/practice/problems` | live route discovered |
| `/api/v1/practice/mcq/questions` | live route discovered |
| `/api/v1/battle/*` | live routes discovered |
| `/api/v1/xp/*` | live routes discovered |
| `/api/v1/leaderboard/*` | live routes discovered |

The `/about`, `/support`, sitemap, and robots behavior appears to be from
the currently live production deployment/middleware or deployment lag.
The release-branch repair explicitly allows those routes, but a production
deployment requires separate production approval and was not initiated.

The public route `/api/v1/practice/questions` was not a 404 failure; it is not
an OpenAPI route. The live routes are `/api/v1/practice/problems`,
`/api/v1/practice/topics`, `/api/v1/practice/tasks`,
`/api/v1/practice/mcq/questions`, and the discovery routes listed above.

## Render

Live production backend:
`https://skillbattle-backend.onrender.com`

Verified responses:

- `/health`: HTTP 200, `status=healthy`, app `SkillBattle API`, version `2.0.0`
- `/ready`: HTTP 200
- `/health/db`: HTTP 200
- Database: connected
- Migration status: current
- Current and repository revision: `d1f5a8e7c2b4`
- Schema difference count: 0
- State error count: 0
- OpenAPI: HTTP 200

The production backend is not tied to a live migration execution and has no
schema difference. No migration was run.

The staging host `https://qubira-staging-api.onrender.com` was not reachable
before or during monitoring (timeout/no deployment response). Render CLI/API
credentials were not available locally, and the Render dashboard could not be
opened by the integrated browser. Therefore:

- Render service deployment history was not available;
- connected repository/branch/commit could not be independently confirmed;
- no staging deployment was triggered;
- no staging service startup log was captured;
- no production deploy was triggered.

The release push did not produce an observed staging deployment. The exact
reason remains external to GitHub evidence: likely no Render staging service,
no staging repository/branch connection, or no staging auto-deploy setting.
The production Render service remains live and healthy.

## Neon

Authenticated Neon read-only inspection found:

| Project | Project ID | Branch | State |
|---|---|---|---|
| Qubira synthetic staging | `wispy-field-11678505` | `qubira-staging` (`br-winter-recipe-bdarkwvr`) | ready |
| Protected staging | `wild-poetry-63169765` | only `production` | archived |
| Production SkillBattle | `green-cake-01021519` | `production` (`br-dry-breeze-axnhl4r0`) | ready |

The production project also contains `qubira-staging`
(`br-proud-credit-axdl690j`) and a `qubira-staging-backup-20261212` branch.
No Neon write, migration, role creation, branch reset, snapshot restore, or
database operation was performed.

Staging migration prerequisites remain unverified live:

- exact protected staging project/branch identity and Environment variables;
- restorable snapshot evidence;
- dedicated least-privilege roles;
- staging API/worker environment;
- separate migration approval;
- private fixture storage and reviewer gate.

## Frontend website checks

Verified:

- public homepage loads;
- login and registration pages load;
- public FAQ/privacy/terms pages load;
- frontend-to-backend `/api/health` proxy works;
- unauthenticated `/api/v1/auth/me` returns 401;
- OpenAPI and backend health are available;
- protected Preview is Vercel-controlled.

Not verifiable without authorized test identities or deployment access:

- Neon/legacy account login;
- registration account creation;
- account-role resolution;
- dashboard and role-specific redirects;
- Coding Practice submission;
- Battle matchmaking;
- XP and leaderboard mutations;
- protected Preview route rendering.

Synthetic and isolated tests remain the authorized mechanism for these flows.
No submitted code was executed directly on the API host.

## Remaining blockers

1. GitHub `qubira-legacy-fixture` independent reviewers and private storage
   secrets are not configured.
2. Staging preflight/migration GitHub Environments and Neon identities are not
   fully approved.
3. Render staging service identity, repository connection, auto-deploy setting,
   and logs could not be verified through an authenticated Render CLI/API.
4. Production Render deployment and database migration require separate approval.
5. Public `/about`, `/support`, sitemap, and robots behavior may require a
   separately approved production frontend deployment.
6. Cloudflare `Workers Builds: qubira` remains an external authentication failure.
7. Vercel Preview protection requires authenticated access for login/dashboards.

## Regression evidence

The local frontend focused suite passed 36/36 tests after dependency restoration.
The Next.js production build passed with the verified backend and auth
configuration.
Git diff/secret checks passed before publication.
The live production backend remained healthy through every repair pass.
