# ENGRAIN n8n workflows

These exports define three scheduled n8n workflows. They are deliberately **inactive** until an operator configures the API URL, backend credential, Gmail OAuth credential, and admin recipient in the n8n instance. No credentials or tokens are included in the exports.

## Workflows

| ID | Trigger | ENGRAIN endpoint | Purpose |
| --- | --- | --- | --- |
| WF-01 | Daily at 08:00, `America/Costa_Rica` | `POST /api/v1/internal/n8n/wf-01/maintenance-reminders/run` | Evaluates only active preventive schedules whose owner gave reminder consent. Uses the schedule's stored due date/mileage and current non-simulated mileage; creates deduplicated in-app notifications. |
| WF-02 | Every minute | `POST /api/v1/internal/n8n/wf-02/work-order-status/run` | Polls the durable outbox populated by actual work-order status changes and creates in-app notifications for current vehicle owners. It never changes order status. |
| WF-03 | Every hour | `POST /api/v1/internal/n8n/wf-03/deletion-requests/run` | Processes actual deletion-request outbox events, alerts active platform administrators, sends requester updates only after an approved/rejected decision, and reminds administrators about requests under review for seven or more days. It never deletes an account. |

The backend creates the user-facing notifications inside ENGRAIN. Each workflow also sends an aggregate Gmail summary to the configured administrator only when it creates notifications or encounters an error. Gmail summaries contain counters only; they do not contain names, email addresses, vehicle identifiers, or request contents. These workflows do not send email directly to vehicle owners or delete accounts.

## Execution path in each workflow

Each export includes a schedule trigger, authenticated backend request, response/counter validation, separate success and review summaries, and a conditional Gmail summary branch. Empty successful runs do not send email. Backend HTTP calls and Gmail sends retry up to three times; if retries are exhausted, n8n records the execution as failed. A partial backend run or a batch-limit signal follows the review branch and is not labeled successful. Gmail only receives aggregate counts and does not perform ENGRAIN business mutations.

WF-03 also stops if the backend response does not explicitly report `destructiveActions: 0`. Identity checks, approval, retention decisions, and any eventual deletion remain outside n8n.

## Setup

1. Configure a high-entropy `N8N_WORKFLOW_API_KEY` (32–256 characters) in the ENGRAIN backend's secret manager and deploy it. Do not put this value in a repository file or share it in a workflow export.
2. Apply the backend Prisma migration `20261207120000_n8n_workflow_outbox` through the normal reviewed staging/release process.
3. In n8n, create an **HTTP Header Auth** credential with header name `X-Engrain-Workflow-Key` and the same secret value. The credential is referenced by the HTTP Request nodes only after import.
4. Import each JSON in `workflows/`. Replace `https://YOUR_ENGRAIN_API_HOST` with the HTTPS backend origin. Select the HTTP Header Auth credential on the API node.
5. In each Gmail node, create/select a Gmail OAuth2 credential and replace `REPLACE_WITH_ADMIN_EMAIL` with the administrator's destination address. The Gmail credential is stored by n8n after import; it is not a Railway variable, backend `.env` value, or part of the JSON export.
6. Execute manually against staging first. Confirm the sanitized run in backend audit logs, notification records, and the administrator mailbox. Then activate each schedule.

If the secret is missing, backend calls return `503 WORKFLOW_INTEGRATION_DISABLED`. A missing or wrong header returns `401 WORKFLOW_AUTHENTICATION_REQUIRED`. Do not activate workflows until a production-like test succeeds.

## Idempotency, retry and privacy

- Outbox events are written in the same database transaction as work-order status changes or privacy-request creation/review.
- Notification dedupe keys prevent duplicate in-app notifications when n8n retries a request. Failed event deliveries use bounded exponential retry and stop after 12 attempts for manual review.
- WF-01 uses the owner's explicit reminder consent and existing schedule parameters; it does not invent service intervals.
- WF-03 only tracks/notifies. Identity verification, retention decisions, and deletion remain backend/admin responsibilities.
- API responses and audit events contain aggregate counts and stable workflow IDs; n8n does not receive names, email addresses, vehicle identifiers, request contents, or tokens.
- Gmail messages are administrator-only run summaries; user notifications remain inside ENGRAIN.

## Current verification status

Backend unit tests exercise authorization rejection, reminder consent/deduplication, outbox delivery/retry, and non-destructive deletion tracking. JSON exports include Gmail nodes but cannot send until an operator attaches credentials and configures the recipient in n8n. A live n8n execution and Gmail delivery have not been verified; the exports remain inactive.
