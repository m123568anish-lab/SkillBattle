## [t1] Established the initial rearchitecture constitution
- Project context and decisions files were absent; board and clarification supplied the active scope.
- The topology defines G1 (backend/data) and G2 (frontend/Battle Arena) as independent implementation groups.
- The exact local stack includes FastAPI 0.139.0, Next.js 16.4.5, React 18.2.0, Alembic 1.18.5, and SQLAlchemy/PostgreSQL drivers.
- Learnings consumed: (none)

## [t1] Amended constitution to v1.0.1
- Reconciled the constitution against the read-only mission brief and current frontend/backend manifests.
- The frontend manifest is authoritative for Next.js 16.4.5 and Node >=20.19.0; the root manifest also exists with conflicting Next.js 16.2.9 and Node >=20.9.0 values.
- Added downstream requirements to avoid silently propagating manifest conflicts and to keep PostgreSQL compatibility evidence isolated from SQLite.
- Learnings consumed: [teamlead/constitution-safety-invariants]
