import { Router } from "express";

import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { passportPublicRateLimit } from "../passports/passport-public-rate-limit";
import {
  askPublicVehicleStudy,
  askVehicleStudy,
  createVehicleStudy,
  createVehicleStudyShare,
  getPublicVehicleStudy,
  getPublicVehicleStudyPdf,
  getVehicleStudy,
  getVehicleStudyPdf,
  getVehicleStudyProgress,
  getVehicleStudySources,
  refreshVehicleStudySection,
  revokeVehicleStudyShare
} from "./vehicle-study.controller";
import { vehicleStudyRateLimit } from "./vehicle-study-rate-limit";
import {
  createStudySchema,
  createStudyShareSchema,
  publicStudyParamsSchema,
  studyIdSchema,
  studyQuestionSchema,
  studySectionParamsSchema,
  studyShareParamsSchema
} from "./vehicle-study.schemas";

export const vehicleStudyRouter = Router();

vehicleStudyRouter.get("/public/:publicToken", passportPublicRateLimit, validate(publicStudyParamsSchema, "params"), getPublicVehicleStudy);
vehicleStudyRouter.get("/public/:publicToken/report.pdf", passportPublicRateLimit, validate(publicStudyParamsSchema, "params"), getPublicVehicleStudyPdf);
vehicleStudyRouter.post("/public/:publicToken/questions", passportPublicRateLimit, validate(publicStudyParamsSchema, "params"), validate(studyQuestionSchema), askPublicVehicleStudy);

vehicleStudyRouter.use(authenticate);
vehicleStudyRouter.post("/", vehicleStudyRateLimit, validate(createStudySchema), createVehicleStudy);
vehicleStudyRouter.post("/:id/sections/:sectionKey/refresh", vehicleStudyRateLimit, validate(studySectionParamsSchema, "params"), refreshVehicleStudySection);
vehicleStudyRouter.post("/:id/shares", vehicleStudyRateLimit, validate(studyIdSchema, "params"), validate(createStudyShareSchema), createVehicleStudyShare);
vehicleStudyRouter.post("/:id/shares/:shareId/revoke", vehicleStudyRateLimit, validate(studyShareParamsSchema, "params"), revokeVehicleStudyShare);
vehicleStudyRouter.post("/:id/questions", validate(studyIdSchema, "params"), validate(studyQuestionSchema), askVehicleStudy);
vehicleStudyRouter.get("/:id/progress", validate(studyIdSchema, "params"), getVehicleStudyProgress);
vehicleStudyRouter.get("/:id/sources", validate(studyIdSchema, "params"), getVehicleStudySources);
vehicleStudyRouter.get("/:id/report.pdf", validate(studyIdSchema, "params"), getVehicleStudyPdf);
vehicleStudyRouter.get("/:id", validate(studyIdSchema, "params"), getVehicleStudy);
