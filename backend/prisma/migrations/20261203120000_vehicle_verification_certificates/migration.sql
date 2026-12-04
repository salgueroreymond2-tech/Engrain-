CREATE TYPE "VehicleVerificationStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'ISSUED', 'REVOKED', 'SUPERSEDED');

CREATE TABLE "vehicle_verification_certificates" (
    "id" TEXT NOT NULL,
    "seriesId" VARCHAR(32) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "vehicleId" TEXT NOT NULL,
    "workshopId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "workOrderId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "reviewedByUserId" TEXT,
    "revokedByUserId" TEXT,
    "status" "VehicleVerificationStatus" NOT NULL DEFAULT 'DRAFT',
    "publicToken" VARCHAR(64) NOT NULL,
    "publicAccessRevokedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "issuedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "revocationReason" VARCHAR(500),
    "inspectedAt" TIMESTAMP(3),
    "findings" TEXT,
    "limitations" TEXT,
    "checklist" JSONB NOT NULL,
    "snapshot" JSONB,
    "snapshotHash" VARCHAR(64),
    "signature" VARCHAR(128),
    "signatureKeyVersion" INTEGER NOT NULL DEFAULT 1,
    "supersedesId" VARCHAR(32),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "vehicle_verification_certificates_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "vehicle_verification_certificates_publicToken_key" ON "vehicle_verification_certificates"("publicToken");
CREATE UNIQUE INDEX "vehicle_verification_certificates_seriesId_version_key" ON "vehicle_verification_certificates"("seriesId", "version");
CREATE INDEX "vehicle_verification_certificates_vehicleId_status_issuedAt_idx" ON "vehicle_verification_certificates"("vehicleId", "status", "issuedAt");
CREATE INDEX "vehicle_verification_certificates_organizationId_status_createdAt_idx" ON "vehicle_verification_certificates"("organizationId", "status", "createdAt");
CREATE INDEX "vehicle_verification_certificates_workshopId_createdAt_idx" ON "vehicle_verification_certificates"("workshopId", "createdAt");

ALTER TABLE "vehicle_verification_certificates" ADD CONSTRAINT "vehicle_verification_certificates_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vehicle_verification_certificates" ADD CONSTRAINT "vehicle_verification_certificates_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "workshops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vehicle_verification_certificates" ADD CONSTRAINT "vehicle_verification_certificates_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vehicle_verification_certificates" ADD CONSTRAINT "vehicle_verification_certificates_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "work_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "vehicle_verification_certificates" ADD CONSTRAINT "vehicle_verification_certificates_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vehicle_verification_certificates" ADD CONSTRAINT "vehicle_verification_certificates_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "vehicle_verification_certificates" ADD CONSTRAINT "vehicle_verification_certificates_revokedByUserId_fkey" FOREIGN KEY ("revokedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
