-- Demo vehicle fixture data must never be mistaken for a real vehicle report.
CREATE TYPE "VehicleStudyMode" AS ENUM ('MANUAL', 'SIMULATED');

ALTER TABLE "vehicles"
ADD COLUMN "isSimulated" BOOLEAN NOT NULL DEFAULT false;

UPDATE "vehicles"
SET "isSimulated" = true
WHERE "vin" = '1HGCM82633A004352' AND "plate" = 'DEMO-001';

ALTER TABLE "vehicle_studies"
ADD COLUMN "mode" "VehicleStudyMode" NOT NULL DEFAULT 'MANUAL';
