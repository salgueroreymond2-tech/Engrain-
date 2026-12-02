-- Workshop observations are append-only and remain after a share is revoked.
CREATE TABLE "diagnostic_observations" (
  "id" TEXT NOT NULL,
  "shareId" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "workOrderId" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "diagnostic_observations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "diagnostic_observations_shareId_createdById_idempotencyKey_key" ON "diagnostic_observations"("shareId", "createdById", "idempotencyKey");
CREATE INDEX "diagnostic_observations_shareId_createdAt_idx" ON "diagnostic_observations"("shareId", "createdAt");
ALTER TABLE "diagnostic_observations" ADD CONSTRAINT "diagnostic_observations_shareId_fkey" FOREIGN KEY ("shareId") REFERENCES "diagnostic_shares"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "diagnostic_observations" ADD CONSTRAINT "diagnostic_observations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "diagnostic_observations" ADD CONSTRAINT "diagnostic_observations_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "work_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
