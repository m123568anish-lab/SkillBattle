---
schema: clarification/v1
generated_at: "2026-11-29T16:58:15Z"
scope:
  - frontend
  - backend
  - generic
clarity_score: 1.00
rounds: 1
gaps:
  - target.output_location
  - target.frontend_framework_version
  - target.backend_framework_version
  - target.component_library
  - data.migration_strategy
blocking_gaps: []
---

# Scenario Clarification

## Frontend

- **Target framework**: Next.js — preserve the existing framework and confirm the exact installed version from the project manifest.
- **Component library**: Preserve the existing component library and do not add a replacement library; identify the exact existing library from the project manifest during implementation.
- **Screenshots**: Use the existing production URL as baseline only: https://skill-battle-one.vercel.app/. The application is rebranded Qubira and requires a substantially new visual identity, not a copy of the current SaaS appearance.
- **Design system**: Create an original Qubira design system with warm paper and deep-ink surfaces, acid-lime accents, restrained coral accents, muted stone borders, semantic CSS variables, distinctive editorial typography, and separate page compositions.
- **Accessibility**: WCAG 2.2 AA.
- **Browser targets**: Modern evergreen browsers: Chrome, Firefox, Safari, and Edge, latest two major versions.
- **Responsive strategy**: Mobile-first using existing breakpoints detected from the codebase.
- **i18n locales**: Preserve the existing locale set and existing i18n implementation; do not introduce a new i18n library or change translation keys.
- **State management**: Preserve the existing pattern if identifiable; otherwise use minimal component state plus an existing or minimal server-state library.
- **Routing**: Preserve all existing routes and route behavior; match the existing routing implementation.

## Backend

- **Target framework**: Preserve the existing FastAPI backend and installed version; confirm the exact installed version from the project manifest. Refactor backend code where justified to fix confirmed defects, sessions, Alembic, auth, RBAC, Battle Arena, WebSockets, and XP behavior.
- **API contract preservation**: Preserve external API contracts.
- **Data migration strategy**: Preserve data and history. Database/Alembic changes are limited to isolated or local PostgreSQL staging validation, with no original-production database or environment changes. Use no destructive migration; production deployment or migration deployment requires explicit approval.
- **Auth framework**: Preserve the existing authentication and authorization mechanisms and frontend integration. Fix authentication/RBAC/session behavior only where justified, preserving roles and existing identities.
- **SLA targets**: Match the current production baseline with no performance regression.

## Generic

- **Success definition**: Preserve data, auth, roles, onboarding, features, real user information, XP, battles, submissions, learning history, tournaments, Puzzle Quest progression, and route behavior. Complete a full visible-scope brownfield rearchitecture across backend and frontend; redesign Battle Arena and frontend pages as justified; fix sessions/Alembic/auth/RBAC/battle/WebSockets/XP/frontend; run backend, frontend, PostgreSQL, and Playwright tests; and complete work in logical commits.
- **Out of scope**: Original production database/environment changes, unverified migrations, and deployment are prohibited unless the user provides explicit approval. Obsolete source may be deleted only where justified. No fake production data, no greenfield replacement of working capabilities, and no unrelated infrastructure replacement.
- **Existing test posture**: Partial: run focused/full frontend tests, typecheck, lint, build, relevant backend regressions, PostgreSQL/staging tests, and Playwright browser flows where feasible. Existing tests may be rewritten only with equivalent or stronger coverage.
- **Output location**: In-place, within the existing Git repository.
- **Additional constraints**: Local and isolated PostgreSQL staging testing is permitted. Continue independent work if credentials are unavailable. Commit completed work in logical stages. Do not stop at audit or plan-only output. Never touch the original production database or environment and never deploy unverified migrations without explicit approval.

---

## Gaps & Defaults Applied

- id: target.output_location
  resolution: default
  default_used: "in-place, within the existing Git repository"
  note: "Inferred from the brownfield rearchitecture classification and the preserve-existing-system boundary."
- id: target.frontend_framework_version
  resolution: default
  default_used: "preserve existing Next.js version and confirm it from the project manifest"
  note: "The exact version was not restated in the submitted answers."
- id: target.backend_framework_version
  resolution: default
  default_used: "preserve existing FastAPI version and confirm it from the project manifest"
  note: "The exact version was not restated in the submitted answers."
- id: target.component_library
  resolution: default
  default_used: "preserve the existing component library and add no replacement library"
  note: "The exact library name/version is to be identified from repository evidence by implementation roles."
- id: data.migration_strategy
  resolution: default
  default_used: "staging-only or local isolated PostgreSQL validation; preserve production data; no unapproved deployment or destructive migration"
  note: "The earlier answers said no migration, while the current authorization explicitly permits local/isolated staging testing and requires Alembic fixes. This resolution preserves data and enforces the no-production-change boundary."

## Blocking Gaps

- None.

## Downstream Usage Notes

- The submitted answers are older and include an earlier frontend-design-only posture. The current userInput is authoritative and explicitly expands scope to backend/frontend rearchitecture with a hard no-production-change/no-deployment boundary.
- Foundation, design, plan, and implementation agents must treat in-place repository work as the default and must not inspect or change the original production database/environment.
- Framework and component-library exact versions may be confirmed only from local project evidence during implementation planning or source inspection by appropriately scoped downstream roles.
- Local/isolated PostgreSQL staging is allowed. Production database operations and deployment require separate explicit approval.
