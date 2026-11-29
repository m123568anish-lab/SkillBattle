<!--
Sync Impact Report
- Version change: 1.0.0 -> 1.0.1
- Modified principles:
  - I. Preservation and Contract Compatibility — clarified that evidence must precede boundary changes
  - III. Safety and Least-Privilege Data Handling — clarified the read-only brief and manifest evidence sources
  - VII. Traceability and Quality Gates — aligned exact test evidence and binary fail rules
- Added sections: migration mode, evidence and preservation, architecture boundaries,
  delivery and testing, data and deployment safety, development workflow, governance
- Removed sections: none
- Templates requiring updates:
  ✅ creating-implementation-plan/plan-template.md — Constitution Check remains aligned
  ✅ feature-inventory/spec-template.md — scope and acceptance sections remain aligned
  ✅ creating-implementation-plan/tasks-template.md — task, test, dependency, and checkpoint sections remain aligned
- Follow-up TODOs:
  - TODO(context.md): create project context when the Foundation archive is complete
  - TODO(decisions.md): record approved architecture decisions after the Design phase
-->
# Qubira Rearchitecture Constitution

## Migration Mode

**Mode**: REWRITE

**Justification**: This is an in-place brownfield rearchitecture, not a greenfield
replacement. REWRITE is used to describe the modernization of the backend and frontend
architecture. Existing routes, APIs, data, authentication, roles, onboarding, XP, battles,
submissions, tournaments, and learned behavior MUST remain usable throughout migration.
Any obsolete source may be removed only after evidence shows that it is unreferenced or
safe to retire.

## Core Principles

### I. Preservation and Contract Compatibility

Data, real identities, users, battle history, XP, learning history, tournament records,
onboarding, existing routes, role protections, WebSocket authentication, question
validation, and externally observable API contracts MUST be preserved unless an upstream
design artifact identifies a deliberate, verified, backward-compatible migration.
Replacements MUST retain behavior at the application boundary and MUST include
compatibility evidence before removal of legacy paths.

### II. Evidence Before Rearchitecture

Source facts and runtime observations take precedence over assumptions. Every
architecture or implementation change MUST cite the relevant feature, architecture,
security, DBA, or topology artifact. Blind rewrites, speculative framework replacements,
and unrelated cleanup are prohibited. Analysis and artifacts MUST remain subordinate to
implemented, regression-tested outcomes.

### III. Safety and Least-Privilege Data Handling

The original production database, production environment, credentials, and secrets MUST
NOT be read for mutation, migration, deployment, or identity inference. Local or isolated
PostgreSQL testing is permitted; SQLite MUST NOT be used as evidence of PostgreSQL
compatibility. No migration or Alembic revision may be run against production or staging,
and no environment configuration or secret may be changed.

### IV. Verified Implementation and Test-First Defects

Confirmed defects MUST receive a failing targeted regression test before the fix when
test infrastructure permits. Implementations MUST be tested with the relevant backend,
frontend, PostgreSQL, browser, or integration stack. Exact pass/fail/skipped counts and
commands MUST be recorded. A build or test failure is never to be hidden by narrowing
scope, weakening assertions, or substituting an unapproved database.

### V. Incremental, Independently Testable Delivery

Work MUST be decomposed by vertical business capability or topology slice, not by technical
layer alone. Each task MUST produce an independently testable result, preserve existing
worktree changes, and be committed as a logical stage. G1 changes cover backend and data;
G2 changes cover frontend and Battle Arena. Cross-cutting changes require explicit
dependencies and validation in both groups.

### VI. Security and Reliability by Default

Authentication, role/RBAC checks, sessions, WebSockets, XP idempotency, question
validation, and migration compatibility guards MUST fail closed. Authorization decisions
MUST use server-side identities and established role policies; client-side checks are not
security boundaries. Reliability fixes MUST avoid duplicate XP awards, unauthorized
battle actions, session regressions, or unsafe schema assumptions.

### VII. Traceability and Quality Gates

Every requirement MUST map to implementation evidence and executable validation.
Constitution violations are CRITICAL. A teamlead quality gate with any HIGH or CRITICAL
finding MUST be FAIL. PASS/FAIL is binary: no conditional-pass status is permitted.
Missing evidence, absent required upstream artifacts, or unverified claims MUST fail.

## Target Technology Stack

| Component | Target Version | Notes |
|-----------|---------------|-------|
| Backend framework | FastAPI 0.139.0 | Preserve the installed framework and API behavior |
| Backend runtime | Python | Confirm downstream roles from local manifests before changing code |
| Database | PostgreSQL | Asyncpg, psycopg, and SQLAlchemy are existing local dependencies |
| Migration tooling | Alembic 1.18.5 | Local or isolated PostgreSQL validation only |
| Frontend framework | Next.js 16.4.5 | Preserve existing framework and routing conventions |
| UI runtime | React 18.2.0 | Preserve existing component library and state patterns |
| Frontend runtime | Node.js >=20.19.0 | Confirm by local manifest and installed runtime |
| Browser validation | Playwright 1.63.0 | Modern evergreen browser flows |

## Additional Constraints

- The no-production-change boundary applies to databases, environments, deployments,
  migrations, secrets, and external resource configuration.
- Production and staging URLs or credentials MUST NOT be used to infer identities or
  validate changes.
- Alembic revisions are prohibited unless explicitly authorized and validated only against
  an isolated disposable PostgreSQL target.
- Obsolete source deletion requires an ownership and dependency review showing that no
  active routes, imports, jobs, tests, or contracts depend on it.
- Next.js implementation MUST follow the repository's `AGENTS.md` and relevant local
  `node_modules/next/dist/docs/` guidance. Frontend work MUST preserve existing routing,
  i18n, component, and state conventions unless a verified upstream design requires a
  compatible change.
- The authoritative frontend implementation manifest is `frontend/package.json`.
  It declares Next.js 16.4.5 and Node.js >=20.19.0. The root `package.json` currently
  declares Next.js 16.2.9 and Node.js >=20.9.0; downstream agents MUST flag and resolve
  this configuration inconsistency before frontend build or runtime validation rather than
  silently propagating conflicting versions.
- No source change may masquerade as a whole-product rebuild. Scope and implemented
  findings MUST be stated exactly.

## Development Workflow

1. PM inventories observable behavior and acceptance scenarios for G1/G2.
2. Architect establishes boundaries and identifies verified risk hypotheses.
3. Security and DBA assess auth/RBAC/WebSockets/XP and schema/Alembic constraints.
4. UX preserves Battle Arena and route behavior.
5. Teamlead defines the test strategy and implementation tasks with G1/G2 traceability.
6. Implementation agents write or run targeted failing regressions before fixes.
7. Tester executes the approved runtime strategy and records evidence.
8. Teamlead performs quality gates and binary PASS/FAIL conformance review.
9. Logical commits are created only after local validation and preservation checks pass.

## Upstream Artifacts Consumed

- `.github/modernize/rearchitecture/board.md` — current phase and task dependencies.
- `.github/modernize/rearchitecture/clarification.md` — confirmed scope and safety boundaries.
- `.github/modernize/rearchitecture/artifacts/project-topology.md` — G1/G2 module grouping.
- `C:\Users\manish gupta\AppData\Roaming\Code\agentSessionData\07c483a1-6452-4709-8967-5e9c97f358ca\attachments\8e26f2fc-57f1-4487-b7e5-3dfdf0296529\Pasted text #1.txt`
  — read-only implementation mission and Phase 1 through partial Phase 7 requirements.
- `AGENTS.md` — repository-level Next.js documentation requirement.
- `package.json` and `frontend/package.json` — exact local Next.js/Node/frontend versions.
- `backend/requirements.txt` — exact FastAPI, SQLAlchemy, PostgreSQL, and migration dependencies.

## Evidence Mapping

- `clarification.md#Confirmed Scope` → Preservation, contract compatibility, and incremental delivery principles.
- `clarification.md#Generic.Out of scope` → Safety and least-privilege data handling principle.
- `clarification.md#Backend.API contract preservation` → Contract compatibility principle.
- `project-topology.md#Module Groups` → G1 backend/data and G2 frontend/Battle Arena task boundaries.
- `project-topology.md#Test modules absent` → Requirement for explicit downstream test strategy.
- `board.md#Phase: Foundation` → Initial constitution scope and downstream dependency gate.
- `Pasted text #1.txt#1-7` → Brownfield implementation scope, no-production boundary,
  backend/arena requirements, and partial testing requirements.
- `frontend/package.json#dependencies.next=16.4.5` and
  `frontend/package.json#engines.node>=20.19.0` → Authoritative frontend target stack.
- `package.json#dependencies.next=16.2.9` and `package.json#engines.node>=20.9.0`
  → Documented duplicate configuration inconsistency requiring downstream resolution.
- `backend/requirements.txt#fastapi/alembic/sqlalchemy/asyncpg/psycopg`
  → Target backend and database stack.

## Test Results

- Command: PowerShell structural validation of version, ratification/amendment dates,
  brief/manifest references, no-production-change boundary, PostgreSQL evidence, and
  unexplained placeholder tokens.
- Passed: 9
- Failed: 0
- Skipped: 0

## Governance

This constitution supersedes informal practices for all rearchitecture work. Amendments
require a documented rationale, affected-principle mapping, template propagation check,
and downstream notification. Semantic versioning applies: MAJOR for incompatible
governance removals or redefinitions, MINOR for new principles or materially expanded
guidance, and PATCH for clarifications or corrections.

Compliance is reviewed at planning, implementation, test execution, and final sign-off.
Any Constitution violation is CRITICAL and MUST fail its owning quality gate. Ambiguities
that may enable a destructive database or deployment operation MUST be escalated to the
coordinator before work proceeds.

**Version**: 1.0.1 | **Ratified**: 2026-11-29 | **Last Amended**: 2026-11-29
