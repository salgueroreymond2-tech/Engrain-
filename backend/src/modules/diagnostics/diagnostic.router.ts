import { Router } from "express";

import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { trustQueryRateLimit } from "../trust-engine/trust-rate-limit";
import { createDiagnosticObservation, getDiagnostic, getDiagnosticMeasurements, getMeasurementSeries, listDiagnosticObservations, listDiagnostics, listDiagnosticShares, listScannerWorkshops, listSharedDiagnostics, revokeDiagnosticShare, shareDiagnostic, simulateDiagnostic } from "./diagnostic.controller";
import { diagnosticIdSchema, diagnosticObservationSchema, diagnosticShareParamsSchema, diagnosticShareSchema, measurementSeriesSchema, shareIdParamsSchema, simulateDiagnosticSchema, vehicleIdSchema } from "./diagnostic.schemas";

export const vehicleDiagnosticRouter = Router();
export const diagnosticRouter = Router();

vehicleDiagnosticRouter.use(authenticate);
vehicleDiagnosticRouter.get("/:id/diagnostics", validate(vehicleIdSchema, "params"), listDiagnostics);
vehicleDiagnosticRouter.post("/:id/diagnostics/simulations", trustQueryRateLimit, validate(vehicleIdSchema, "params"), validate(simulateDiagnosticSchema), simulateDiagnostic);
vehicleDiagnosticRouter.get("/:id/diagnostics/measurements", validate(vehicleIdSchema, "params"), validate(measurementSeriesSchema, "query"), getMeasurementSeries);

diagnosticRouter.use(authenticate);
diagnosticRouter.get("/workshop-directory", trustQueryRateLimit, listScannerWorkshops);
diagnosticRouter.get("/shared-with-me", trustQueryRateLimit, listSharedDiagnostics);
diagnosticRouter.post("/shares/:shareId/observations", trustQueryRateLimit, validate(shareIdParamsSchema, "params"), validate(diagnosticObservationSchema), createDiagnosticObservation);
diagnosticRouter.get("/:id/observations", trustQueryRateLimit, validate(diagnosticIdSchema, "params"), listDiagnosticObservations);
diagnosticRouter.get("/:id/shares", trustQueryRateLimit, validate(diagnosticIdSchema, "params"), listDiagnosticShares);
diagnosticRouter.post("/:id/shares", trustQueryRateLimit, validate(diagnosticIdSchema, "params"), validate(diagnosticShareSchema), shareDiagnostic);
diagnosticRouter.delete("/:id/shares/:shareId", trustQueryRateLimit, validate(diagnosticShareParamsSchema, "params"), revokeDiagnosticShare);
diagnosticRouter.get("/:id", validate(diagnosticIdSchema, "params"), getDiagnostic);
diagnosticRouter.get("/:id/measurements", validate(diagnosticIdSchema, "params"), getDiagnosticMeasurements);
