ALTER TABLE "maintenance_schedules"
  ADD COLUMN "sourceType" "MaintenanceExpectationSource" NOT NULL DEFAULT 'OWNER_CUSTOM',
  ADD COLUMN "sourceName" VARCHAR(160) NOT NULL DEFAULT 'Configurado por el propietario',
  ADD COLUMN "sourceReference" VARCHAR(500),
  ADD COLUMN "reminderEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "reminderConsentAt" TIMESTAMP(3),
  ADD COLUMN "postponedUntil" TIMESTAMP(3);

ALTER TABLE "notifications" ADD COLUMN "dedupeKey" VARCHAR(255);
CREATE UNIQUE INDEX "notifications_dedupeKey_key" ON "notifications"("dedupeKey");
ALTER TYPE "MaintenanceScheduleStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';
