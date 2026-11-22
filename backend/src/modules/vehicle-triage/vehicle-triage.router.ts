import { Router } from "express";

import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { createVehicleTriage, getVehicleTriage, reviewVehicleTriage } from "./vehicle-triage.controller";
import { triageIdParamsSchema, triageReportSchema, triageReviewSchema } from "./vehicle-triage.schemas";
import { vehicleTriageRateLimit } from "./vehicle-triage-rate-limit";

export const vehicleTriageRouter = Router();

vehicleTriageRouter.use(authenticate);
vehicleTriageRouter.post("/", vehicleTriageRateLimit, validate(triageReportSchema), createVehicleTriage);
vehicleTriageRouter.get("/:id", validate(triageIdParamsSchema, "params"), getVehicleTriage);
vehicleTriageRouter.post("/:id/review", vehicleTriageRateLimit, validate(triageIdParamsSchema, "params"), validate(triageReviewSchema), reviewVehicleTriage);
