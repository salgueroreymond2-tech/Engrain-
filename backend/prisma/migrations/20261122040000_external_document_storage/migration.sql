ALTER TABLE "vehicle_external_records"
ADD COLUMN "storageKey" VARCHAR(512);

CREATE UNIQUE INDEX "vehicle_external_records_storageKey_key"
ON "vehicle_external_records"("storageKey");
