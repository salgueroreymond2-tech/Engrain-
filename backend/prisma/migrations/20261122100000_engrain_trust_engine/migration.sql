-- CreateEnum
CREATE TYPE "VehicleTrustState" AS ENUM ('NOT_AVAILABLE', 'OWNER_DECLARED', 'WORKSHOP_RECORDED', 'EVIDENCE_BACKED', 'INDEPENDENTLY_VERIFIED', 'DISPUTED', 'SIMULATED');

-- CreateEnum
CREATE TYPE "EvidenceVerificationType" AS ENUM ('SERVER_HASH', 'HUMAN_REVIEW');

-- CreateEnum
CREATE TYPE "EvidenceVerificationResult" AS ENUM ('MATCH', 'MISMATCH', 'SUPPORTED', 'DISCREPANCY', 'INSUFFICIENT');

-- CreateEnum
CREATE TYPE "WorkshopIdentityStatus" AS ENUM ('PENDING_REVIEW', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "VehicleTrustSignalType" AS ENUM ('MILEAGE_INCONSISTENCY', 'DUPLICATE_RECORD', 'REUSED_EVIDENCE', 'SOURCE_CONFLICT', 'STALE_SOURCE', 'DOCUMENTATION_GAP', 'UNVERIFIED_WORKSHOP', 'PROTECTED_MUTATION_ATTEMPT', 'UNAUTHORIZED_ACCESS', 'TAMPERED_HISTORY');

-- CreateEnum
CREATE TYPE "VehicleTrustSignalStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "VehicleDisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED');

-- AlterEnum
ALTER TYPE "VehicleEventType" ADD VALUE 'VEHICLE_UPDATED';

-- AlterTable
ALTER TABLE "service_evidence" ADD COLUMN     "vehicleId" TEXT;

-- CreateTable
CREATE TABLE "evidence_verifications" (
    "id" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "type" "EvidenceVerificationType" NOT NULL,
    "result" "EvidenceVerificationResult" NOT NULL,
    "observedSha256" VARCHAR(64),
    "reviewerUserId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workshop_identity_verifications" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "status" "WorkshopIdentityStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "method" VARCHAR(80) NOT NULL,
    "referenceHash" VARCHAR(64),
    "note" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "validUntil" TIMESTAMP(3),

    CONSTRAINT "workshop_identity_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_trust_signals" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "type" "VehicleTrustSignalType" NOT NULL,
    "status" "VehicleTrustSignalStatus" NOT NULL DEFAULT 'OPEN',
    "fingerprint" VARCHAR(64) NOT NULL,
    "sourceEntityType" VARCHAR(80),
    "sourceEntityId" VARCHAR(64),
    "details" JSONB,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "occurrenceCount" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "vehicle_trust_signals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_disputes" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "openedByUserId" TEXT NOT NULL,
    "organizationId" TEXT,
    "targetEntityType" VARCHAR(80),
    "targetEntityId" VARCHAR(64),
    "reason" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL,
    "status" "VehicleDisputeStatus" NOT NULL DEFAULT 'OPEN',
    "reviewedByUserId" TEXT,
    "reviewSummary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "vehicle_disputes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_history_audits" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "actorUserId" TEXT,
    "organizationId" TEXT,
    "action" VARCHAR(80) NOT NULL,
    "entityType" VARCHAR(80) NOT NULL,
    "entityId" VARCHAR(64) NOT NULL,
    "snapshotHash" VARCHAR(64) NOT NULL,
    "previousHash" VARCHAR(64),
    "entryHash" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_history_audits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "evidence_verifications_evidenceId_createdAt_idx" ON "evidence_verifications"("evidenceId", "createdAt");

-- CreateIndex
CREATE INDEX "evidence_verifications_vehicleId_createdAt_idx" ON "evidence_verifications"("vehicleId", "createdAt");

-- CreateIndex
CREATE INDEX "workshop_identity_verifications_organizationId_status_valid_idx" ON "workshop_identity_verifications"("organizationId", "status", "validUntil");

-- CreateIndex
CREATE INDEX "workshop_identity_verifications_requestedAt_idx" ON "workshop_identity_verifications"("requestedAt");

-- CreateIndex
CREATE INDEX "vehicle_trust_signals_vehicleId_status_firstSeenAt_idx" ON "vehicle_trust_signals"("vehicleId", "status", "firstSeenAt");

-- CreateIndex
CREATE INDEX "vehicle_trust_signals_type_firstSeenAt_idx" ON "vehicle_trust_signals"("type", "firstSeenAt");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_trust_signals_vehicleId_fingerprint_key" ON "vehicle_trust_signals"("vehicleId", "fingerprint");

-- CreateIndex
CREATE INDEX "vehicle_disputes_vehicleId_status_createdAt_idx" ON "vehicle_disputes"("vehicleId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "vehicle_disputes_targetEntityType_targetEntityId_idx" ON "vehicle_disputes"("targetEntityType", "targetEntityId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_history_audits_entryHash_key" ON "vehicle_history_audits"("entryHash");

-- CreateIndex
CREATE INDEX "vehicle_history_audits_vehicleId_createdAt_idx" ON "vehicle_history_audits"("vehicleId", "createdAt");

-- CreateIndex
CREATE INDEX "vehicle_history_audits_entityType_entityId_idx" ON "vehicle_history_audits"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_history_audits_vehicleId_sequence_key" ON "vehicle_history_audits"("vehicleId", "sequence");

-- CreateIndex
CREATE INDEX "service_evidence_vehicleId_createdAt_idx" ON "service_evidence"("vehicleId", "createdAt");

-- CreateIndex
CREATE INDEX "service_evidence_sha256_idx" ON "service_evidence"("sha256");

-- AddForeignKey
ALTER TABLE "service_evidence" ADD CONSTRAINT "service_evidence_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_verifications" ADD CONSTRAINT "evidence_verifications_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "service_evidence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_verifications" ADD CONSTRAINT "evidence_verifications_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_verifications" ADD CONSTRAINT "evidence_verifications_reviewerUserId_fkey" FOREIGN KEY ("reviewerUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workshop_identity_verifications" ADD CONSTRAINT "workshop_identity_verifications_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workshop_identity_verifications" ADD CONSTRAINT "workshop_identity_verifications_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workshop_identity_verifications" ADD CONSTRAINT "workshop_identity_verifications_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_trust_signals" ADD CONSTRAINT "vehicle_trust_signals_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_disputes" ADD CONSTRAINT "vehicle_disputes_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_disputes" ADD CONSTRAINT "vehicle_disputes_openedByUserId_fkey" FOREIGN KEY ("openedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_disputes" ADD CONSTRAINT "vehicle_disputes_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_history_audits" ADD CONSTRAINT "vehicle_history_audits_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_history_audits" ADD CONSTRAINT "vehicle_history_audits_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_history_audits" ADD CONSTRAINT "vehicle_history_audits_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Ordinary application roles cannot mutate or delete the audit chain.
-- A privileged database owner may still alter the table or this trigger.
CREATE OR REPLACE FUNCTION prevent_vehicle_history_audit_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'vehicle_history_audits is append-only';
END;
$$;

CREATE TRIGGER vehicle_history_audit_append_only
BEFORE UPDATE OR DELETE ON "vehicle_history_audits"
FOR EACH ROW EXECUTE FUNCTION prevent_vehicle_history_audit_mutation();