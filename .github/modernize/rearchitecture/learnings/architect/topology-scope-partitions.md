# Topology Scope Partitions

A mixed-language monorepo should partition L1 decomposition by walkable application scope when the extraction script cannot discover the repository root.

## What Happened

The BattleAI repository-root Python pass found no top-level Python package because `app` is nested under `backend`. A frontend pass from the repository root was similarly too broad to provide good LOC coverage.

## Takeaway

Use `backend` and `frontend` as separate authoritative L1 scopes, retain scope-qualified module names, and merge the results only in the topology artifact. Re-run L3 separately for each scope and report low coverage instead of presenting scope-specific counts as repository-wide totals.

## History
- 2026-11-29 (BattleAI/project-decomposition): initial
