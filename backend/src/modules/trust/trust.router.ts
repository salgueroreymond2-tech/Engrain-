import { Router } from "express";
import express from "express";

import { authenticate, authorize } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { trustQueryRateLimit } from "../trust-engine/trust-rate-limit";
import { createMaintenance, correctMaintenance, finalizeMaintenance, listOwnershipHistory, listVehicleEvents, recordMileage } from "./trust.controller";
import { correctionSchema, createMaintenanceSchema, createMileageLogSchema, disputeCreateSchema, disputeIdSchema, disputeReviewSchema, evidenceIdSchema, evidenceReviewSchema, recordIdSchema, vehicleIdSchema, workshopVerificationCreateSchema, workshopVerificationReviewSchema } from "./trust.schemas";
import { createEvidenceLink, createVehicleDispute, createWorkshopVerification, denyMaintenanceMutation, getVehicleTrust, listVehicleDisputes, listVehicleTrustSignals, reviewEvidence, reviewVehicleDispute, reviewWorkshopVerification, uploadVehicleEvidence } from "../trust-engine/trust-engine.controller";

export const vehicleTrustRouter = Router();
export const maintenanceTrustRouter = Router();

vehicleTrustRouter.use(authenticate);
vehicleTrustRouter.get("/:id/events", validate(vehicleIdSchema, "params"), listVehicleEvents);
vehicleTrustRouter.get("/:id/ownerships", validate(vehicleIdSchema, "params"), listOwnershipHistory);
vehicleTrustRouter.get("/:id/trust", trustQueryRateLimit, validate(vehicleIdSchema, "params"), getVehicleTrust);
vehicleTrustRouter.get("/:id/trust/signals", trustQueryRateLimit, validate(vehicleIdSchema, "params"), listVehicleTrustSignals);
vehicleTrustRouter.get("/:id/disputes", trustQueryRateLimit, validate(vehicleIdSchema, "params"), listVehicleDisputes);
vehicleTrustRouter.post("/:id/disputes", trustQueryRateLimit, validate(vehicleIdSchema, "params"), validate(disputeCreateSchema), createVehicleDispute);
vehicleTrustRouter.post("/:id/mileage-logs", trustQueryRateLimit, validate(vehicleIdSchema, "params"), validate(createMileageLogSchema), recordMileage);
vehicleTrustRouter.post("/:id/maintenance-records", trustQueryRateLimit, validate(vehicleIdSchema, "params"), validate(createMaintenanceSchema), createMaintenance);
vehicleTrustRouter.post("/:id/evidences", trustQueryRateLimit, express.raw({ type: "application/octet-stream", limit: "10mb" }), validate(vehicleIdSchema, "params"), uploadVehicleEvidence);

maintenanceTrustRouter.use(authenticate);
maintenanceTrustRouter.patch("/:id", validate(recordIdSchema, "params"), denyMaintenanceMutation);
maintenanceTrustRouter.put("/:id", validate(recordIdSchema, "params"), denyMaintenanceMutation);
maintenanceTrustRouter.delete("/:id", validate(recordIdSchema, "params"), denyMaintenanceMutation);
maintenanceTrustRouter.post("/:id/finalize", validate(recordIdSchema, "params"), finalizeMaintenance);
maintenanceTrustRouter.post("/:id/corrections", validate(recordIdSchema, "params"), validate(correctionSchema), correctMaintenance);

export const evidenceTrustRouter = Router();
evidenceTrustRouter.use(authenticate);
evidenceTrustRouter.get("/:id/link", trustQueryRateLimit, validate(evidenceIdSchema, "params"), createEvidenceLink);

export const trustReviewRouter = Router();
trustReviewRouter.post("/organizations/:id/workshop-verifications", authenticate, validate(vehicleIdSchema, "params"), validate(workshopVerificationCreateSchema), createWorkshopVerification);
trustReviewRouter.post("/workshop-verifications/:id/review", authenticate, authorize("SUPER_ADMIN"), validate(evidenceIdSchema, "params"), validate(workshopVerificationReviewSchema), reviewWorkshopVerification);
trustReviewRouter.post("/evidences/:id/reviews", authenticate, authorize("SUPER_ADMIN"), validate(evidenceIdSchema, "params"), validate(evidenceReviewSchema), reviewEvidence);
trustReviewRouter.post("/vehicle-disputes/:id/review", authenticate, authorize("SUPER_ADMIN"), validate(disputeIdSchema, "params"), validate(disputeReviewSchema), reviewVehicleDispute);
