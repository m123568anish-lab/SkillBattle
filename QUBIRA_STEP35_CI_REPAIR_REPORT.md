# Qubira Step 35 CI Repair Report

## Summary

The PostgreSQL application-test URL selection failure is repaired in the
isolated local branch `release/qubira-step35-ci-repair`. The compatibility
workflows now separate application initialization from the dedicated
PostgreSQL migration harness. A protected private-fixture acceptance workflow
and validator are prepared, but the legacy acceptance itself remains blocked
until its GitHub Environment, private fixture storage, and repository check
rules are configured.

No push, merge, production deployment, external database change, live
migration, or private-fixture publication was performed.

## Baseline and local commit

- Published Step 34 candidate: `9d44e9ce530c410125f626a4db461e799771fb52`
- Fetched `origin/release/qubira-coding-staging`: still at that candidate.
- Repair branch: `release/qubira-step35-ci-repair`
- Code repair commit: `a66cacb89813afd86f017831e2769295d78948f9`
- The pre-existing isolated worktree was clean at the candidate before repair;
  unrelated changes in the primary worktree were left untouched.

## Confirmed CI root cause and changes

The GitHub Actions failure was caused by PostgreSQL jobs setting
`DATABASE_TYPE=postgresql` without explicitly selecting both test database
URLs. The database-isolation helper rejects that ambiguous configuration.
The session-scoped autouse fixture initializes `TEST_DATABASE_URL`, so
pointing it at the migration rehearsal database would also contaminate that
database before its schema assertions.

Changes made:

- PostgreSQL application-test jobs now set
  `QUBIRA_TEST_DATABASE_URL` to
  `postgresql+psycopg://.../qubira_test_application` and
  `QUBIRA_TEST_ASYNC_DATABASE_URL` to
  `postgresql+asyncpg://.../qubira_test_application`.
- Those jobs create the disposable application database explicitly. The
  dedicated harness remains on the distinct
  `QUBIRA_TEST_POSTGRESQL_URL` database `qubira_test_staging`.
- Migration-coordination tests intentionally retain SQLite as their
  application test database because existing isolation tests assert the
  temporary-SQLite behavior. Their PostgreSQL migration harness stays
  independently configured; no unused application PostgreSQL database is
  created for that job.
- The staging workflow likewise separates SQLite application regressions from
  its PostgreSQL harness and uses a distinct PostgreSQL application database
  for the PostgreSQL persistence tests.
- `backend/tests/conftest.py` and
  `backend/tests/database_isolation_support.py` were not weakened or changed.
- PostgreSQL 16.16 and 18.6 workflow coverage is retained.

## Protected legacy fixture acceptance

The unconditional failing prerequisite was replaced by a reusable,
fail-closed acceptance workflow. It is called for the protected release
branch and by the staging workflow; staging preflight depends on acceptance.
The caller conditions do not include pull-request refs.

The workflow requires the `qubira-legacy-fixture` GitHub Environment to have
required reviewers, prevent self-review, administrator bypass disabled, and
deployment branch policies limited to `main` and
`release/qubira-coding-staging`. It downloads only `schema.sql` and
`provenance.json` from private HTTPS storage after that Environment gate,
checks the independently pinned digests, does not print file contents, and
removes the runner-temporary fixture in an always-run cleanup step.

The schema and provenance/evidence digests are pinned respectively to:

- `cc335f8bcb2f9257830e0512459b0017f6a70417df077256847cf9bb2a565adb`
- `64caa6922b1557c949e2a27781628a79c82166534ee7483a0bf7d3529e61aad8`

The validator requires legacy revision `d1f5a8e7c2b4`, target
`f9a1b2c3d4e5`, and a loopback disposable database matching the verified
fixture version. It requires exactly 44 reviewed schema changes, runs the
guarded migration coordinator, checks zero schema differences afterward,
preserves a synthetic question row, and repeats the migration to verify
idempotency.

**Acceptance was not run and is not reported as passing.** The GitHub
Environment currently returns 404, and no private fixture was available to
the local run. Configure the Environment, its read-only fixture URL/token
secrets, the private fixture objects, and repository required-check rules
before release approval. The repository rules must require this acceptance
check independently; workflow YAML cannot create those rules. The
acceptance gate remains blocking until those external prerequisites exist.

## PostgreSQL and regression validation

Local PostgreSQL 18.6 was available and was run in disposable temporary
clusters. PostgreSQL-specific results:

| Validation | Result |
|---|---:|
| Fresh epoch installation and repeat no-op | 1 passed |
| Epoch schema reconciliation | 1 passed |
| Migration coordination job suite (SQLite app, PostgreSQL harness) | 108 passed |
| Submission/XP and Coding/Battle compatibility | 67 passed |

Focused checks not represented as PostgreSQL matrix runs:

| Validation | Result |
|---|---:|
| Authentication response contract tests | 30 passed |
| Final fixture/isolation/auth focused regression set | 52 passed |
| Python compile check for changed scripts/tests | Passed |
| Workflow YAML and explicit database/gate assertions | Passed |
| `git diff --check` | Passed |

An explicit environment-selection probe confirmed the synchronous and
asynchronous PostgreSQL drivers resolve to the separate
`qubira_test_application` database.

PostgreSQL 16.16 was not installed locally, so its matrix execution remains
for GitHub Actions. The private legacy migration acceptance could not be
validated locally without the approved fixture. GitHub Actions was not
re-run because no push was made.

## Cloudflare and Vercel

- The failed Cloudflare result was an external GitHub check from the
  `cloudflare-workers-and-pages` integration, not a workflow in this
  repository. Its result says “Preview creation failed: Authentication
  error” and links to a Cloudflare `production` build for service `qubira`.
- No Cloudflare configuration was found in the repository. The available
  evidence does not establish whether Cloudflare hosts a required production
  component or duplicates another service, and does not distinguish missing
  from invalid/expired credentials. No Cloudflare resources, credentials, or
  DNS were changed.
- The Vercel preview deployment/check was successful. Preview routes
  redirected to Vercel's deployment-protection login; this is not Qubira's
  application login. The public `skillbattle.vercel.app` root was accessible,
  while `/faq`, `/privacy`, and `/support` returned 404. No Vercel protection
  was removed.

## Remaining blockers and readiness

- Configure the protected legacy Environment and private fixture storage.
- Configure repository branch/ruleset checks to require legacy acceptance
  before release approval; no such required check was returned by the
  inspected repository settings.
- Run the PostgreSQL 16.16 jobs and the protected legacy acceptance in
  GitHub Actions after the protected configuration is in place.
- Diagnose the external Cloudflare authentication error with an authorized
  maintainer; local repository configuration cannot establish whether the
  credential is absent or invalid.
- Review the 404 public informational routes if those routes are expected to
  be part of the current Vercel deployment.

The repair commit is a direct descendant of the fetched release candidate,
so the branch is **graph-ready for a fast-forward update** if the remote is
unchanged. This is not a claim that CI/release approval is ready: the
protected legacy acceptance prerequisites remain unconfigured. No push was
performed.
