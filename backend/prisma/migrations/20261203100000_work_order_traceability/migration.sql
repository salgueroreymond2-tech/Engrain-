CREATE TYPE "WorkOrderItemType" AS ENUM ('PROCEDURE', 'DIAGNOSTIC', 'PART', 'SUPPLY');
CREATE TYPE "WorkOrderItemStatus" AS ENUM ('PENDING', 'COMPLETED', 'CANCELLED', 'REQUESTED', 'RESERVED', 'USED', 'RETURNED');

ALTER TABLE "work_orders"
  ADD COLUMN "closedByUserId" TEXT,
  ADD COLUMN "receptionMileageKm" INTEGER;

ALTER TABLE "service_evidence"
  ADD COLUMN "category" VARCHAR(32) NOT NULL DEFAULT 'OTHER',
  ADD COLUMN "description" VARCHAR(1000),
  ADD COLUMN "workOrderLineItemId" TEXT;

CREATE TABLE "work_order_line_items" (
  "id" TEXT NOT NULL,
  "workOrderId" TEXT NOT NULL,
  "type" "WorkOrderItemType" NOT NULL,
  "status" "WorkOrderItemStatus" NOT NULL DEFAULT 'PENDING',
  "description" VARCHAR(240) NOT NULL,
  "partNumber" VARCHAR(120),
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "unitPriceCents" INTEGER,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "work_order_line_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "work_order_line_items_workOrderId_status_idx" ON "work_order_line_items"("workOrderId", "status");
ALTER TABLE "work_order_line_items" ADD CONSTRAINT "work_order_line_items_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "work_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "service_evidence_workOrderLineItemId_idx" ON "service_evidence"("workOrderLineItemId");
ALTER TABLE "service_evidence" ADD CONSTRAINT "service_evidence_workOrderLineItemId_fkey" FOREIGN KEY ("workOrderLineItemId") REFERENCES "work_order_line_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_closedByUserId_fkey" FOREIGN KEY ("closedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "work_orders" ADD COLUMN "completionMileageKm" INTEGER;
