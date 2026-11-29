# Production Database Preflight Report

**Generated:** 2026-11-28

**Scope:** Read-only assessment; no database connection or mutation performed

## Decision

**Production preflight blocked before database access.** The actual Render API service and its configured database identity could not be established. Per the task's safety gate, no live database was guessed, queried, migrated, stamped, or modified.

## Required identity and state

| Required production fact | Result |
|---|---|
| Database provider/project/branch | Unknown |
| Database name/role/host | Unknown |
| Current Alembic revision | Unknown |
| Current schema-difference count | Unknown |
| Existing production records requiring preservation | Unknown |
| API/worker database credential target | Unknown |

The previous `schema_differences=44`, empty `state_errors`, and empty conflict lists are historical startup-failure evidence, not a current production preflight. They must not be used as the current database state.

## Repository and prior local evidence

- Expected transition: `d1f5a8e7c2b4` → `f9a1b2c3d4e5`.
- Read-only local command `python -m alembic heads` returned `f9a1b2c3d4e5 (head)`.
- The target migration file declares `down_revision = "d1f5a8e7c2b4"`.
- The earlier disposable PostgreSQL replay was reported as passing with zero post-migration schema differences and preserved legacy question data. That is local evidence only; it does not establish production revision, schema, or data.
- The current task did not rerun a database migration or connect to any Neon project.

## Migration controls found in source

- API startup calls `ensure_database_compatibility()`. For PostgreSQL, this runs schema/revision preflight and fails startup when the schema is not eligible. It does not automatically apply Alembic migrations.
- Automatic model-based `create_all()` in the inspected initialization path is restricted to development/test SQLite. The standalone initializer has additional disposable-database guards.
- The legacy `run_migrations.py --execute` PostgreSQL path refuses non-disposable PostgreSQL operation; the ordinary API/worker start commands do not invoke it.
- The separate staging path requires explicit staging identity, expected current/target revisions, a direct unpooled PostgreSQL URL, Neon branch verification, and `STAGING_MIGRATION_APPROVED=true` before execution. Its preflight mode is read-only.
- The repository Render service manifests do not declare `MIGRATION_DATABASE_URL`, `NEON_API_KEY`, or `STAGING_MIGRATION_APPROVED`. This describes source configuration only; deployed settings remain unverified.
- The API candidate starts with Uvicorn and the worker candidate starts its worker module; no migration command is present in those manifest start commands. A search of worker source found no migration/bootstrap invocation.

These safeguards are encouraging local code evidence, not proof of the deployed Render commands or credentials.

## Migration artifact and data risk

The target migration adds question provenance fields and placement job/source/inventory tables, and backfills question metadata. Its downgrade drops the added columns and tables; it is not an acceptable default production rollback because it can remove data written after upgrade.

The prior disposable replay supports local model/migration compatibility, but no production comparison against current SQLAlchemy metadata was possible. Production record counts, question data, and migration state remain unknown.

## Next safe preflight

After read-only Render access identifies the actual API service, establish the exact production database mapping from authorized metadata. Only then, under a separately approved read-only preflight:

1. Confirm project, branch, database, and role from service configuration/metadata without exposing credentials.
2. Verify the direct migration endpoint maps to that same identity.
3. Read the current Alembic revision and schema-comparison report.
4. Compare the live state with the expected migration and record counts/provenance needed for preservation.
5. Capture a recovery plan and backup/snapshot evidence.

Do not run `alembic upgrade`, `downgrade`, `stamp`, `create_all()`, or a production migration unless the target identity is verified and the user gives explicit authorization.
