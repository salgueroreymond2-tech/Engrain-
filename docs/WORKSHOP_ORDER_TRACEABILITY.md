# Workshop order and maintenance traceability

## Audit finding

The relation from `MaintenanceRecord` to `WorkOrder` already existed in Prisma, so the initial failure was not a missing foreign key. The frontend marked an order completed in one request and then separately created a maintenance record without `workOrderId`, activities, or evidence IDs. The real-mode work-order service dropped those fields, while the evidence form only created a browser preview and the generic evidence endpoints were deferred. A failure between the two requests could leave a completed order absent from owner history. Production rows were not queried because this workspace has no production Supabase credentials.

## Data flow

The completion endpoint now locks the work order row and commits its terminal status, the linked maintenance record, completed procedures, used parts, evidence association, vehicle events, history audit, and audit log in one PostgreSQL transaction. A completed work order cannot be edited; a repeated completion request returns the existing result. Cancellation does not create a maintenance record. At least one completed procedure/diagnostic or used part is required to complete an order.

Work order activities are stored in `work_order_line_items`. Actual reception and completion odometer readings are optional; no mileage is inferred. Uploaded order evidence is sent as raw bytes, validated by MIME signature and size, stored in the existing private Supabase evidence bucket, and linked to the order and optionally one activity. The API exposes metadata only; authorized users request short lived signed URLs. Evidence hashes establish stored byte integrity, not authenticity or proof that a repair was performed.

The owner maintenance response now includes the actual source, workshop name, closing user, linked order reference, procedures, used parts, and evidence metadata, including uploader and upload time. Owner responses omit workshop part costs; workshop and administrator views retain them. Evidence links are generated only on demand and remain subject to vehicle access checks. There is no inventory ledger in the existing application; part states are preserved as requested, reserved, used, or returned, without decrementing stock.

## Existing production records

No production Supabase database was available to inspect, and no production migration or backfill was run. Existing records without `workOrderId` cannot be safely connected by matching title, date, mileage, or workshop: those values can collide and do not prove a relationship. Historical cleanup must be reviewed by an authorized operator before any changes.

The following read only queries can help assess a staging copy after applying the migration. Use the exact PostgreSQL identifiers shown by Prisma:

```sql
-- Multiple maintenance records already linked to one work order.
SELECT "workOrderId", COUNT(*) AS record_count, ARRAY_AGG(id ORDER BY "createdAt") AS record_ids
FROM maintenance_records
WHERE "workOrderId" IS NOT NULL
GROUP BY "workOrderId"
HAVING COUNT(*) > 1;

-- Completed orders that do not yet have a linked maintenance record.
SELECT wo.id, wo.reference, wo."vehicleId", wo."organizationId", wo."closedAt"
FROM work_orders AS wo
LEFT JOIN maintenance_records AS mr ON mr."workOrderId" = wo.id
WHERE wo.status = 'COMPLETED' AND mr.id IS NULL
ORDER BY wo."closedAt" NULLS LAST, wo.id;

-- Check for inconsistent vehicle or organization links.
SELECT mr.id AS maintenance_id, wo.id AS work_order_id
FROM maintenance_records AS mr
JOIN work_orders AS wo ON wo.id = mr."workOrderId"
WHERE mr."vehicleId" <> wo."vehicleId"
   OR mr."organizationId" <> wo."organizationId";
```

These queries are investigative only. They do not make historical records equivalent to a newly finalized work order and must not be followed by an automatic backfill without record by record review.
