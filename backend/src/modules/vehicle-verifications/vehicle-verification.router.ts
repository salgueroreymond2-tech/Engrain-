import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { passportPublicRateLimit } from "../passports/passport-public-rate-limit";
import {
  createVehicleCertificate, getVehicleCertificate, getVehicleCertificatePdf, getVehicleWorkspace,
  issueVehicleCertificate, listVehicleCertificates, revokeVehicleCertificate, reviseVehicleCertificate,
  submitVehicleCertificate, updateVehicleCertificate, validatePublicCertificate, listOwnerCertificates, getOwnerCertificatePdf, revokeOwnerCertificateLink
} from "./vehicle-verification.controller";
import {
  createVehicleVerificationSchema, publicVerificationParamsSchema, revokeVehicleVerificationSchema,
  updateVehicleVerificationSchema, verificationIdParamsSchema, vehicleVerificationParamsSchema
} from "./vehicle-verification.schemas";

export const vehicleVerificationRouter = Router();
vehicleVerificationRouter.get("/public/:publicToken", passportPublicRateLimit, validate(publicVerificationParamsSchema, "params"), validatePublicCertificate);
vehicleVerificationRouter.use(authenticate);
vehicleVerificationRouter.get("/owner/vehicles/:vehicleId", validate(vehicleVerificationParamsSchema, "params"), listOwnerCertificates);
vehicleVerificationRouter.post("/owner/:id/revoke-public-access", validate(verificationIdParamsSchema, "params"), revokeOwnerCertificateLink);
vehicleVerificationRouter.get("/owner/:id/report.pdf", validate(verificationIdParamsSchema, "params"), getOwnerCertificatePdf);
vehicleVerificationRouter.get("/vehicles/:vehicleId/workspace", validate(vehicleVerificationParamsSchema, "params"), getVehicleWorkspace);
vehicleVerificationRouter.get("/vehicles/:vehicleId", validate(vehicleVerificationParamsSchema, "params"), listVehicleCertificates);
vehicleVerificationRouter.post("/vehicles/:vehicleId", validate(vehicleVerificationParamsSchema, "params"), validate(createVehicleVerificationSchema), createVehicleCertificate);
vehicleVerificationRouter.get("/:id", validate(verificationIdParamsSchema, "params"), getVehicleCertificate);
vehicleVerificationRouter.patch("/:id", validate(verificationIdParamsSchema, "params"), validate(updateVehicleVerificationSchema), updateVehicleCertificate);
vehicleVerificationRouter.post("/:id/submit", validate(verificationIdParamsSchema, "params"), submitVehicleCertificate);
vehicleVerificationRouter.post("/:id/issue", validate(verificationIdParamsSchema, "params"), issueVehicleCertificate);
vehicleVerificationRouter.post("/:id/revisions", validate(verificationIdParamsSchema, "params"), reviseVehicleCertificate);
vehicleVerificationRouter.post("/:id/revoke", validate(verificationIdParamsSchema, "params"), validate(revokeVehicleVerificationSchema), revokeVehicleCertificate);
vehicleVerificationRouter.get("/:id/report.pdf", validate(verificationIdParamsSchema, "params"), getVehicleCertificatePdf);
