# Qubira staging database and Render configuration

This guide prepares an isolated staging deployment without changing the live `production` Neon branch or the `skillbattle-backend` Render service.

## Proposed staging topology (not verified as deployed)

| Component | Staging target |
|---|---|
| Neon project | Expected project: SkillBattle; live project not verified |
| Neon branch | Intended name: `qubira-staging`; branch ID and parent not verified |
| Database | Expected name: `neondb`; live database not verified |
| Role | Intended migration role: `neondb_owner`; live role not verified |
| API | `qubira-staging-api` |
| Worker | `qubira-placement-worker-staging` |
| Worker command | `python -m app.workers.placement_job_worker` |

The Render blueprint is [render.staging.yaml](../render.staging.yaml). Its presence in Git does not prove that the branch or services exist in Neon or Render. The currently identified Render service is the production `skillbattle-backend`; no separate staging service or connected Blueprint has been verified. Do not repoint that service, connect a new Blueprint, or create duplicate services as part of this procedure.

The staging API blueprint uses `/ready` as its Render health check. `/health`
is process liveness only; `/ready` checks database/schema compatibility and
returns unavailable until the database is at the repository migration head.
After the separately approved migration, verify `/health/db` reports
`connection_ready: true` and `migration_status: "current"` before routing
staging traffic. The configured placement background worker is not the coding
execution worker. `EXECUTION_PROVIDER=remote_worker` additionally requires a
separate private HTTPS Docker execution service, matching `EXECUTION_WORKER_URL`
and `EXECUTION_WORKER_TOKEN`, and successful per-language health checks as
described in [CODING_EXECUTION_WORKER.md](./CODING_EXECUTION_WORKER.md). The
current staging blueprint does not provide that compiler worker; preserve the
API's fail-closed behavior until it is independently provisioned and tested.

## Connection semantics derived from the application

- `DATABASE_URL` feeds the synchronous SQLAlchemy engine and startup/readiness code. It accepts a normal SQLAlchemy PostgreSQL URL and is converted to the psycopg dialect by the application.
- `ASYNC_DATABASE_URL` feeds the FastAPI and worker async engine. Use `postgresql+asyncpg://...`; the application normalizes plain `postgresql://` values, but supplying the async dialect directly avoids ambiguity.
- `MIGRATION_DATABASE_URL` is used only by [alembic/env.py](../backend/alembic/env.py) and the one-off migration runner. It must be a direct, unpooled Neon URL. The migration guard rejects a `-pooler` host and requires a dedicated `NullPool` migration connection.
- Do not configure `MIGRATION_DATABASE_URL`, `NEON_API_KEY`, or `STAGING_MIGRATION_APPROVED` on API or worker services. Supply migration credentials only to an isolated, explicitly authorized one-off runner.
- `sslmode=require` is converted to the asyncpg `ssl=require` parameter by `normalize_async_database_url` in [config.py](../backend/app/core/config.py).
- The API and worker must receive the same environment-specific `DATABASE_URL` and `ASYNC_DATABASE_URL` values. Supply the direct migration URL only to an isolated one-off migration shell/job.

Use [backend/.env.staging.example](../backend/.env.staging.example) as the placeholder checklist. It contains no credentials or hostnames.

## Render setup status

The staging blueprint is a local configuration reference only. The confirmed
production service is on the Free plan, deploys `main`, uses the `backend`
root, has automatic deployment enabled, and has no pre-deploy command. The
local production blueprint now proposes `autoDeploy: false`; this file change
does not update the live Render service. Render Free does not provide the
required pre-deploy migration hook. No active staging
service, connected Blueprint, or staging health-check URL was identified.

Do not create a second service or change the existing production service to
point at staging. A separate staging service can be considered only through a
separately approved infrastructure change. Until one exists, post-migration
HTTP smoke tests against a staging deployment cannot be completed.

For the existing production service, retain its current service identity and
branch. The repository manifest's intended settings are:

| Dashboard setting | Repository value / action |
|---|---|
| Root directory | `backend` |
| Runtime | Python `3.11.9` (the tested manifest target; reconcile with the dashboard before a later rollout) |
| Build command | `python --version && python -c "from pathlib import Path; print('Psycopg requirement:', next(line for line in Path('requirements.txt').read_text().splitlines() if line.startswith('psycopg')))" && pip install --upgrade pip setuptools wheel && pip install --no-cache-dir -r requirements.txt` |
| Start command | `exec uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health-check path | `/health` |
| Automatic deploy | Proposed `false` in the local production blueprint; the live dashboard remains unchanged and must be verified separately |
| Pre-deploy migration | Not supported on the confirmed Free plan; keep migrations in the separately approved one-off workflow |

The manifest calls the API service `skillbattle-api`, while the confirmed
dashboard service is `skillbattle-backend`; the manifest is not evidence that
the dashboard is Blueprint-managed. Keep `DATABASE_URL`,
`ASYNC_DATABASE_URL`, `SECRET_KEY`, authentication settings, and execution
worker settings in the Render dashboard as required by the deployed app. Do
not add `MIGRATION_DATABASE_URL`, `NEON_API_KEY`, or
`STAGING_MIGRATION_APPROVED` to the long-running API or worker.

The production manifest names these API settings (names only): `PYTHON_VERSION`,
`ENVIRONMENT`, `EXECUTION_PROVIDER`, `EXECUTION_WORKER_URL`,
`EXECUTION_WORKER_TOKEN`, `SECRET_KEY`, `CLERK_SECRET_KEY`, `CLERK_JWT_KEY`,
`CLERK_ISSUER_URL`, `CLERK_JWKS_URL`, `CLERK_AUDIENCE`,
`CLERK_ALLOWED_PARTIES`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`,
`DATABASE_URL`, `JSEARCH_API_KEY`, `JSEARCH_COUNTRIES`, `AI_PROVIDER`,
`OLLAMA_URL`, `OLLAMA_MODEL`, `OPENAI_API_KEY`, `OPENAI_MODEL`,
`PLATFORM_ADMIN_EMAIL`, `PLATFORM_ADMIN_PASSWORD`, `PLATFORM_ADMIN_USERNAME`,
`ALLOWED_ORIGINS`, and `DEBUG`. The active dashboard's exact variable set was
not inspected; the previous deployment logs reported Python `3.14.3`, whereas
the repository manifest and the staging workflow target `3.11.9`. Reconcile
the runtime in Render before any later rollout; this task did not change it.

## Migration safety procedure

The placement migration is the legacy Alembic revision
`f9a1b2c3d4e5`, directly after `d1f5a8e7c2b4`. The normal API and worker
must not run migrations at startup. Do not place migration approval or the
Neon API key in either long-running service.

The separate fresh-install epoch uses
`backend/alembic_epoch/versions/a61d4e8c2f90_reconcile_placement_schema.py`,
which descends only from epoch baseline `094cdd2eab54`. It does not replace,
merge with, or establish provenance for the legacy migration history. Do not
select the epoch lineage for an existing legacy database.

Run the following only in an isolated one-off staging shell/job for the
read-only preflight. Supply the staging `DATABASE_URL`, direct
`MIGRATION_DATABASE_URL`, and `NEON_API_KEY` privately through the environment
or secret manager; never put credentials in command history. The
`.env.staging.example` file is a placeholder and is not loaded automatically.

```powershell
Set-Location backend
$env:ENVIRONMENT = "staging"
$env:EXPECTED_NEON_PROJECT_ID = "<expected-project-id>"
$env:EXPECTED_NEON_BRANCH_ID = "<expected-qubira-staging-branch-id>"
$env:EXPECTED_DATABASE_NAME = "neondb"
$env:EXPECTED_DATABASE_ROLE = "neondb_owner"
$env:EXPECTED_CURRENT_MIGRATION_REVISION = "d1f5a8e7c2b4"
$env:TARGET_MIGRATION_REVISION = "f9a1b2c3d4e5"
$env:STAGING_MIGRATION_APPROVED = "false"

# Set these three values privately in the shell or approved secret manager.
# Do not paste them into ChatGPT/Codex output or commit them.
$env:DATABASE_URL = "<staging-application-database-url>"
$env:ASYNC_DATABASE_URL = "<staging-async-database-url-if-required-by-the-shell>"
$env:MIGRATION_DATABASE_URL = "<staging-direct-unpooled-migration-url>"
$env:NEON_API_KEY = "<staging-read-identity-api-key>"

python run_migrations.py --staging-preflight

# Clear every one-off value after the preflight, including secrets.
Remove-Item Env:ENVIRONMENT, Env:EXPECTED_NEON_PROJECT_ID, Env:EXPECTED_NEON_BRANCH_ID, Env:EXPECTED_DATABASE_NAME, Env:EXPECTED_DATABASE_ROLE, Env:EXPECTED_CURRENT_MIGRATION_REVISION, Env:TARGET_MIGRATION_REVISION, Env:EXPECTED_MIGRATION_REVISION, Env:STAGING_MIGRATION_APPROVED, Env:DATABASE_URL, Env:ASYNC_DATABASE_URL, Env:MIGRATION_DATABASE_URL, Env:NEON_API_KEY -ErrorAction SilentlyContinue
```

### Revision variable contract

- `EXPECTED_CURRENT_MIGRATION_REVISION` is the expected revision already
  recorded in the staging database. Phase 12 documented
  `d1f5a8e7c2b4` as a historical expectation, but did not verify the live
  revision. A future preflight must compare the connected database's actual
  revision with this value; it must not infer current state from this report.
- `TARGET_MIGRATION_REVISION` is the intended migration graph target and must
  be `f9a1b2c3d4e5`. The local graph check verifies it exists, is the sole
  legacy head, and is the direct child of the expected current revision before
  any Neon API or database access.
- The legacy `EXPECTED_MIGRATION_REVISION` name is rejected whenever it has a
  non-empty value. It is ambiguous because earlier code treated it as the
  target while the Phase 12 report used the value as the expected current
  revision. It must not be silently mapped to either new variable.

`ASYNC_DATABASE_URL` is not needed by the one-off preflight itself, but it is
shown for completeness when the same shell is also used to inspect staging
application configuration. It must identify the staging branch only. The
preflight migration connection is always the separate direct
`MIGRATION_DATABASE_URL`.

The read-only preflight requires all of the following before it connects:

- `ENVIRONMENT=staging`, the expected Neon project and branch IDs, database
  name/role, and exact migration target.
- A Neon API identity check confirming the branch is named
  `qubira-staging`, is ready and non-default, and that the configured direct
  host is its unique read-write endpoint.
- A direct, unpooled PostgreSQL URL whose connected database and role match
  the expected identity.
- The actual current revision must equal
  `EXPECTED_CURRENT_MIGRATION_REVISION`; the repository graph must have the
  single target head `TARGET_MIGRATION_REVISION=f9a1b2c3d4e5`, expected legacy
  question columns, and no existing placement tables or provenance columns.
- A read-only count of legacy question types grouped by active and validation
  state, plus a static check that the target `upgrade()` contains no drop,
  truncate, or delete operation. The report also identifies destructive
  operations in `downgrade()`; the current downgrade drops placement tables,
  indexes, and added question columns.

Review the non-secret JSON preflight report and stop until an authorized
change-control approval is recorded. A successful preflight is read-only and
does not authorize execution.

### Staging execution (separate manual approval)

The only execution path documented here is for the verified, non-default
`qubira-staging` branch. It is not a production migration path and must never
be run against the production branch. Before execution, create or confirm an
approved, restorable snapshot for the staging branch; the migration runner does
not create backups or implement rollback. The migration downgrade drops the
new placement tables and question columns, so do not use it as an automatic
rollback.

After reviewing a successful preflight and receiving separate operator
approval, use a one-off staging shell/job. Re-supply the staging-only settings
privately as described above, set `STAGING_MIGRATION_APPROVED` to `true`, and
run:

```powershell
$env:STAGING_MIGRATION_APPROVED = "true"
python run_migrations.py --staging-execute
```

The runner rechecks the Neon project, branch and direct endpoint, checks the
expected `d1f5a8e7c2b4` revision and migration contract, and requires the
read-only preflight to match exactly 44 reviewed differences (3 tables, 17
columns, 23 indexes, and 1 foreign key) with no migration conflicts. It then
acquires the PostgreSQL migration lock and applies only `f9a1b2c3d4e5`.
Postflight requires zero model-schema differences and verifies the 23 indexes,
the required foreign key, question counts, a server-side fingerprint of all
pre-existing question fields, and backfilled question statuses. The fingerprint
is never included in the report. Pause staging API/worker writes during the
migration; the advisory lock coordinates migration runners but does not stop
application writes. Proceed with the
staging application rollout only if it exits successfully and reports
`migration_verified`; then verify `/health/db` reports `connection_ready: true`
and `migration_status: "current"`. On any failure, stop and investigate; do not
stamp a revision, disable startup checks, downgrade, or blindly retry.

## GitHub Actions staging migration workflow

[staging-database-migration.yml](../.github/workflows/staging-database-migration.yml)
is manual-only (`workflow_dispatch`) and serializes runs. It first runs the
focused migration, API health, Coding Practice, execution-provider, submission,
and XP tests against disposable local SQLite and PostgreSQL. It then requires
explicit staging-target and backup attestations, runs the read-only staging
preflight, and waits for the protected execution Environment before invoking
the existing migration coordinator. There is no push-triggered migration and
no deployment step.

Configure these GitHub Environments before any workflow run:

| Environment | Required configuration |
|---|---|
| `qubira-staging-preflight` | Set `QUBIRA_STAGING_PREFLIGHT_GUARD=enabled`; set variables `QUBIRA_STAGING_NEON_PROJECT_ID`, `QUBIRA_STAGING_NEON_BRANCH_ID`, `QUBIRA_STAGING_DATABASE_NAME`, and `QUBIRA_STAGING_PREFLIGHT_DATABASE_ROLE`; set secrets `QUBIRA_STAGING_NEON_API_KEY` and `QUBIRA_STAGING_PREFLIGHT_DATABASE_URL`. Use a read-only database role and direct, unpooled endpoint. |
| `qubira-staging-migration` | Configure required reviewers, enable prevent-self-review, disallow administrator bypass, and restrict deployment branches to `main`; set `QUBIRA_STAGING_EXECUTION_APPROVAL_GUARD=enabled`; set the same project, branch, and database-name variables plus `QUBIRA_STAGING_MIGRATION_DATABASE_ROLE`; set secrets `QUBIRA_STAGING_NEON_API_KEY` and `QUBIRA_STAGING_MIGRATION_DATABASE_URL`. Use a staging-only migration role and direct, unpooled endpoint. |

GitHub creates an Environment automatically if a workflow references a missing
one, and a YAML `environment:` declaration does not configure reviewers by
itself. The guard variables make an unconfigured Environment fail closed, but
they do not prove that reviewers are configured. Before staging database
access, the workflow reads the migration Environment's GitHub API metadata and
requires at least one reviewer, prevent-self-review, and disabled administrator
bypass. It repeats that check in the migration job before injecting migration
credentials. A missing Environment or missing protection rule therefore stops
execution even if a guard variable was accidentally set. An administrator
must configure and verify the Environment protection rules in repository
settings before enabling the guard. The workflow pins
`EXPECTED_CURRENT_MIGRATION_REVISION` to
`d1f5a8e7c2b4` and `TARGET_MIGRATION_REVISION` to `f9a1b2c3d4e5`.

The workflow input `backup_snapshot_reference` is a non-secret identifier or
change record; `backup_restorable_verified` is an operator attestation. The
workflow does not query Neon snapshot metadata. The operator and protected
reviewer must verify the snapshot exists, belongs to the exact staging branch,
and is restorable before approval. A non-empty reference or checked input is
not independent proof of a backup.

After migration, the existing coordinator verifies the target revision,
schema, indexes, foreign key, question counts, legacy question-data
fingerprint, and provenance backfills. The validation job exercises API startup
and health, catalogue/detail, submission persistence, XP, and compiler
unavailability against disposable test data. Live staging HTTP checks remain
blocked until an already-approved staging API endpoint is identified; the
workflow does not create or deploy one.

### Backup and recovery checklist

1. Before dispatch, verify the project and non-default `qubira-staging` branch
   in Neon and locate a restorable snapshot for that exact branch. Record its
   non-secret reference and capture the current revision and question counts
   in the change record.
2. Verify restorability using the approved Neon console/API process. Where
   policy permits, restore to a separate disposable branch and confirm its
   identity and readability. Do not restore over or reset the staging branch
   merely to test a snapshot.
3. Quiesce staging application and worker writes, wait for in-flight work to
   finish, then dispatch the workflow with the target and backup attestations.
   The workflow preflight must show exactly the reviewed 44 differences before
   the execution Environment approval is granted.
4. On any failure, stop. Preserve the sanitized logs and preflight output;
   do not stamp, downgrade, or automatically retry. Re-run read-only
   inspection only after independently verifying the branch. If a partial or
   unexpected schema state is present, require a reviewed forward repair.
5. Recover by restoring the verified snapshot to a separate recovery branch,
   verifying its identity/revision/data, and obtaining explicit approval before
   any application cutover. Restoring a snapshot can discard later writes; do
   not overwrite the original branch automatically.
6. Roll back application code only to an artifact explicitly validated against
   the migrated schema. Do not use the migration downgrade as application
   rollback; it drops the added question columns and placement tables.

### Branch-based recovery rehearsal when native snapshots are unavailable

This is a documented fallback, not an executed recovery test. Once an
independently approved staging branch and recovery window exist, create a
separate disposable branch from the verified staging branch, record both
branch identities and revisions, and validate connectivity, schema revision,
question counts, and representative data fingerprints on the disposable
branch. Do not redirect application traffic or write to the source branch
during the rehearsal.

A branch copy can exercise identity checks, read access, and a controlled
cutover procedure, but it does not prove that a native snapshot or
point-in-time restore is available or restorable. It may also inherit the source
branch's current state rather than a separately selected recovery point.
Therefore it must not be represented as snapshot evidence or used to satisfy
`backup_restorable_verified` without an approved, independent recovery
procedure. If the required backup evidence cannot be established, retain the
existing migration approval block and do not dispatch the migration.

Keep migration execution separate from API and worker startup. The Render API
start command is Uvicorn-only; do not add migration execution to every
application start. The current production manifest names its API service
`skillbattle-api`, while the supplied deployment logs identify
`skillbattle-backend`; verify the Render service-to-blueprint mapping before
relying on a manifest for rollout.

### Disposable PostgreSQL test

Before staging execution, configure `QUBIRA_TEST_POSTGRESQL_URL` to a
disposable loopback PostgreSQL database whose name begins `qubira_test_`, then
run from `backend`:

```powershell
python -m pytest tests/migration_infrastructure/test_placement_migration_postgresql.py -q
```

This test executes the actual placement migration artifact and its downgrade
against PostgreSQL, checking preservation of synthetic legacy question data,
type/status backfills, and creation/removal of placement objects. It does not
connect to Neon.

The general pytest database harness ignores ambient `DATABASE_URL` and
`ASYNC_DATABASE_URL` values and creates temporary SQLite by default. An
explicit disposable test database may be selected with
`QUBIRA_TEST_DATABASE_URL` and, if needed,
`QUBIRA_TEST_ASYNC_DATABASE_URL`; the harness applies its loopback/disposable
target checks. Never use staging or production credentials for these values.

### Rollback limitations and production protections

The migration's `downgrade()` drops placement tables and all added question
provenance columns; any data written to those structures after upgrade would
be lost. Do not use downgrade as an automatic rollback. Stop writes and use a
separately reviewed recovery plan/snapshot appropriate to the staging branch.

The staging path rejects the default/production branch, any branch not named
`qubira-staging`, pooled endpoints, unexpected project/branch/database/role
identities, and any revision other than the reviewed predecessor. It refuses
legacy migration if epoch-control objects exist and never invokes the epoch
lineage. The existing generic runner remains restricted to SQLite and the
explicit disposable PostgreSQL test mode. Never use `create_all()`, stamp
revisions, reset/truncate the branch, activate production epoch migrations,
or run this command against production.

## Current verification status

This Step 27 update is based on local repository and disposable loopback test
evidence only. No Neon, Render, or GitHub connection was made; remote-resource
observations in earlier versions of this document are historical and were not
reverified here.

- Configuration and workflow source audit: completed locally. No staging or
  production resource was changed, and no migration was executed externally.
- The earlier claim that a synthetic `d1f5a8e7c2b4` baseline had been replayed
  successfully is withdrawn. The former rehearsal applied the separate epoch
  baseline and then manually inserted `d1f5a8e7c2b4` into `alembic_version`;
  it did not construct a genuine legacy database.
- A genuine replay from an empty disposable PostgreSQL 18.6 database fails at
  the legacy root revision because `refresh_tokens` references the absent
  `users` table. The transaction rolls back without leaving tables or a
  revision row. No reviewed source-schema profile is available to construct
  the required legacy starting state.
- The local PostgreSQL 18.6/Python 3.11.9 compatibility selection passed
  **166 tests**. The PostgreSQL practice-submission and XP selection passed
  **11 tests**. The PostgreSQL coordinator selection passed **11 tests twice
  consecutively** against the same disposable database. These results do not
  validate a d1-to-f9 migration.
- The separate epoch fresh-install test failed with a **44-object schema
  mismatch**, including placement-schema differences. This failure is
  independent of the legacy history; the histories must remain separate.
- The PostgreSQL compatibility workflow is configured for disposable
  PostgreSQL 16 and 18.6 services and is manual-only. PostgreSQL 16 has not
  been run; no GitHub Actions workflow was triggered.
- Repository manifests set production API and worker `autoDeploy: true` and
  staging API and worker `autoDeploy: false`. These are repository settings,
  not verification of the deployed Render configuration. The staging
  migration workflow is manual and has separate preflight and migration
  Environment gates; remote Environment protections were not reverified.
- No complete d1-to-f9 rehearsal, 44-difference reconciliation, data
  preservation/idempotency proof, or branch-based recovery rehearsal is
  claimed. The branch-based procedure above is documentation only.
