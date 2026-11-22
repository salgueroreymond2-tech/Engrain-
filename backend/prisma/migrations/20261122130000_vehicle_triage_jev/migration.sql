-- CreateEnum
CREATE TYPE "VehicleTriageReportSource" AS ENUM ('OWNER', 'WORKSHOP', 'OBD2', 'SIMULATOR');

-- CreateEnum
CREATE TYPE "VehicleTriageProvider" AS ENUM ('TYPESAFE', 'RULE_BASED');

-- CreateEnum
CREATE TYPE "VehicleTriageMaintenanceType" AS ENUM ('PREVENTIVE', 'CORRECTIVE_MINOR', 'CORRECTIVE_CRITICAL', 'WARRANTY_INSPECTION', 'INSUFFICIENT_INFORMATION');

-- CreateEnum
CREATE TYPE "VehicleTriageReviewStatus" AS ENUM ('PENDING_HUMAN_REVIEW', 'REVIEWED');

-- AlterEnum
ALTER TYPE "AIProviderType" ADD VALUE 'TYPESAFE';

-- AlterEnum
ALTER TYPE "AIDecisionLogType" ADD VALUE 'VEHICLE_TRIAGE';

-- AlterTable
ALTER TABLE "ai_human_reviews" ADD COLUMN     "confirmedMaintenanceType" "VehicleTriageMaintenanceType";

-- CreateTable
CREATE TABLE "vehicle_triage_evaluations" (
    "id" TEXT NOT NULL,
    "decisionLogId" TEXT,
    "vehicleId" TEXT,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT,
    "workOrderId" TEXT,
    "reportSource" "VehicleTriageReportSource" NOT NULL,
    "isSimulated" BOOLEAN NOT NULL DEFAULT false,
    "inputSnapshot" JSONB NOT NULL,
    "provider" "VehicleTriageProvider" NOT NULL,
    "model" VARCHAR(160) NOT NULL,
    "modelVersion" VARCHAR(160) NOT NULL,
    "maintenanceType" "VehicleTriageMaintenanceType" NOT NULL,
    "maintenanceConfidence" DOUBLE PRECISION,
    "urgencyScore" DOUBLE PRECISION,
    "urgencyProbabilities" JSONB NOT NULL,
    "roadSafetyRisk" DOUBLE PRECISION,
    "towingProbability" DOUBLE PRECISION,
    "requiresHumanReview" BOOLEAN NOT NULL DEFAULT true,
    "safetyAlert" BOOLEAN NOT NULL DEFAULT false,
    "manualFallback" BOOLEAN NOT NULL DEFAULT false,
    "fallbackReason" VARCHAR(80),
    "deterministicPolicyFlags" JSONB NOT NULL,
    "warnings" JSONB NOT NULL,
    "reviewStatus" "VehicleTriageReviewStatus" NOT NULL DEFAULT 'PENDING_HUMAN_REVIEW',
    "requestHash" VARCHAR(64) NOT NULL,
    "outputSnapshot" JSONB NOT NULL,
    "latencyMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "vehicle_triage_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_triage_evaluations_decisionLogId_key" ON "vehicle_triage_evaluations"("decisionLogId");

-- CreateIndex
CREATE INDEX "vehicle_triage_evaluations_vehicleId_createdAt_idx" ON "vehicle_triage_evaluations"("vehicleId", "createdAt");

-- CreateIndex
CREATE INDEX "vehicle_triage_evaluations_organizationId_createdAt_idx" ON "vehicle_triage_evaluations"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "vehicle_triage_evaluations_userId_createdAt_idx" ON "vehicle_triage_evaluations"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "vehicle_triage_evaluations_reviewStatus_createdAt_idx" ON "vehicle_triage_evaluations"("reviewStatus", "createdAt");

-- AddForeignKey
ALTER TABLE "vehicle_triage_evaluations" ADD CONSTRAINT "vehicle_triage_evaluations_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_triage_evaluations" ADD CONSTRAINT "vehicle_triage_evaluations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_triage_evaluations" ADD CONSTRAINT "vehicle_triage_evaluations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_triage_evaluations" ADD CONSTRAINT "vehicle_triage_evaluations_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "work_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_triage_evaluations" ADD CONSTRAINT "vehicle_triage_evaluations_decisionLogId_fkey" FOREIGN KEY ("decisionLogId") REFERENCES "ai_decision_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
