-- Add a persisted distinction between real provider execution, local demo fallback and no execution.
ALTER TYPE "VehicleTriageProvider" ADD VALUE 'UNAVAILABLE';

CREATE TYPE "VehicleTriageExecutionMode" AS ENUM ('REAL', 'DEMO', 'UNAVAILABLE');

ALTER TABLE "vehicle_triage_evaluations"
  ADD COLUMN "executionMode" "VehicleTriageExecutionMode" NOT NULL DEFAULT 'DEMO',
  ADD COLUMN "modeReason" VARCHAR(80) NOT NULL DEFAULT 'LEGACY_IMPORT',
  ADD COLUMN "maintenanceProbabilities" JSONB,
  ADD COLUMN "urgencyConfidence" DOUBLE PRECISION,
  ADD COLUMN "uncertaintyReason" VARCHAR(240),
  ADD COLUMN "demoRuleId" VARCHAR(80);

UPDATE "vehicle_triage_evaluations"
SET
  "executionMode" = CASE WHEN "provider" = 'TYPESAFE' THEN 'REAL'::"VehicleTriageExecutionMode" ELSE 'DEMO'::"VehicleTriageExecutionMode" END,
  "modeReason" = CASE WHEN "provider" = 'TYPESAFE' THEN 'LEGACY_REAL_RESULT' ELSE 'LEGACY_LOCAL_RULES' END,
  "maintenanceProbabilities" = CASE WHEN "provider" = 'TYPESAFE' THEN "outputSnapshot" #> '{jev,maintenanceProbabilities}' ELSE NULL END,
  "urgencyConfidence" = CASE WHEN "provider" = 'TYPESAFE' THEN ("outputSnapshot" #>> '{jev,urgencyConfidence}')::DOUBLE PRECISION ELSE NULL END;

ALTER TABLE "vehicle_triage_evaluations"
  ALTER COLUMN "executionMode" DROP DEFAULT,
  ALTER COLUMN "modeReason" DROP DEFAULT,
  ALTER COLUMN "model" DROP NOT NULL,
  ALTER COLUMN "modelVersion" DROP NOT NULL,
  ALTER COLUMN "urgencyProbabilities" DROP NOT NULL;

UPDATE "data_inventory"
SET
  "purpose" = 'Conservar reportes de triage, modo de ejecución, salida y probabilidades disponibles, reglas preventivas y revisiones humanas para orientar atención; los modos DEMO y UNAVAILABLE se distinguen de una respuesta real.',
  "dataCategories" = '["technical problem description", "reported mileage", "OBD codes", "symptoms", "report origin", "execution mode", "model probabilities when supplied", "demo rule identifier", "review history", "request hash"]'::jsonb,
  "safeguards" = '["JWT", "vehicle and organization authorization", "rate limit", "input/output SHA-256 hashes", "prompt injection blocking", "external text minimization", "human oversight", "demo labeling", "probability fields remain null when not supplied", "unavailable mode does not execute local rules"]'::jsonb,
  "externalRecipients" = '["TypeSafe AI receives only minimized technical report text when JEV_MODE permits a real request, JEV_PROVIDER=typesafe, TYPESAFE_ENABLED, server credentials and explicit ACTIVE model approval are all present; demo and unavailable modes send nothing"]'::jsonb
WHERE "assetKey" = 'vehicle-triage-evaluations';
