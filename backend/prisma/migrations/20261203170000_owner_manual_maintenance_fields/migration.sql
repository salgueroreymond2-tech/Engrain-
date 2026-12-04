-- Add nullable owner-declared maintenance details without rewriting existing history.
ALTER TABLE "maintenance_records"
  ADD COLUMN "category" VARCHAR(40),
  ADD COLUMN "responsibleType" VARCHAR(30),
  ADD COLUMN "responsibleLabel" VARCHAR(160),
  ADD COLUMN "laborCostCents" INTEGER,
  ADD COLUMN "currency" VARCHAR(3);

ALTER TABLE "maintenance_schedules"
  ADD COLUMN "notes" TEXT;
