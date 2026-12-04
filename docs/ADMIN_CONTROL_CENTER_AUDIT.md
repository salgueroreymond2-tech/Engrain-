# ENGRAIN Administrative Control Center — repository audit

This audit reflects the code in this branch, not a live production environment. Counts are queried from the existing database at request time; no live user data is included here.

## Implemented in the panel

- `/admin` is a responsive, role-aware React area. The login flow routes `SUPER_ADMIN` users there.
- `GET /api/v1/admin/overview` reports database-backed totals and a minimized recent audit feed. Real and simulated vehicles are distinguished. Agent and workflow catalog counts are labelled as catalog/planned, not proven operational executions.
- `GET /api/v1/admin/users` supports validated pagination, search, role and status filters. It returns safe profile and organization membership fields only; credentials and sessions are not selected.
- `GET /api/v1/admin/organizations` supports pagination, search, type and status filters and returns aggregate memberships/orders/maintenance counts.
- Existing read-only screens are linked for agent/workflow catalogs, external providers, governance and audit. Aggregate metrics can be exported as CSV.
- New backend routes use existing JWT authentication, `SUPER_ADMIN` authorization, Zod validation and the existing response envelope.

## Existing but not evidenced as operational

- The agent runtime catalog contains nine registered profiles. Ten roadmap execution endpoints are available for read-only, auditable tasks; their deterministic/RAG result does not prove ten external LLM executions. AI decision logs provide execution/failure counts, but do not establish a successful, attributable run for every profile.
- The workflow catalog contains 11 entries. The repository does not provide n8n execution evidence or a connected n8n status API, so the panel reports zero verified executions and does not label workflows operational.
- External provider settings/catalog are reused. Configuration metadata alone is not presented as proof of a successful external request.
- Governance screens reuse existing Trust Center APIs and their server-side `SUPER_ADMIN` guards. There is no deletion-request workflow endpoint in the inspected contract.

## Not implemented by this change

- Mutations for global user status, role assignment, organization state or membership changes. The repository lacks the required complete administrative audit and last-operational-admin safeguard for those operations.
- Dedicated consent history and account deletion request queues.
- n8n execution verification, workflow replay or credential management.
- Per-agent execution attribution where the existing logs do not establish it.
- FWD RF/HU numbering. The repository did not provide the approved requirements matrix, so this implementation does not invent identifiers or claim academic compliance.

## Security and data scope

The frontend guard is for navigation only. Backend authorization is the security boundary. Admin list responses omit password hashes, JWTs, refresh tokens, sessions, storage keys, evidence binaries and vehicle grants. Administrative activity is read-only and minimized. The existing audit log remains immutable through these routes.

## Verification

- Backend TypeScript build: passed.
- Frontend TypeScript/Vite production build: passed. Vite reports existing vendor chunk-size and Zod annotation warnings.
- Backend unit/API suite: 59 test files passed, 3 skipped; 252 tests passed, 17 skipped.
- Frontend suite with `--maxWorkers=2`: 26 test files passed; 52 tests passed. An initial unrestricted run hit worker startup timeouts and two 5-second UI test timeouts under load; the constrained rerun passed.
- `git diff --check`: passed.

No production database mutation or migration is part of this panel work.
