-- ENGRAIN Decision Engine: additive, auditable decisions. Cloudflare credentials are
-- never stored here; when unavailable, deterministic rules remain the provider of record.

CREATE TYPE "DecisionCategory" AS ENUM ('MECHANICAL', 'ELECTRICAL', 'DOCUMENT', 'HISTORY_INCONSISTENCY', 'INSUFFICIENT_INFORMATION', 'GENERAL');
CREATE TYPE "DecisionPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "DecisionProviderType" AS ENUM ('CLEF', 'RULE_BASED');
CREATE TYPE "DecisionReviewStatus" AS ENUM ('PENDING_REVIEW', 'ACCEPTED', 'REJECTED');
CREATE TYPE "DecisionSubjectType" AS ENUM ('VEHICLE_INCIDENT', 'DOCUMENT', 'HISTORY');
CREATE TYPE "DecisionDepartment" AS ENUM ('WORKSHOP_MECHANICAL', 'WORKSHOP_ELECTRICAL', 'DOCUMENT_REVIEW', 'OWNER_AND_SUPERVISOR', 'HUMAN_REVIEW');

ALTER TYPE "AuditAction" ADD VALUE 'DECISION_REQUESTED';
ALTER TYPE "AuditAction" ADD VALUE 'DECISION_REVIEWED';

CREATE TABLE "decision_records" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT,
    "organizationId" TEXT,
    "requestedByUserId" TEXT NOT NULL,
    "subjectType" "DecisionSubjectType" NOT NULL,
    "subjectId" VARCHAR(64),
    "inputHash" VARCHAR(64) NOT NULL,
    "category" "DecisionCategory" NOT NULL,
    "priority" "DecisionPriority" NOT NULL,
    "responsibleDepartment" "DecisionDepartment" NOT NULL,
    "recommendedAction" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION,
    "requiresHumanReview" BOOLEAN NOT NULL DEFAULT true,
    "provider" "DecisionProviderType" NOT NULL,
    "model" VARCHAR(160) NOT NULL,
    "providerResponse" JSONB,
    "policyVersion" VARCHAR(64) NOT NULL,
    "fallbackUsed" BOOLEAN NOT NULL DEFAULT false,
    "latencyMs" INTEGER,
    "reviewStatus" "DecisionReviewStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "decision_records_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "decision_records_vehicleId_createdAt_idx" ON "decision_records"("vehicleId", "createdAt");
CREATE INDEX "decision_records_organizationId_createdAt_idx" ON "decision_records"("organizationId", "createdAt");
CREATE INDEX "decision_records_requestedByUserId_createdAt_idx" ON "decision_records"("requestedByUserId", "createdAt");
CREATE INDEX "decision_records_reviewStatus_createdAt_idx" ON "decision_records"("reviewStatus", "createdAt");

ALTER TABLE "decision_records" ADD CONSTRAINT "decision_records_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "decision_records" ADD CONSTRAINT "decision_records_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "decision_records" ADD CONSTRAINT "decision_records_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "decision_records" ADD CONSTRAINT "decision_records_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
