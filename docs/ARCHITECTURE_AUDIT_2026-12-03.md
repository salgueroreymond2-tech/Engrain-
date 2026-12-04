# ENGRAIN architecture audit — 2026-12-03

## Scope and baseline

This audit was performed on `origin/main` at `9312170` before application-code changes. The working tree was clean. The repository is a single Git repository with separate `backend/` and `frontend/` packages, each with its own lockfile.

Baseline commands and results:

- `backend`: `npm test -- --reporter=dot` — 137 passed, 15 skipped (35 files; one skipped file).
- `backend`: `npm run build` — passed.
- `backend`: no `lint` or separate `typecheck` script is defined; TypeScript checking is part of `npm run build`.
- `frontend`: `npm test -- --reporter=dot` — 11 passed (6 files).
- `frontend`: `npm run lint` — passed; this script runs `tsc --noEmit`.
- `frontend`: `npm run build` — passed. Vite reports the existing entry chunk exceeds 500 kB.
- Prisma Client generation was required before the backend baseline could run because generated clients are ignored and absent from a clean checkout. Generation succeeded after installing the pinned Prisma engines; no database connection or migration was used.

The 15 skipped backend tests include environment-dependent integration cases. The frontend test output includes a jsdom canvas warning from existing tests, but the suite exits successfully.

Playwright was run after the phase-1 change: 8 of 9 E2E tests passed. The remaining existing accessibility spec expects the landing page's `html[data-theme]` to be `dark`, while the running base renders `light`; no landing/theme files are in this refactor. E2E was not part of the initial baseline run, so this report records the observed failure without labeling it pre-existing.

## Current structure

- Backend has 24 business folders under `backend/src/modules/`, with routes, schemas, controllers, and services separated to varying degrees. Prisma access is centralized through `backend/src/lib/prisma.ts`; the schema is PostgreSQL and has 2,330 lines.
- Frontend is layered into `pages/`, `components/`, `services/`, `hooks/`, `context/`, `layouts/`, `routes/`, and `types/`. It does not yet group every domain under a feature-module boundary. Routes import page files directly, and API services are separate from pages.
- The audited base has no `.github/workflows/` directory, so no repository CI workflow was available to run or inspect on this branch.
- The work-order backend already has a domain folder and route/schema/controller files. Its controller is 321 lines and performs Prisma access and business coordination directly; there is no dedicated work-order service file.
- The workshop work-order frontend page is 1,005 lines. It owns data loading, search/status filtering, create-form state, work-order actions, evidence upload, maintenance creation, and the seven-step modal UI. No dedicated unit test for this page was found.
- Other large files observed include `vehicle-triage.service.ts` (618 lines), `vehicle-study.service.ts` (587), `service-verification.service.ts` (573), and frontend `mockAdapters.ts` (580). Size alone does not prove these files need splitting; each requires a separate domain audit.
- AI responsibilities already span `agents/`, `ai/`, `decisions/`, `rag/`, `governance/`, and `vehicle-triage/`. The checked-in agent catalog has six IDs. This does not establish that all 28 agents mentioned in planning material are implemented.
- OBD2 lives under `modules/diagnostics/`, including separate adapter and simulator providers. Supabase storage and external data providers live under `modules/external-data/`.
- No n8n workflow export/configuration files were found in this repository. This audit therefore makes no claim about workflows deployed in the user's n8n account.
- The root `package.json` declares Node `>=20`; `backend/package.json` declares Node `>=22`. That runtime mismatch is recorded for a separate deployment/configuration decision; this refactor does not change it.

## Confirmed risks and boundaries

1. The work-order UI is a monolithic page with presentation, form state, API orchestration, and evidence handling in one file. It is the clearest bounded frontend candidate.
2. Work-order business operations are coordinated from both the UI service and backend controller. Any extraction must preserve existing routes, payloads, status transitions, and vehicle/evidence relationships.
3. Several UI paths use `MOCK_WORKSHOP_MEMBERS` and demo-labelled approval text. These are existing behaviors and are outside this architecture-only change; they must not be silently reinterpreted as production functionality.
4. There is no configured dependency-cycle checker in the package scripts. This audit does not assert that cycles are present or absent.
5. Database models, API contracts, authentication, permissions, AI providers/catalog, n8n, and OBD2 behavior are protected boundaries for this PR.

## Proposed sequence

1. **This PR, phase 1:** extract the work-order list/filter and create-order form into feature-owned components and move the list predicate to a tested pure utility. Keep the route and page entry point in place; do not alter API calls or status transitions.
2. **Follow-up:** extract the seven-step order detail workflow UI, keeping API orchestration and transitions unchanged and covered by characterization tests.
3. **Follow-up:** isolate backend work-order application logic from HTTP controllers behind a work-order service, retaining routes and response envelopes; add controller/service tests before broader movement.
4. **Follow-up:** select one owner dashboard domain for extraction after measuring its page/service coupling and adding behavior tests.
5. **Follow-up:** map and test agent/provider boundaries, n8n contracts available in source control, and external integration adapters. Do not move production n8n workflows as part of code-only PRs.
6. Add an automated import-cycle check only after verifying compatibility with the existing TypeScript aliases and build setup.

## Protection and rollback

- Keep the route path, API service methods, request/response contracts, role guards, and Prisma schema unchanged.
- Preserve the old page file as a re-export to make rollback and imports straightforward.
- Compare baseline and post-change tests/builds. No database migration is expected.
- Roll back this phase by reverting its single PR; no data repair or schema rollback is required.

## Phase 1 result

The workshop work-order page now delegates list/search/filter rendering and the create-order dialog to `frontend/src/modules/work-orders/`. Search/status filtering is a domain utility with unit coverage, and the extracted list has a component test for filtering and order selection. The original route and page remain in place as the composition point. The seven-step detail modal and all API/business handlers remain in the page for a separately testable follow-up; this PR does not claim the whole application has been modularized.

## Suggested module boundaries

```text
frontend/src/modules/work-orders/
├── components/       # Work-order list and workflow presentation
├── hooks/            # Only state/orchestration extracted when tests support it
├── utils/            # Pure, domain-specific transformations
└── index.ts          # Public module entry points
```

Keep shared UI primitives in `components/ui/` and existing HTTP/domain services in `services/` until a separate change proves a move is useful. Avoid importing private files from other feature modules.
