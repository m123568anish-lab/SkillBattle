# Constitution Safety Invariants

Brownfield rearchitecture governance must preserve data and contracts while prohibiting production database or deployment operations.

## What Happened

Task t1 established the first rearchitecture constitution for the BattleAI project.
The board and clarification supplied confirmed scope, but `context.md` and `decisions.md`
were absent at execution time.

## Takeaway

For future phases, treat the constitution as the initial governance source. Require
upstream feature, architecture, security, DBA, and UX evidence before implementation.
Keep G1 backend/data and G2 frontend/Battle Arena work independently testable and never
allow SQLite to substitute for PostgreSQL compatibility evidence.

For constitution amendments, reconcile governance against the read-only mission brief and
authoritative app manifests. In this repository, `frontend/package.json` is authoritative
for frontend build/runtime versions; the root manifest currently contains conflicting Next.js
and Node values and must be reported, not silently preserved or replaced.

## History
- 2026-11-29 (BattleAI/t1): initial constitution and safety invariant guidance
- 2026-11-29 (BattleAI/t1): amended constitution to v1.0.1 and recorded manifest authority
