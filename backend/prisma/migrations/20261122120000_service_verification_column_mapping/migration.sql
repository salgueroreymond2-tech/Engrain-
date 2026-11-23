-- Match Prisma's field names. This project maps table names to snake_case but keeps column names camelCase.
ALTER TABLE "maintenance_records"
  RENAME COLUMN "is_simulated" TO "isSimulated";
ALTER TABLE "maintenance_records"
  RENAME COLUMN "content_hash_version" TO "contentHashVersion";

ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "maintenance_record_id" TO "maintenanceRecordId";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "vehicle_id" TO "vehicleId";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "actor_user_id" TO "actorUserId";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "organization_id" TO "organizationId";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "vehicle_dispute_id" TO "vehicleDisputeId";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "model_identifier" TO "modelIdentifier";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "model_version" TO "modelVersion";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "input_hash" TO "inputHash";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "output_hash" TO "outputHash";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "latency_ms" TO "latencyMs";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "is_simulated" TO "isSimulated";
ALTER TABLE "maintenance_service_verifications"
  RENAME COLUMN "created_at" TO "createdAt";

ALTER TABLE "maintenance_verification_evidence"
  RENAME COLUMN "verification_id" TO "verificationId";
ALTER TABLE "maintenance_verification_evidence"
  RENAME COLUMN "evidence_id" TO "evidenceId";
ALTER TABLE "maintenance_verification_evidence"
  RENAME COLUMN "created_at" TO "createdAt";

ALTER TABLE "vehicle_dispute_evidence"
  RENAME COLUMN "dispute_id" TO "disputeId";
ALTER TABLE "vehicle_dispute_evidence"
  RENAME COLUMN "evidence_id" TO "evidenceId";
ALTER TABLE "vehicle_dispute_evidence"
  RENAME COLUMN "created_at" TO "createdAt";
