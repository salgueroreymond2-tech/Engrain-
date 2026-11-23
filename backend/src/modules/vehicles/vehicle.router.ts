import express, { Router } from "express";

import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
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
vehicleRouter.post("/:id/photo", express.raw({ type: "application/octet-stream", limit: "10mb" }), validate(vehicleIdSchema, "params"), uploadVehiclePhoto);
vehicleRouter.get("/:id/photo", validate(vehicleIdSchema, "params"), getVehiclePhoto);
vehicleRouter.delete("/:id/photo", validate(vehicleIdSchema, "params"), deleteVehiclePhoto);
vehicleRouter.post("/:id/access-grants", validate(vehicleIdSchema, "params"), validate(vehicleAccessGrantSchema), grantVehicleAccess);
vehicleRouter.patch("/:id", validate(vehicleIdSchema, "params"), validate(updateVehicleSchema), updateVehicle);
vehicleRouter.delete("/:id", validate(vehicleIdSchema, "params"), archiveVehicle);
