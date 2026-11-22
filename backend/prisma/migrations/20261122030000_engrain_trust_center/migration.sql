-- ENGRAIN Trust Center: immutable governance metadata and human oversight.
-- This migration never stores AI credentials, prompts, full model outputs, or evidence binaries.

CREATE TYPE "AIProviderType" AS ENUM ('LOCAL_RULES', 'LOCAL_EVIDENCE', 'DEEPSEEK', 'CLOUDFLARE_WORKERS_AI');
CREATE TYPE "AIModelRegistryStatus" AS ENUM ('PENDING_REVIEW', 'ACTIVE', 'SUSPENDED', 'RETIRED');
CREATE TYPE "AIDecisionLogType" AS ENUM ('VEHICLE_DECISION', 'RAG_RESPONSE', 'DIAGNOSTIC_ANALYSIS', 'DOCUMENT_CLASSIFICATION');
CREATE TYPE "AIExecutionStatus" AS ENUM ('COMPLETED', 'FAILED', 'BLOCKED');
CREATE TYPE "AIHumanReviewOutcome" AS ENUM ('ACCEPTED', 'REJECTED', 'ESCALATED');
CREATE TYPE "RiskSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "RiskStatus" AS ENUM ('OPEN', 'MITIGATING', 'ACCEPTED', 'CLOSED');
CREATE TYPE "DataClassification" AS ENUM ('PUBLIC', 'INTERNAL', 'CONFIDENTIAL', 'SENSITIVE', 'RESTRICTED');
CREATE TYPE "GovernancePolicyStatus" AS ENUM ('DRAFT', 'ACTIVE', 'RETIRED');

ALTER TYPE "AuditAction" ADD VALUE 'GOVERNANCE_MODEL_REGISTERED';
ALTER TYPE "AuditAction" ADD VALUE 'GOVERNANCE_POLICY_VIEWED';
ALTER TYPE "AuditAction" ADD VALUE 'GOVERNANCE_RISK_VIEWED';
ALTER TYPE "AuditAction" ADD VALUE 'GOVERNANCE_AI_LOG_VIEWED';
ALTER TYPE "AuditAction" ADD VALUE 'GOVERNANCE_DATA_INVENTORY_VIEWED';
ALTER TYPE "AuditAction" ADD VALUE 'GOVERNANCE_AUDIT_LOG_VIEWED';
ALTER TYPE "AuditAction" ADD VALUE 'GOVERNANCE_HUMAN_REVIEWED';

CREATE TABLE "ai_model_registry" (
    "id" TEXT NOT NULL,
    "provider" "AIProviderType" NOT NULL,
    "modelIdentifier" VARCHAR(160) NOT NULL,
    "version" VARCHAR(160) NOT NULL,
    "purpose" TEXT NOT NULL,
    "limitations" TEXT NOT NULL,
    "permittedDataCategories" JSONB NOT NULL,
    "externalProcessing" BOOLEAN NOT NULL DEFAULT false,
    "status" "AIModelRegistryStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ai_model_registry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_decision_logs" (
    "id" TEXT NOT NULL,
    "modelRegistryId" TEXT NOT NULL,
    "aiQueryLogId" TEXT,
    "decisionRecordId" TEXT,
    "requestedByUserId" TEXT,
    "organizationId" TEXT,
    "vehicleId" TEXT,
    "type" "AIDecisionLogType" NOT NULL,
    "executionStatus" "AIExecutionStatus" NOT NULL,
    "inputHash" VARCHAR(64) NOT NULL,
    "outputHash" VARCHAR(64),
    "outcomeCode" VARCHAR(160),
    "authorizedContextOnly" BOOLEAN NOT NULL DEFAULT true,
    "personalDataMinimized" BOOLEAN NOT NULL DEFAULT true,
    "promptInjectionDetected" BOOLEAN NOT NULL DEFAULT false,
    "toolAccessScope" VARCHAR(80) NOT NULL DEFAULT 'READ_ONLY_AUTHORIZED_CONTEXT',
    "fallbackUsed" BOOLEAN NOT NULL DEFAULT false,
    "latencyMs" INTEGER,
    "riskFlags" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_decision_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_human_reviews" (
    "id" TEXT NOT NULL,
    "decisionLogId" TEXT NOT NULL,
    "reviewerUserId" TEXT NOT NULL,
    "outcome" "AIHumanReviewOutcome" NOT NULL,
    "rationale" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_human_reviews_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "risk_registry" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "severity" "RiskSeverity" NOT NULL,
    "status" "RiskStatus" NOT NULL DEFAULT 'OPEN',
    "mitigationPlan" TEXT NOT NULL,
    "residualRisk" TEXT,
    "ownerUserId" TEXT,
    "reviewDueAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "risk_registry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "data_inventory" (
    "id" TEXT NOT NULL,
    "assetKey" VARCHAR(120) NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "purpose" TEXT NOT NULL,
    "dataCategories" JSONB NOT NULL,
    "classification" "DataClassification" NOT NULL,
    "storageLocation" VARCHAR(180) NOT NULL,
    "residencyNote" TEXT NOT NULL,
    "accessRoles" JSONB NOT NULL,
    "externalRecipients" JSONB,
    "retentionNote" TEXT NOT NULL,
    "safeguards" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "data_inventory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "governance_policies" (
    "id" TEXT NOT NULL,
    "policyKey" VARCHAR(120) NOT NULL,
    "version" VARCHAR(80) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "scope" VARCHAR(120) NOT NULL,
    "content" TEXT NOT NULL,
    "status" "GovernancePolicyStatus" NOT NULL DEFAULT 'DRAFT',
    "effectiveAt" TIMESTAMP(3),
    "approvedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "governance_policies_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ai_model_registry_provider_modelIdentifier_version_key" ON "ai_model_registry"("provider", "modelIdentifier", "version");
CREATE INDEX "ai_model_registry_status_provider_idx" ON "ai_model_registry"("status", "provider");
CREATE UNIQUE INDEX "ai_decision_logs_aiQueryLogId_key" ON "ai_decision_logs"("aiQueryLogId");
CREATE UNIQUE INDEX "ai_decision_logs_decisionRecordId_key" ON "ai_decision_logs"("decisionRecordId");
CREATE INDEX "ai_decision_logs_modelRegistryId_createdAt_idx" ON "ai_decision_logs"("modelRegistryId", "createdAt");
CREATE INDEX "ai_decision_logs_requestedByUserId_createdAt_idx" ON "ai_decision_logs"("requestedByUserId", "createdAt");
CREATE INDEX "ai_decision_logs_organizationId_createdAt_idx" ON "ai_decision_logs"("organizationId", "createdAt");
CREATE INDEX "ai_decision_logs_vehicleId_createdAt_idx" ON "ai_decision_logs"("vehicleId", "createdAt");
CREATE INDEX "ai_decision_logs_type_executionStatus_createdAt_idx" ON "ai_decision_logs"("type", "executionStatus", "createdAt");
CREATE INDEX "ai_human_reviews_decisionLogId_createdAt_idx" ON "ai_human_reviews"("decisionLogId", "createdAt");
CREATE INDEX "ai_human_reviews_reviewerUserId_createdAt_idx" ON "ai_human_reviews"("reviewerUserId", "createdAt");
CREATE UNIQUE INDEX "risk_registry_code_key" ON "risk_registry"("code");
CREATE INDEX "risk_registry_status_severity_idx" ON "risk_registry"("status", "severity");
CREATE INDEX "risk_registry_reviewDueAt_idx" ON "risk_registry"("reviewDueAt");
CREATE UNIQUE INDEX "data_inventory_assetKey_key" ON "data_inventory"("assetKey");
CREATE INDEX "data_inventory_classification_idx" ON "data_inventory"("classification");
CREATE UNIQUE INDEX "governance_policies_policyKey_version_key" ON "governance_policies"("policyKey", "version");
CREATE INDEX "governance_policies_status_effectiveAt_idx" ON "governance_policies"("status", "effectiveAt");

ALTER TABLE "ai_model_registry" ADD CONSTRAINT "ai_model_registry_approvedByUserId_fkey" FOREIGN KEY ("approvedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_decision_logs" ADD CONSTRAINT "ai_decision_logs_modelRegistryId_fkey" FOREIGN KEY ("modelRegistryId") REFERENCES "ai_model_registry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ai_decision_logs" ADD CONSTRAINT "ai_decision_logs_aiQueryLogId_fkey" FOREIGN KEY ("aiQueryLogId") REFERENCES "ai_query_logs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_decision_logs" ADD CONSTRAINT "ai_decision_logs_decisionRecordId_fkey" FOREIGN KEY ("decisionRecordId") REFERENCES "decision_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_decision_logs" ADD CONSTRAINT "ai_decision_logs_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_decision_logs" ADD CONSTRAINT "ai_decision_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_decision_logs" ADD CONSTRAINT "ai_decision_logs_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_human_reviews" ADD CONSTRAINT "ai_human_reviews_decisionLogId_fkey" FOREIGN KEY ("decisionLogId") REFERENCES "ai_decision_logs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ai_human_reviews" ADD CONSTRAINT "ai_human_reviews_reviewerUserId_fkey" FOREIGN KEY ("reviewerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "risk_registry" ADD CONSTRAINT "risk_registry_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "governance_policies" ADD CONSTRAINT "governance_policies_approvedByUserId_fkey" FOREIGN KEY ("approvedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
