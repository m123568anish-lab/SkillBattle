# Qubira Step 39 Deployment Decisions

**Prepared:** 2026-12-19
**Repository:** `m123568anish-lab/SkillBattle`
**Current published candidate:** `fa5218b3c3e3942346c4fc3b88f8721abce6ee34`
**Scope:** local architecture and safety preparation only

## Recommended solo-founder architecture

Keep the existing independent-review architecture as the preferred option.
For a one-founder repository, an authorized independent reviewer may be an
owner-designated maintainer or team reviewer outside the founder's personal
workflow. No person should be nominated merely to satisfy policy. Until that
reviewer and GitHub Environment protections exist, the existing fail-closed
legacy and staging migration gates remain mandatory.

The practical release flow is:

1. Complete compatibility and fixture acceptance on an exact commit from
   `release/qubira-coding-staging`.
2. Dispatch the staging workflow manually from that trusted release branch,
   supplying the exact 40-character SHA and snapshot attestation.
3. Require legacy acceptance, disposable PostgreSQL validation, read-only
   staging preflight, and a restorable snapshot review.
4. Require separate staging-migration Environment approval.
5. Migrate only the non-default Neon `qubira-staging` branch.
6. Verify `/health/db`, `/ready`, auth, API startup, worker startup, and
   compiler availability.
7. Obtain explicit owner approval for the production commit and separately
   update production deployment policy. Do not auto-deploy staging or migrate
   production.

The production `main` branch must remain separate from staging migration.
Render production is not expected to deploy a staging migration; Render
production already needs manual approval and external migration separation.

## Deployment sequencing repair

The staging workflow currently has a sequencing mismatch: it limits migration
preflight/execution to `main`, while staged release commits normally live on
`release/qubira-coding-staging`. The local preparation changes:

- adds a required `release_commit_sha` workflow input;
- requires dispatch on `release/qubira-coding-staging`;
- verifies `GITHUB_SHA`, the exact workflow input, checked-out `HEAD`, and the
  fetched remote release tip;
- checks out the exact approved SHA in every validation/preflight/migration
  job;
- passes the same SHA to protected legacy fixture acceptance;
- removes `main` as a trusted staging-migration ref;
- requires legacy acceptance and validation before staging preflight;
- preserves the snapshot attestation and protected Environment gates.

These are local workflow changes only. They do not activate a workflow,
configure GitHub, or perform a migration. The workflow remains manual-only and
has no production deployment step.

Before applying the workflow, configure branch protection or rulesets such
that `release/qubira-coding-staging` cannot be pushed without reviewed release
identity. The workflow also requires repository rules to require the legacy
acceptance check before release approval; workflow YAML cannot configure
branch protection or reviewers.

## Solo-founder approval options

### A. Independent reviewer: recommended

An authorized maintainer, trusted team, or organization account outside the
founder's routine approval workflow reviews migrations and release artifacts.
GitHub Environments remain protected with:

- at least one required reviewer;
- self-review prevented;
- administrator bypass disabled;
- deployment branches restricted to `main` and
  `release/qubira-coding-staging` for fixture acceptance;
- staging migration restricted to the release branch.

Tradeoff: this requires external owner governance and someone to approve.
It provides the strongest practical separation and audit trail at no paid
cost.

### B. Owner-controlled release policy: not activated

A future policy could allow the sole owner to authorize an exact SHA through
a signed release request, a protected environment, a change record, snapshot
evidence, and a unique approval token. The policy could require:

- exact GitHub SHA and release-branch tip verification;
- an immutable audit record containing operator, timestamp, target, and
  snapshot reference;
- separate preflight and execution approvals;
- a four-eyes external review for the first migration and all schema changes;
- automatic invalidation after 24 hours or when the branch/SHA changes;
- fail-closed environment metadata and database identity checks;
- no administrator bypass;
- no live migration after preflight failure.

Tradeoffs: the approver and executor may be the same person, so this is
control evidence rather than independent review. It has weaker resistance to
compromised owner credentials, but can be practical for a solo founder if
explicitly approved and audited.

This alternative is **not activated**. It must not replace independent review
until the repository owner gives explicit approval and configures
organization/repository controls for the alternative.

## Private fixture distribution

The successful Step 38 package remains local and was not published. The
original `schema.sql` and `Qubira-Step29-Source-Evidence.json` must stay outside
public Git history.

Recommended free mechanism:

1. Create a private GitHub repository owned by the repository owner.
2. Store only `schema.sql` and `provenance.json` there.
3. Create a fine-grained read-only installation/token or repository PAT with
   access limited to that repository and `contents:read`.
4. Store the object base URL and token only in the protected
   `qubira-legacy-fixture` GitHub Environment.
5. Use HTTPS downloads, reject redirects, download to `0700` runner storage,
   verify both pinned source checksums, run the disposable PostgreSQL
   preparation/restore, and delete source/prepared files in an always step.
6. Rotate the token on a reviewable cadence and revoke it when storage is
   decommissioned.

Other authorized free options are a private S3-compatible bucket or Neon
private object storage, but selection requires account/region setup and was
not performed. A public bucket, public GitHub file, package, artifact with
public download, or public gist must not be used.

No fixture upload or credential creation occurred.

## Neon staging recovery procedure

The dedicated staging project and branch identity remain **not live-verified**.
The exact project ID, branch ID, database name, and role must be supplied from
an authorized Neon owner after separate inspection. Do not infer them from
names or use production values.

Before a recovery rehearsal:

1. Verify project ownership and exact project ID.
2. Verify a non-default branch named `qubira-staging` and record its exact
   branch ID, endpoint, and parent.
3. Verify the database name and role; reject any host containing `-pooler`,
   production markers, or a default branch.
4. Identify an operator-verified, restorable snapshot reference and time.
5. Create a new recovery branch from the snapshot, not a reset of
   `qubira-staging`.
6. Record the recovery branch ID, parent, snapshot reference, and compute
   endpoint.
7. Connect with a read-only role first.
8. Capture and compare:
   - schema fingerprint;
   - question/table/column/index/foreign-key counts;
   - Alembic revision;
   - server-side fingerprints of synthetic or application data;
   - question counts and active/validated status counts.
9. Restore rehearsal only inside the recovery branch. Verify application
   read-only startup and migration preflight behavior.
10. Delete or retain the recovery branch according to owner policy; never
    repoint staging or production until identity and data checks pass.

The snapshot gate remains unchanged because no snapshot or branch
identity was live-verified. Snapshot restore proves point-in-time recovery
for a Neon recovery branch, but may not prove application data semantics,
external auth state, compiler state, or successful production traffic recovery.

## Dedicated PostgreSQL roles

[provision_staging_postgresql_roles.sql](backend/scripts/provision_staging_postgresql_roles.sql)
is a local provisioning template for:

- `qubira_staging_preflight`: `CONNECT`, schema `USAGE`, `SELECT` tables.
- `qubira_staging_migration`: staging owner membership, schema `CREATE/USAGE`,
  migration object privileges, and no database-administrator role.
- `qubira_staging_runtime`: `CONNECT`, schema `USAGE`, row DML, sequence usage,
  and function execution; no DDL.

The template contains no passwords or Neon endpoints and does not grant
`SUPERUSER`, `CREATEDB`, `CREATEROLE`, replication, or bypass-RLS privileges.
Passwords/Neon role credentials must be assigned by the owner in the approved
database secret manager.

The template was prepared for disposable local verification, not executed
against Neon. Local PostgreSQL verification must run it on a disposable database,
then verify:

- preflight can read schema/table metadata but cannot insert or alter;
- runtime can DML and sequences but cannot alter, drop, or create;
- migration can perform the approved migration shape but cannot obtain
  database-administrator privileges.

Verified locally with disposable PostgreSQL 16.16:

- preflight read succeeded and preflight INSERT was denied;
- runtime INSERT/UPDATE/DELETE succeeded and runtime DDL was denied;
- migration ALTER TABLE succeeded for an owner-role-owned disposable table.

## Cloudflare status

The failed integration is the external GitHub check
`Workers Builds: qubira`, not a repository workflow. The repository has no
Cloudflare/Wrangler configuration. The failed build does not establish that
Cloudflare serves DNS, the production frontend/API, or the Vercel Preview.

Actions:

- authorized Cloudflare maintainer reviews the `qubira` Worker build logs;
- verify whether the build account/git credential or integration token is
  missing/expired;
- verify whether any custom domain or DNS record uses the service;
- repair credentials only outside this repository if owned and authorized;
- do not delete the Worker, disable the check, or change DNS.

If no DNS or production traffic uses the Worker, it can remain non-production
technical debt. If it serves production or preview, the external integration
must be restored or explicitly replaced.

## Render activation checklist

The existing staging blueprint defines `qubira-staging-api` and
`qubira-placement-worker-staging`, but no live staging service was verified.

Required owner/external actions:

1. Create or verify the dedicated Neon staging project/branch and recovery
   snapshot.
2. Provision the three dedicated PostgreSQL roles and retrieve secrets from
   Render/GitHub environment configuration only.
3. Provision `qubira-staging-api` from `render.staging.yaml` with
   `autoDeploy: false`.
4. Set `PYTHON_VERSION=3.11.9`, `ENVIRONMENT=staging`,
   `DATABASE_READINESS_MODE=legacy`, and `DEBUG=false`.
5. Set sync/async application URLs for the exact staging branch.
6. Set a unique staging `SECRET_KEY` and staging auth base/JWKS/allowed origins.
7. Keep migration secrets and `STAGING_MIGRATION_APPROVED` absent from the API
   and placement worker.
8. Configure the placement worker only for its placement queue. It is not the
   coding compiler.
9. Provision a private HTTPS execution worker if coding execution is needed.
   Verify the URL/token and per-language health checks; preserve
   `remote_worker` fail-closed behavior if unavailable.
10. Run migration through the protected workflow only, with a verified snapshot.
11. Verify process startup, `/health`, `/ready`, `/health/db`, auth callback,
    frontend API connectivity, placement worker, and compiler outage behavior.

Render Free does not provide a required pre-deploy migration hook. Migrations
must remain separate one-off GitHub/runner operations. No automatic migration
or startup migration is proposed.

## Remaining free-plan limitations

- Render Free services may sleep and can impose cold-starts; a pre-deploy
  migration hook is unavailable.
- Render staging and compiler workers require separate free or owner-approved
  resources; no paid upgrade is proposed.
- Neon free/branch/snapshot/compute limits must be checked before recovery.
- GitHub Environment independent approvals require an authorized reviewer.
- Vercel deployment protection may prevent public preview access even when the
  deployment build succeeds.
- Private fixture storage is free only with an authorized private repository or
  existing free object-storage account.

## Rollback procedure

- Never downgrade the staging migration automatically.
- Before migration, preserve an exact restorable snapshot reference and verify
  it on a separate recovery branch.
- On migration failure, stop all migration retries and application rollout.
- Preserve sanitized logs and preflight reports.
- Restore only to a separate recovery branch, inspect revision and fingerprints,
  then obtain reviewed approval before any return to staging.
- Roll back application code by exact previous commit/SHA; do not reset database
  revision or remove the migration because application code failed.
- Production rollback is a separately approved render deploy of the previous
  known-good SHA plus database rollback/forward-fix decision. No automatic
  database downgrade is proposed.

## Proposed implementation changes

Implemented locally, uncommitted:

- staging workflow exact release-SHA and trusted-branch gate;
- legacy reusable workflow exact approved-SHA input;
- staging role provisioning SQL template;
- focused workflow/role policy tests.

Not implemented or activated:

- GitHub Environment protections or reviewer setup;
- private fixture storage and secrets;
- Neon project/branch/snapshot access or role provisioning;
- Render staging service creation;
- production/preview DNS or Cloudflare changes;
- production deployment or migration.

## Exact external actions and automation boundary

Automatable after owner approval:

- checkout exact SHA and verify remote branch tip;
- legacy fixture checksum verification;
- disposable PostgreSQL fixture restore;
- disposable PostgreSQL role permission tests;
- staging preflight and migration replay;
- schema/data fingerprint comparison;
- Render staging deploy after manual authorization;
- audit record generation with sanitized identifiers.

Requires explicit owner or reviewer action:

- add authorized independent reviewer;
- approve private fixture storage and token;
- approve exact release SHA;
- verify snapshot restorable;
- authorize staging migration;
- approve staging service activation;
- approve production release and any migration.
