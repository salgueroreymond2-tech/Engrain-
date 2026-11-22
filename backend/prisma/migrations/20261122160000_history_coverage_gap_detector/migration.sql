CREATE TYPE "MaintenanceExpectationSource" AS ENUM (
  'MANUFACTURER_MANUAL',
  'MANUFACTURER_PLAN',
  'VERIFIED_CATALOG',
  'OWNER_CUSTOM'
);

ALTER TYPE "VehicleStudySectionKey" ADD VALUE IF NOT EXISTS 'HISTORY_COVERAGE';

CREATE TABLE "maintenance_expectations" (
  "id" TEXT NOT NULL,
  "vehicleId" TEXT NOT NULL,
  "createdByUserId" TEXT NOT NULL,
  "serviceKey" VARCHAR(80) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "matchTerms" JSONB NOT NULL,
  "intervalKm" INTEGER,
  "intervalDays" INTEGER,
  "sourceType" "MaintenanceExpectationSource" NOT NULL DEFAULT 'OWNER_CUSTOM',
  "sourceName" VARCHAR(160) NOT NULL,
  "sourceReference" VARCHAR(500),
  "sourceVerifiedAt" TIMESTAMP(3),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "maintenance_expectations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "history_coverage_evaluations" (
  "id" TEXT NOT NULL,
  "vehicleId" TEXT NOT NULL,
  "requestedByUserId" TEXT NOT NULL,
  "analysisDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "analysisPeriodStart" TIMESTAMP(3),
  "analysisPeriodEnd" TIMESTAMP(3) NOT NULL,
  "dataSources" JSONB NOT NULL,
  "expectedServices" JSONB NOT NULL,
  "documentedServices" JSONB NOT NULL,
  "missingDocumentation" JSONB NOT NULL,
  "inconsistencies" JSONB NOT NULL,
  "calculationMethod" VARCHAR(80) NOT NULL,
  "isSimulated" BOOLEAN NOT NULL DEFAULT false,
  "resultHash" VARCHAR(64) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "history_coverage_evaluations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "maintenance_expectations_vehicleId_isActive_serviceKey_idx"
  ON "maintenance_expectations"("vehicleId", "isActive", "serviceKey");
CREATE INDEX "history_coverage_evaluations_vehicleId_analysisDate_idx"
  ON "history_coverage_evaluations"("vehicleId", "analysisDate");
CREATE INDEX "history_coverage_evaluations_requestedByUserId_createdAt_idx"
  ON "history_coverage_evaluations"("requestedByUserId", "createdAt");

ALTER TABLE "maintenance_expectations"
  ADD CONSTRAINT "maintenance_expectations_vehicleId_fkey"
  FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "maintenance_expectations"
  ADD CONSTRAINT "maintenance_expectations_createdByUserId_fkey"
  FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "history_coverage_evaluations"
  ADD CONSTRAINT "history_coverage_evaluations_vehicleId_fkey"
  FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "history_coverage_evaluations"
  ADD CONSTRAINT "history_coverage_evaluations_requestedByUserId_fkey"
  FOREIGN KEY ("requestedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
