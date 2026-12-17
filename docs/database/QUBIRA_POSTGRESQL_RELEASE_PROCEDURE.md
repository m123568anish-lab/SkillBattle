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
  --expected-schema-sha256 "<reviewed-schema-dump-digest>" `
  --expected-target-host "127.0.0.1" `
  --expected-target-port 5432 `
  --expected-target-database "qubira_test_<unique-suffix>" `
  --expected-target-user "<disposable-test-role>"
```

Restore refuses non-empty or non-loopback targets. It verifies the restored
schema fingerprint before restoring only the verified revision metadata; it
does not add application records or execute the legacy migration. Independently
review the fixture, seed synthetic preservation records, and run the
coordinated legacy-upgrade harness as a separate validation.

The protected CI acceptance workflow downloads `schema.sql` and
`provenance.json` from private HTTPS storage; the remote `provenance.json`
object must be the original `Qubira-Step29-Source-Evidence.json` bytes, not a
generated provenance document. Neither source file is committed to this
repository or uploaded as a workflow artifact. Store the object base URL and a
read-only bearer token as `QUBIRA_LEGACY_FIXTURE_URL` and
`QUBIRA_LEGACY_FIXTURE_TOKEN` secrets in the `qubira-legacy-fixture`
Environment. The base URL must serve those exact filenames. The workflow pins
the original schema dump SHA-256
`cc335f8bcb2f9257830e0512459b0017f6a70417df077256847cf9bb2a565adb` and
original source-evidence SHA-256
`64caa6922b1557c949e2a27781628a79c82166534ee7483a0bf7d3529e61aad8`.

The original evidence observes the source project, branch, database name,
timestamp, PostgreSQL version, revision, and schema digest. It does not record
the source connection host, port, or role; do not manufacture a source
identity digest from the local test target. The workflow runs
`backend/scripts/prepare_legacy_schema_fixture.py` against an empty disposable
PostgreSQL 16.16 database. The utility checks the source hashes and revision,
restores the schema-only dump, verifies the database identity and empty data
state, and reconstructs the `public` schema manifest and fingerprint. It
copies the original evidence byte-for-byte into the generated private package
and labels source-observed and locally reconstructed metadata separately.
It prints digests only. The package digest is generated and checked within the
same run; source trust continues to come from the independently pinned source
evidence and schema hashes.

Configure that Environment with required reviewers, prevent self-review,
administrator bypass disabled, and only the `main` and
`release/qubira-coding-staging` deployment branches. The workflow validates
those protections before assigning storage credentials to a step. It restores
the prepared package into a second empty disposable PostgreSQL 16.16 database,
checks exactly 44 reviewed changes and no unexpected differences after
migration, preserves a synthetic question record, and verifies that a repeated
migration is a no-op. Fixture contents are not printed and both source and
prepared files are removed from runner temp storage in an always-run cleanup
step.

The legacy acceptance workflow is a blocking dependency of both staging
release CI and the staging migration preflight. Repository rules must also
require its check before release approval; they cannot be created or verified
by workflow YAML. Until the protected storage and Environment are configured,
legacy acceptance remains blocked and no successful legacy migration result
is claimed.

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
