# Qubira PostgreSQL release procedure

## Status and scope

This is the proposed database-first sequence for a later, separately approved
release. It does not authorize or execute a migration, Render deployment, or
database change. The local `render.yaml` now proposes `autoDeploy: false` for
the production API and worker; the live Render settings were not changed or
re-verified.

The API and worker start commands must remain application-only. They must not
run Alembic, `create_all()`, or automatic schema repair at startup. Run
migrations only through the existing guarded coordinator in a separate,
explicitly authorized one-off process.

## Select the database lineage before validation

Do not treat the two migration histories as interchangeable.

| Database state | Allowed validation path |
|---|---|
| Empty PostgreSQL database | Epoch baseline `094cdd2eab54`, followed by forward-only epoch reconciliation `a61d4e8c2f90`. Use the coordinated runner and epoch readiness mode. |
| Existing legacy database at `d1f5a8e7c2b4` | Legacy migration `f9a1b2c3d4e5` only after a genuine, independently reviewed schema fixture is available and the actual database revision and schema are verified. |
| Unknown, mixed, partial, or unverified state | Stop. Do not stamp a revision, call `create_all()`, select an alternate lineage, or retry blindly. |

The fresh epoch path is not a reconstruction of the legacy baseline. The
legacy upgrade remains blocked until its schema provenance is established.

## Release gates

1. **Verify the target and change set.** Confirm the intended application
   commit, database identity, database role, current revision, target revision,
   and migration lineage using approved read-only access. Keep credentials out
   of command history, reports, and CI logs.
2. **Validate in disposable PostgreSQL.** Use synthetic records only. Run the
   relevant PostgreSQL 16 and 18.6 workflow jobs. For an epoch install, require
   the expected revision, zero schema differences, application startup,
   database readiness, preservation, and an idempotent second invocation. For
   a legacy upgrade, require an authentic reviewed source fixture, the
   expected source revision, only allowlisted schema changes, preserved
   records, and a no-op repeat.
3. **Prove recovery before approval.** Obtain a separately approved,
   restorable recovery point and rehearse its restoration on a disposable
   target. A branch copy is not by itself proof of a restorable snapshot.
   Never use a migration downgrade as the rollback plan.
4. **Run a read-only preflight.** Confirm that database identity and lineage
   still match the approved plan, that there are no unexpected schema
   differences, and that the migration will use a direct PostgreSQL
   connection. Stop on any mismatch.
5. **Apply the database change separately.** After independent approval,
   invoke only the guarded migration coordinator with a database-specific
   role. Do not put migration credentials or approval variables on the
   long-running API or worker. Do not enable automatic production migrations.
6. **Verify before deploying application code.** Confirm the exact recorded
   revision, schema comparison, database readiness, and relevant API/backend
   contract tests. Keep writes paused when the migration's operational plan
   requires it.
7. **Deploy manually in dependency order.** First verify the actual Render
   service, branch, runtime, environment, and automatic-deploy state. Then
   deploy the API manually and verify health/readiness and API contracts;
   deploy the worker only after the API and database are healthy. Deploy the
   frontend only after its backend response contract is confirmed. Do not
   proceed while the legacy source schema or deployed Render configuration is
   unverified.
8. **Recover by restoration, not downgrade.** If the application or migration
   fails, stop further deployments and follow the independently approved
   restore procedure for the verified recovery point. Preserve logs and
   evidence without exposing credentials.

## Legacy schema-only fixture utility

`backend/scripts/legacy_schema_fixture.py` is prepared for separately
authorized use; it was not run against an external database during this
repair. It requires an explicitly matched source host, port, database, and
role, sets the source transaction read-only, verifies revision
`d1f5a8e7c2b4`, and writes only a schema dump plus provenance outside the
repository. It suppresses ownership, grants, comments, and credential-like
defaults; it fingerprints the schema and records the revision separately.

After separate authorization and identity verification, capture with the
source URL supplied privately in `QUBIRA_LEGACY_SOURCE_DATABASE_URL`:

```powershell
python scripts\legacy_schema_fixture.py capture `
  --expected-source-host "<verified-host>" `
  --expected-source-port 5432 `
  --expected-source-database "<verified-database>" `
  --expected-source-user "<read-only-role>" `
  --output-dir "<absolute-path-outside-repository>"
```

For a restore rehearsal, set `ENVIRONMENT=test`,
`QUBIRA_TEST_MODE=1`, and `QUBIRA_TEST_POSTGRESQL_URL` to an explicitly
disposable loopback `qubira_test_` database. Supply the provenance digest
through a separately reviewed, out-of-band channel:

```powershell
python scripts\legacy_schema_fixture.py restore `
  --fixture-dir "<verified-fixture-directory>" `
  --expected-provenance-sha256 "<reviewed-provenance-digest>" `
  --expected-target-host "127.0.0.1" `
  --expected-target-port 5432 `
  --expected-target-database "qubira_test_<unique-suffix>" `
  --expected-target-user "<disposable-test-role>"
```

Restore refuses non-empty or non-loopback targets. It verifies the restored
schema fingerprint before restoring only the verified revision metadata; it
does not add application records or execute the legacy migration. Independently
review the fixture, seed synthetic preservation records, and run the
coordinated legacy-upgrade harness as a separate validation. The CI
legacy-upgrade prerequisite remains blocked until such a fixture is supplied
and reviewed.

## Required tests for future schema changes

Every migration change must keep independent coverage for:

- Legacy database upgrades, when an authentic legacy fixture is available.
- Empty epoch database initialization and epoch schema reconciliation.
- PostgreSQL advisory-lock ownership, lineage refusal, and failure recovery.
- Schema-difference allowlists, record preservation, and repeat no-op behavior.
- Application startup and readiness with the target database revision.
- Authentication response contracts, including unresolved and conflicting
  role metadata.
- Coding submission, XP ledger, question, and Battle persistence.
- Rollback/recovery instructions that do not rely on destructive downgrades.

PostgreSQL 16 and 18.6 CI jobs use disposable local service containers and
manual workflow dispatch only. A blocked or skipped legacy fixture check is
not a passing legacy-upgrade result. No staging or production credentials are
required by this validation workflow.
