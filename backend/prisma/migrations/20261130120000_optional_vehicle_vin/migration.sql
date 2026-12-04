-- Allows a vehicle to be registered with a plate while its VIN is unknown.
-- PostgreSQL's existing unique index still prevents duplicate non-null VINs.
ALTER TABLE "vehicles" ALTER COLUMN "vin" DROP NOT NULL;
