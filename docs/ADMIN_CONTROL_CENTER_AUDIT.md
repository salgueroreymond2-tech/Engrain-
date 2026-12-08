# ENGRAIN Administrative Control Center — repository audit

This audit reflects the code in this branch, not a live production environment. Counts are queried from the existing database at request time; no live user data is included here.

## Implemented in the panel

- `/admin` is a responsive, role-aware React area. The login flow routes `SUPER_ADMIN` users there.
- `GET /api/v1/admin/overview` reports database-backed totals and a minimized recent audit feed. Real and simulated vehicles are distinguished. Agent and workflow catalog counts are labelled as catalog/planned, not proven operational executions.
- `GET /api/v1/admin/users` supports validated pagination, search, role and status filters. It returns safe profile and organization membership fields only; credentials and sessions are not selected.
- `GET /api/v1/admin/organizations` supports pagination, search, type and status filters and returns aggregate memberships/orders/maintenance counts.
- `PATCH /api/v1/admin/users/:id` changes global roles/status, revokes affected sessions, audits changes and protects the last platform/organization administrator.
- Existing read-only screens are linked for agent/workflow catalogs, external providers, governance and audit. Aggregate metrics can be exported as CSV.
- New backend routes use existing JWT authentication, `SUPER_ADMIN` authorization, Zod validation and the existing response envelope.

## Existing but not evidenced as operational

- The agent runtime catalog contains nine registered profiles. Ten roadmap execution endpoints are available for read-only, auditable tasks; their deterministic/RAG result does not prove ten external LLM executions. AI decision logs provide execution/failure counts, but do not establish a successful, attributable run for every profile.
- The workflow catalog contains 11 entries. The repository does not provide n8n execution evidence or a connected n8n status API, so the panel reports zero verified executions and does not label workflows operational.
- External provider settings/catalog are reused. Configuration metadata alone is not presented as proof of a successful external request.
- Governance and privacy screens reuse existing APIs. Privacy requests can be listed, reviewed and dry-run analyzed; approval does not execute deletion.

## Pending after the administrative actions update

- No physical deletion or anonymization of an account is executed. Retention and legal handling rules require explicit approval.
- No live n8n execution verification, workflow replay or credential management exists.
- No role-specific agent execution attribution is presented where logs cannot prove it.
- The panel has not been verified against the production deployment in this change.

## Security and data scope

The frontend guard is for navigation only. Backend authorization is the security boundary. Administrative mutations are transactionally audited and minimized. List responses omit password hashes, JWTs, refresh tokens, sessions, storage keys, evidence binaries and vehicle grants. The audit log remains immutable through these routes.

## Verification

The administrative mutations in this update were not run against production data. Backend and frontend production builds passed. Automated tests were not run during this update. The prior verification results above refer to the earlier read-only panel implementation and do not certify these new mutations.