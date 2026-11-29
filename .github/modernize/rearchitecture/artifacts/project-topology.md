# Project Topology

## Project Scale
- **Profile LOC**: 8,007,498 (canonical project profile)
- **Effective L1 LOC**: 45,696 across scope-specific authoritative passes (13,386 Python; 32,310 JavaScript/TypeScript)
- **Module count**: 27 discovered modules (14 Python; 13 JavaScript/TypeScript)
- **Dependency density**: 25 edges / 27 modules = 0.926
- **Language mix**: 29.3% Python-detected LOC / 70.7% JavaScript/TypeScript-detected LOC
- **Coverage warning**: Root-level mixed-language L1 discovery was incomplete: Python no modules, and scope-specific passes reported 25% Python coverage and 1% frontend coverage. The topology therefore records only modules confirmed by L1 and does not claim repository-wide LOC coverage.

## Module Groups

| Group | Modules | Affinity Rationale (cite edges) | Effective LOC | Scope | Flag |
|-------|---------|-------------------------------|---------------|-------|------|
| G1 | backend/app: api, core, database, middleware, models, repositories, services, bootstrap, workers, schemas, scripts, utils, ai, websocket | Cycle-safe merge of the backend mega-SCC (api, core, database, middleware, models, repositories, services) plus all discovered periphery; 24 internal Python edges, 0 cross-edge outside G1 | 13,386 | in-scope | Mega-SCC locked; cycle remedy applied |
| G2 | frontend: store, components, app, services, lib, data, hooks, types, context, stores, providers, api, utils | Frontend topology is a low-affinity star-like graph; 1 internal edge (context → store), 0 other frontend L1 edges; all modules kept in one topology group | 32,310 | in-scope | Pure star-style graph |

## Cross-group Dependencies
- G1 → G2: no static cross-language dependency evidence from the L1 passes.
- G2 → G1: no static cross-language dependency evidence from the L1 passes.
- The frontend and backend communicate through external application contracts; that runtime/API coupling is not represented as a module-level edge by the decomposition script.

## Critical Path
G1 (backend/runtime/data foundation) → G2 (frontend routes/components/API consumers); implementation should preserve the external API contract between groups.

## Provenance

### Upstream Artifacts Consumed
- `.github/modernize/rearchitecture/artifacts/project-profile.yaml` — project scope, languages, rewrite scope, and grouping need.
- `.github/modernize/rearchitecture/clarification.md` — full rewrite scope and no-production-database/deployment boundary.
- `none — context.md, board.md, and decisions.md were absent from the rearchitecture directory at execution time`.

### Evidence Mapping
- `project-profile.yaml#assessment.grouping_needed=true` → G1/G2 topology groups.
- `project-profile.yaml#project.languages=[Python, JavaScript/TypeScript]` → backend G1 and frontend G2.
- `clarification.md#Backend.API contract preservation` → G1/G2 critical path and preserved external contract.
- `clarification.md#Generic.Out of scope` → no database, deployment, or source changes in this decomposition task.

### L1 Extract — Backend
- Source scope: `D:\BattleAI\backend`
- Detected language: `python`
- Coverage: 13,386 / 52,521 LOC (25%)
- Modules: 14
- Edges: 24
- Bidirectional edges: 4
- SCCs: 8 total, 1 non-trivial
- Mega-SCC: 7 modules, 12,880 LOC — `api`, `core`, `database`, `middleware`, `models`, `repositories`, `services`
- DAG layers: 2
- Top hubs: core(in=7), database(in=6), models(in=5)
- Hub-ratio: 4.08
- WCCs: 4 components, largest 11 modules
- Test modules filtered: `tests`

### L1 Extract — Frontend
- Source scope: `D:\BattleAI\frontend`
- Detected language: `javascript`
- Coverage: 32,310 / 4,750,605 LOC (1%)
- Modules: 13
- Edges: 1
- Bidirectional edges: 0
- SCCs: 13 total, 0 non-trivial
- DAG layers: 2
- Hub-ratio: 13.00
- WCCs: 12 components
- Test/build modules absent from the final group

### L2 Grouping decisions
- Path: `A: Hub-dominated with mega-SCC prelude`; backend hub-ratio 4.08 is promoted by top2 hubs connected and leaf outflow, and the SCC exceeds 50% of module count.
- The backend mega-SCC is locked as a single inseparable family, then the first exploratory split was rejected because it created G1→G2→G1 cycle. The final backend remedy is one backend topology group.
- Frontend graph is a clear-hub `A: Hub-dominated` graph (hub-ratio 13), but its structure has one `context -> store` edge and no hub-chain; by the pure star-style rule, all 13 modules are retained in G2.
- Domain overrides: none; grouping follows dependency affinity and the two independent application scopes.
- Implicit dependencies considered: framework imports and runtime API boundaries were not promoted to module-edge counts without script evidence.
- Adapter feasibility: no feedback-edge split is required after the backend cycle remedy merges the backend modules into G1.

### L3 Validation — Backend final grouping (verbatim)

```
=== Grouping Validation ===
Groups: 1  Modules covered: 14/14

Group                 Mods        LOC   Int  Cross  Cohesion
G1                      14     13,386    24      0     1.000

=== Group Quality Scores ===
Outlier ratio  = 1.00    (max=13,386 / median=13,386; statistical outliers: none)
SCC integrity  = 0 violation(s)   (non-trivial module-SCCs split across groups)
Group cycles   = 0   (non-trivial group-level SCCs)
Coverage       = complete (0 missing, 0 unknown, 0 duplicate)
```

### L3 Validation — Frontend final grouping (verbatim)

```
=== Grouping Validation ===
Groups: 1  Modules covered: 13/13

Group                 Mods        LOC   Int  Cross  Cohesion
G2                      13     32,310     1      0     1.000

=== Group Quality Scores ===
Outlier ratio  = 1.00    (max=32,310 / median=32,310; statistical outliers: none)
SCC integrity  = 0 violation(s)   (non-trivial module-SCCs split across groups)
Group cycles   = 0   (non-trivial group-level SCCs)
Coverage       = complete (0 missing, 0 unknown, 0 duplicate)
```

### Path classification + band judgment
Path: `A: Hub-dominated / mega-SCC prelude` for backend (hub-ratio=4.08 with top2 hubs connected; mega-SCC=7/14 modules) and `A: Hub-dominated` for frontend (hub-ratio=13.00).

Band per dimension:
- Outlier ratio: backend 1.00 → OK; frontend 1.00 → OK
- SCC integrity: backend 0 → OK; frontend 0 → OK
- Group cycles: backend 0 → OK; frontend 0 → OK
- Coverage: backend complete → OK; frontend complete → OK

Decision: All OK. Submit topology.

## Test Results
- Command: No builds or tests run; project-decomposition-only scope explicitly excluded builds, tests, database, and deployment.
- Passed: 0
- Failed: 0
- Skipped: not applicable
