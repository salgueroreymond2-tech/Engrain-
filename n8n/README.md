# ENGRAIN n8n workflows

These exports define three scheduled n8n workflows. They are deliberately **inactive** until an operator configures the API URL and credential in the n8n instance. No credentials or tokens are included in the exports.

## Workflows

| ID | Trigger | ENGRAIN endpoint | Purpose |
| --- | --- | --- | --- |
| WF-01 | Daily at 08:00, `America/Costa_Rica` | `POST /api/v1/internal/n8n/wf-01/maintenance-reminders/run` | Evaluates only active preventive schedules whose owner gave reminder consent. Uses the schedule's stored due date/mileage and current non-simulated mileage; creates deduplicated in-app notifications. |
| WF-02 | Every minute | `POST /api/v1/internal/n8n/wf-02/work-order-status/run` | Polls the durable outbox populated by actual work-order status changes and creates in-app notifications for current vehicle owners. It never changes order status. |
| WF-03 | Every hour | `POST /api/v1/internal/n8n/wf-03/deletion-requests/run` | Processes actual deletion-request outbox events, alerts active platform administrators, sends requester updates only after an approved/rejected decision, and reminds administrators about requests under review for seven or more days. It never deletes an account. |

All channel delivery currently means ENGRAIN's in-app notification center. Email, SMS, and WhatsApp are not configured by these flows.

## Execution path in each workflow

Each export has six nodes: schedule trigger, authenticated backend request, response and counter validation, an IF decision, then separate success and review summaries. Backend errors are retried by the HTTP Request node; if retries are exhausted, n8n records the execution as failed. A partial backend run or a batch-limit signal follows the review branch and is not labeled successful. The summaries contain aggregate counts only. They do not send external messages or perform business mutations themselves.

WF-03 also stops if the backend response does not explicitly report `destructiveActions: 0`. Identity checks, approval, retention decisions, and any eventual deletion remain outside n8n.

## Setup

1. Configure a high-entropy `N8N_WORKFLOW_API_KEY` (32–256 characters) in the ENGRAIN backend's secret manager and deploy it. Do not put this value in a repository file or share it in a workflow export.
2. Apply the backend Prisma migration `20261207120000_n8n_workflow_outbox` through the normal reviewed staging/release process.
3. In n8n, create an **HTTP Header Auth** credential with header name `X-Engrain-Workflow-Key` and the same secret value. The credential is referenced by the HTTP Request nodes only after import.
4. Import each JSON in `workflows/`. Replace `https://YOUR_ENGRAIN_API_HOST` with the HTTPS backend origin. Select the HTTP Header Auth credential on the API node.
5. Execute manually against staging first. Confirm the sanitized run in backend audit logs and notification records. Then activate each schedule.

If the secret is missing, backend calls return `503 WORKFLOW_INTEGRATION_DISABLED`. A missing or wrong header returns `401 WORKFLOW_AUTHENTICATION_REQUIRED`. Do not activate workflows until a production-like test succeeds.

## Idempotency, retry and privacy

- Outbox events are written in the same database transaction as work-order status changes or privacy-request creation/review.
- Notification dedupe keys prevent duplicate in-app notifications when n8n retries a request. Failed event deliveries use bounded exponential retry and stop after 12 attempts for manual review.
- WF-01 uses the owner's explicit reminder consent and existing schedule parameters; it does not invent service intervals.
- WF-03 only tracks/notifies. Identity verification, retention decisions, and deletion remain backend/admin responsibilities.
- API responses and audit events contain aggregate counts and stable workflow IDs; n8n does not receive names, email addresses, vehicle identifiers, request contents, or tokens.
- No outbound external notification provider is configured.

## Current verification status

Backend unit tests exercise authorization rejection, reminder consent/deduplication, outbox delivery/retry, and non-destructive deletion tracking. JSON exports can be imported after the setup above. A live n8n instance and its credentials were not available when these files were prepared, so no successful n8n executions are claimed and the exports remain inactive.
