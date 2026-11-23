ALTER TYPE "AIDecisionLogType" ADD VALUE 'SERVICE_CONSISTENCY_ANALYSIS';

CREATE TYPE "MaintenanceVerificationKind" AS ENUM (
  'OWNER_RECEIPT',
  'THIRD_PARTY_CORROBORATION',
  'INDEPENDENT_INSPECTION',
  'AI_CONSISTENCY_ANALYSIS',
  'DISPUTE'
);

CREATE TYPE "MaintenanceVerificationOutcome" AS ENUM (
  'RECEIVED',
  'NOT_RECEIVED',
  'SUPPORTED',
  'DISCREPANCY',
  'INSUFFICIENT',
  'FLAGGED'
);

ALTER TABLE "maintenance_records"
  ADD COLUMN "is_simulated" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "content_hash_version" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE "maintenance_service_verifications" (
  "id" TEXT NOT NULL,
  "maintenance_record_id" TEXT NOT NULL,
  "vehicle_id" TEXT NOT NULL,
  "actor_user_id" TEXT NOT NULL,
  "organization_id" TEXT,
  "vehicle_dispute_id" TEXT,
  "kind" "MaintenanceVerificationKind" NOT NULL,
  "outcome" "MaintenanceVerificationOutcome" NOT NULL,
  "note" TEXT,
  "provider" VARCHAR(80),
  "model_identifier" VARCHAR(160),
  "model_version" VARCHAR(160),
  "input_hash" VARCHAR(64),
  "output_hash" VARCHAR(64),
  "latency_ms" INTEGER,
  "is_simulated" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "maintenance_service_verifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "maintenance_service_verifications_maintenance_record_id_fkey" FOREIGN KEY ("maintenance_record_id") REFERENCES "maintenance_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "maintenance_service_verifications_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "maintenance_service_verifications_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "maintenance_service_verifications_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "maintenance_service_verifications_vehicle_dispute_id_fkey" FOREIGN KEY ("vehicle_dispute_id") REFERENCES "vehicle_disputes"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "maintenance_verification_evidence" (
  "id" TEXT NOT NULL,
  "verification_id" TEXT NOT NULL,
  "evidence_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "maintenance_verification_evidence_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "maintenance_verification_evidence_verification_id_fkey" FOREIGN KEY ("verification_id") REFERENCES "maintenance_service_verifications"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "maintenance_verification_evidence_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "service_evidence"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "vehicle_dispute_evidence" (
  "id" TEXT NOT NULL,
  "dispute_id" TEXT NOT NULL,
  "evidence_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "vehicle_dispute_evidence_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "vehicle_dispute_evidence_dispute_id_fkey" FOREIGN KEY ("dispute_id") REFERENCES "vehicle_disputes"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "vehicle_dispute_evidence_evidence_id_fkey" FOREIGN KEY ("evidence_id") REFERENCES "service_evidence"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "maintenance_verification_evidence_verification_id_evidence_id_key" ON "maintenance_verification_evidence"("verification_id", "evidence_id");
CREATE INDEX "maintenance_verification_evidence_evidence_id_idx" ON "maintenance_verification_evidence"("evidence_id");
CREATE UNIQUE INDEX "vehicle_dispute_evidence_dispute_id_evidence_id_key" ON "vehicle_dispute_evidence"("dispute_id", "evidence_id");
CREATE INDEX "vehicle_dispute_evidence_evidence_id_idx" ON "vehicle_dispute_evidence"("evidence_id");
CREATE INDEX "maintenance_service_verifications_maintenance_record_id_created_at_idx" ON "maintenance_service_verifications"("maintenance_record_id", "created_at");
CREATE INDEX "maintenance_service_verifications_vehicle_id_created_at_idx" ON "maintenance_service_verifications"("vehicle_id", "created_at");
CREATE INDEX "maintenance_service_verifications_actor_user_id_created_at_idx" ON "maintenance_service_verifications"("actor_user_id", "created_at");
CREATE INDEX "maintenance_service_verifications_organization_id_created_at_idx" ON "maintenance_service_verifications"("organization_id", "created_at");
CREATE INDEX "maintenance_service_verifications_kind_outcome_created_at_idx" ON "maintenance_service_verifications"("kind", "outcome", "created_at");

CREATE FUNCTION prevent_service_verification_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'service verification records are append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER maintenance_service_verifications_append_only
  BEFORE UPDATE OR DELETE ON "maintenance_service_verifications"
  FOR EACH ROW EXECUTE FUNCTION prevent_service_verification_mutation();

CREATE TRIGGER maintenance_verification_evidence_append_only
  BEFORE UPDATE OR DELETE ON "maintenance_verification_evidence"
  FOR EACH ROW EXECUTE FUNCTION prevent_service_verification_mutation();

CREATE TRIGGER vehicle_dispute_evidence_append_only
  BEFORE UPDATE OR DELETE ON "vehicle_dispute_evidence"
  FOR EACH ROW EXECUTE FUNCTION prevent_service_verification_mutation();
