# Preventive maintenance 1.0: implementation audit

## Existing integrations reviewed

- The repository exposes six backend specialists (`vehicle-diagnostic`, `maintenance`, `vehicle-history`, `vehicle-research`, `workshop-assistant`, `vehicle-purchase-advisor`). It does not contain a 28-agent runtime catalog or agents named AG-04/AG-12/AG-16. The existing `maintenance` specialist is read-only and remains so.
- DeepSeek exists for governed, read-only AI workflows. This preventive reminder implementation is deterministic and does not call an LLM to choose intervals or determine whether a service is due.
- `MaintenanceSchedule`, `MaintenanceExpectation`, `MaintenanceRecord`, `VehicleMileageLog`, work orders, and in-app `Notification` already exist. This change extends the schedule and notification schemas; it does not add a parallel history.
- No n8n export/WF-01, configured email or push sender, or verified parts catalog/API was found in the repository. No external part lookup, purchase, or simulated stock/price result was added.

## Behavior in this pull request

- Owners can save a schedule with date and/or mileage references and optional custom intervals. The source is labeled owner-configured unless a verified manufacturer source is added in a later reviewed change.
- Alert evaluation uses date and mileage thresholds (30 days / 500 km) without inferring missing mileage. It ignores mileage readings marked simulated or inconsistent.
- The owner can opt in per schedule to in-app reminders. The explicit action creates an idempotent notification only for an upcoming or overdue schedule. No email, push or scheduled background sending is claimed.
- A completed maintenance registered through the existing compatibility endpoint can advance active, same-title schedules when its date/mileage and the corresponding custom interval are available. Quotes and work-order scheduling do not count as completion.
- Parts are intentionally not returned until an authorized, traceable catalog or manually sourced workshop reference flow is implemented. The UI/docs say source confirmation is required; they do not fabricate OEM numbers, compatibility, availability or price.

## Migration and operational boundary

Migration `20261203120000_preventive_maintenance_reminders` adds nullable-safe schedule consent/source fields and a nullable unique notification deduplication key. It does not recreate or migrate the Supabase database here. The existing Railway Docker startup runs `prisma migrate deploy`; the migration is applied only when this branch is merged/deployed there. Verify it against a backup/staging database before public release.

## Remaining work

- A recurring worker (or owner-administered n8n flow) is needed for automatic periodic reminder evaluation. The current API provides an explicit idempotent in-app notification action.
- Manufacturer interval references require an approved source and data review.
- Part lookup requires an authorized catalog/API or a provenance-captured workshop reference flow, plus compatibility tests.
- The existing work-order finalization path should call the same schedule recalculation helper; this PR currently recalculates when a completed service is written through `/maintenances`.
