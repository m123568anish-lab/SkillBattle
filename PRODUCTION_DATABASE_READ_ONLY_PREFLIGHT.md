# Production Database Read-Only Preflight

**Generated:** 2026-11-28 23:04 IST

**Result:** **Not run — production database identity is ambiguous**

## Safety gate

No database connection or SQL was attempted. The Render production API service and its configured database target are unknown. Inspecting a Neon project or local CLI branch without that binding could inspect the wrong database, so the requested production preflight is blocked.

No writes, migrations, stamps, restarts, environment changes, or deployments occurred.

## Required checks and current evidence

| Check | Expected from migration `f9a1b2c3d4e5` | Production result |
|---|---|---|
| Current Alembic revision | Previous `d1f5a8e7c2b4`; target/head `f9a1b2c3d4e5` | **Unknown / not queried** |
| Placement tables | `placement_jobs`, `placement_source_records`, `placement_inventory_targets` | **Unknown / not queried** |
| Question provenance columns (17) | `source_url`, `source_classification`, `company`, `role`, `assessment_round`, `question_kind`, `topic`, `subtopic`, `original_publish_date`, `license`, `verification_status`, `approval_status`, `lifecycle_state`, `duplicate_of_id`, `failure_reasons`, `canonical_hash`, `reuse_permission` | **Unknown / not queried** |
| Explicit migration indexes (23) | Listed below | **Unknown / not queried** |
| Duplicate-question FK | `fk_questions_duplicate_of_id_questions`, `questions.duplicate_of_id` → `questions.id`, `ON DELETE SET NULL` | **Unknown / not queried** |
| Schema differences/conflicts | Compare live catalog and migration state to the target metadata | **Unknown / not queried** |

The previous startup observation of 44 schema differences is historical only; it is not a current database result. The source migration declares `revision = f9a1b2c3d4e5` and `down_revision = d1f5a8e7c2b4`. The prior local Alembic-head/replay results documented in [`PRODUCTION_DATABASE_PREFLIGHT_REPORT.md`](./PRODUCTION_DATABASE_PREFLIGHT_REPORT.md) are local evidence, not production evidence.

## Expected explicit index names

- `placement_jobs`: `ix_placement_jobs_job_type`, `ix_placement_jobs_status`, `ix_placement_jobs_idempotency_key`
- `placement_source_records`: `ix_placement_source_records_company`, `ix_placement_source_records_role`, `ix_placement_source_records_source_url`
- `placement_inventory_targets`: `ix_placement_inventory_targets_company`, `ix_placement_inventory_targets_difficulty`, `ix_placement_inventory_targets_question_type`, `ix_placement_inventory_targets_role`, `ix_placement_inventory_targets_topic`
- `questions`: `ix_questions_source_classification`, `ix_questions_company`, `ix_questions_role`, `ix_questions_assessment_round`, `ix_questions_question_kind`, `ix_questions_topic`, `ix_questions_subtopic`, `ix_questions_verification_status`, `ix_questions_approval_status`, `ix_questions_lifecycle_state`, `ix_questions_duplicate_of_id`, `ix_questions_canonical_hash`

These are migration expectations only. Their production presence, definitions, validity, and any migration conflicts have not been checked.

## Next safe preflight

After the production API-to-Neon mapping is positively verified, use an authorized read-only connection or Neon metadata/query integration to inspect the exact database. Record the observed project, branch, database, revision, table/column/index/FK state, and schema comparison. Do not run `alembic upgrade`, `downgrade`, `stamp`, `create_all()`, or any write query. If the mapping is ambiguous, stop and request clarification rather than selecting a candidate.
