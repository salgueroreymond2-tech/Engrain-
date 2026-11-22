-- Vehicle Intelligence studies are immutable snapshots. Refreshes append section versions.
CREATE TYPE "VehicleStudyStatus" AS ENUM ('IN_PROGRESS', 'PARTIAL', 'COMPLETE', 'FAILED');
CREATE TYPE "VehicleStudySectionKey" AS ENUM ('IDENTIFICATION', 'REGISTRY', 'TAX', 'MARCHAMO', 'INFRACTIONS', 'INSPECTION', 'MAINTENANCE', 'REPAIRS', 'DIAGNOSTICS', 'MILEAGE', 'INCONSISTENCIES', 'ALERTS');
CREATE TYPE "VehicleStudySectionStatus" AS ENUM ('AVAILABLE', 'PARTIAL', 'MANUAL_REQUIRED', 'SOURCE_UNAVAILABLE', 'NO_ENGRAIN_DATA', 'NOT_FOUND', 'SIMULATED_ONLY');

ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'VEHICLE_STUDY_VIEWED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'VEHICLE_STUDY_SOURCES_VIEWED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'VEHICLE_STUDY_REPORT_DOWNLOADED';

CREATE TABLE "vehicle_studies" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "requestedByUserId" TEXT NOT NULL,
    "plateHash" VARCHAR(64) NOT NULL,
    "status" "VehicleStudyStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "isSimulated" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "vehicle_studies_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "vehicle_study_sections" (
    "id" TEXT NOT NULL,
    "studyId" TEXT NOT NULL,
    "key" "VehicleStudySectionKey" NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" "VehicleStudySectionStatus" NOT NULL,
    "source" VARCHAR(120) NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMP(3),
    "provenance" VARCHAR(80) NOT NULL,
    "result" JSONB,
    "warnings" JSONB,
    "isSimulated" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "vehicle_study_sections_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "vehicle_study_sources" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "sourceEntityType" VARCHAR(80) NOT NULL,
    "sourceEntityId" VARCHAR(64),
    "sourceName" VARCHAR(160) NOT NULL,
    "provenance" VARCHAR(80) NOT NULL,
    "availability" VARCHAR(40) NOT NULL,
    "observedAt" TIMESTAMP(3),
    "validUntil" TIMESTAMP(3),
    "result" JSONB,
    "evidenceRefs" JSONB,
    "warnings" JSONB,
    "isSimulated" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "vehicle_study_sources_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "vehicle_study_shares" (
    "id" TEXT NOT NULL,
    "studyId" TEXT NOT NULL,
    "passportId" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "sectionKeys" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "vehicle_study_shares_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "vehicle_study_sections_studyId_key_version_key" ON "vehicle_study_sections"("studyId", "key", "version");
CREATE UNIQUE INDEX "vehicle_study_shares_passportId_key" ON "vehicle_study_shares"("passportId");
CREATE INDEX "vehicle_studies_vehicleId_createdAt_idx" ON "vehicle_studies"("vehicleId", "createdAt");
CREATE INDEX "vehicle_studies_requestedByUserId_createdAt_idx" ON "vehicle_studies"("requestedByUserId", "createdAt");
CREATE INDEX "vehicle_study_sections_studyId_key_version_idx" ON "vehicle_study_sections"("studyId", "key", "version");
CREATE INDEX "vehicle_study_sections_key_checkedAt_idx" ON "vehicle_study_sections"("key", "checkedAt");
CREATE INDEX "vehicle_study_sources_sectionId_observedAt_idx" ON "vehicle_study_sources"("sectionId", "observedAt");
CREATE INDEX "vehicle_study_sources_sourceEntityType_sourceEntityId_idx" ON "vehicle_study_sources"("sourceEntityType", "sourceEntityId");
CREATE INDEX "vehicle_study_shares_studyId_createdAt_idx" ON "vehicle_study_shares"("studyId", "createdAt");

ALTER TABLE "vehicle_studies" ADD CONSTRAINT "vehicle_studies_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicle_studies" ADD CONSTRAINT "vehicle_studies_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vehicle_study_sections" ADD CONSTRAINT "vehicle_study_sections_studyId_fkey" FOREIGN KEY ("studyId") REFERENCES "vehicle_studies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicle_study_sources" ADD CONSTRAINT "vehicle_study_sources_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "vehicle_study_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicle_study_shares" ADD CONSTRAINT "vehicle_study_shares_studyId_fkey" FOREIGN KEY ("studyId") REFERENCES "vehicle_studies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicle_study_shares" ADD CONSTRAINT "vehicle_study_shares_passportId_fkey" FOREIGN KEY ("passportId") REFERENCES "vehicle_passports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicle_study_shares" ADD CONSTRAINT "vehicle_study_shares_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
