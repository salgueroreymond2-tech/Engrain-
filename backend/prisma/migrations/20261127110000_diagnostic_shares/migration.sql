-- Report-level grants do not grant access to the vehicle or its other records.
-- Revocation updates the grant; reports, work orders and evidence are retained.
CREATE TABLE "diagnostic_shares" (
  "id" TEXT NOT NULL,
  "diagnosticId" TEXT NOT NULL,
  "workshopId" TEXT NOT NULL,
  "grantedById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "diagnostic_shares_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "diagnostic_shares_diagnosticId_workshopId_key" ON "diagnostic_shares"("diagnosticId", "workshopId");
CREATE INDEX "diagnostic_shares_workshopId_revokedAt_idx" ON "diagnostic_shares"("workshopId", "revokedAt");
ALTER TABLE "diagnostic_shares" ADD CONSTRAINT "diagnostic_shares_diagnosticId_fkey" FOREIGN KEY ("diagnosticId") REFERENCES "diagnostic_scans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "diagnostic_shares" ADD CONSTRAINT "diagnostic_shares_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "workshops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "diagnostic_shares" ADD CONSTRAINT "diagnostic_shares_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
