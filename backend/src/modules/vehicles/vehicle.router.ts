import express, { Router } from "express";

import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { trustQueryRateLimit } from "../trust-engine/trust-rate-limit";
import { externalQueryRateLimit } from "../external-data/external-query-rate-limit";
import { createEgobytesReport, downloadEgobytesReport, egobytesPdfSchema, egobytesQuerySchema, egobytesSyncVinSchema, getEgobytesReport, syncSavedEgobytesVin } from "../external-data/egobytes-report.controller";
import { decodeVehicleVin, emptyVinDecodeRequestSchema } from "../external-data/vpic-vin.controller";
import {
  archiveVehicle,
  createVehicle,
  deleteVehiclePhoto,
  getVehicle,
  getVehiclePhoto,
  getVehicleTimeline,
  grantVehicleAccess,
  listVehicles,
  updateVehicle,
  uploadVehiclePhoto
} from "./vehicle.controller";
import { createVehicleSchema, updateVehicleSchema, vehicleAccessGrantSchema, vehicleIdSchema } from "./vehicle.schemas";

export const vehicleRouter = Router();

vehicleRouter.use(authenticate);
vehicleRouter.get("/", listVehicles);
vehicleRouter.post("/", validate(createVehicleSchema), createVehicle);
vehicleRouter.get("/:id", validate(vehicleIdSchema, "params"), getVehicle);
vehicleRouter.get("/:id/timeline", validate(vehicleIdSchema, "params"), getVehicleTimeline);
vehicleRouter.post("/:id/egobytes-report", externalQueryRateLimit, validate(vehicleIdSchema, "params"), validate(egobytesQuerySchema), createEgobytesReport);
vehicleRouter.post("/:id/vin-decode", externalQueryRateLimit, validate(vehicleIdSchema, "params"), validate(emptyVinDecodeRequestSchema), decodeVehicleVin);
vehicleRouter.get("/:id/egobytes-report", trustQueryRateLimit, validate(vehicleIdSchema, "params"), getEgobytesReport);
vehicleRouter.post("/:id/egobytes-report/sync-vin", trustQueryRateLimit, validate(vehicleIdSchema, "params"), validate(egobytesSyncVinSchema), syncSavedEgobytesVin);
vehicleRouter.post("/:id/egobytes-report/pdf", trustQueryRateLimit, validate(vehicleIdSchema, "params"), validate(egobytesPdfSchema), downloadEgobytesReport);
vehicleRouter.post("/:id/photo", trustQueryRateLimit, express.raw({ type: "application/octet-stream", limit: "10mb" }), validate(vehicleIdSchema, "params"), uploadVehiclePhoto);
vehicleRouter.get("/:id/photo", validate(vehicleIdSchema, "params"), getVehiclePhoto);
vehicleRouter.delete("/:id/photo", validate(vehicleIdSchema, "params"), deleteVehiclePhoto);
vehicleRouter.post("/:id/access-grants", validate(vehicleIdSchema, "params"), validate(vehicleAccessGrantSchema), grantVehicleAccess);
vehicleRouter.patch("/:id", validate(vehicleIdSchema, "params"), validate(updateVehicleSchema), updateVehicle);
vehicleRouter.delete("/:id", validate(vehicleIdSchema, "params"), archiveVehicle);
