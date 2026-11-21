import { Router } from "express";

import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { createVehicleDecision, getDecision, listVehicleDecisions, reviewDecision } from "./decision.controller";
import { createDecisionSchema, decisionParamsSchema, reviewDecisionSchema, vehicleDecisionParamsSchema } from "./decision.schemas";

export const decisionRouter = Router();
export const vehicleDecisionRouter = Router();

decisionRouter.use(authenticate);
decisionRouter.get("/:id", validate(decisionParamsSchema, "params"), getDecision);
decisionRouter.post("/:id/review", validate(decisionParamsSchema, "params"), validate(reviewDecisionSchema), reviewDecision);

vehicleDecisionRouter.use(authenticate);
vehicleDecisionRouter.post("/:id/decisions", validate(vehicleDecisionParamsSchema, "params"), validate(createDecisionSchema), createVehicleDecision);
vehicleDecisionRouter.get("/:id/decisions", validate(vehicleDecisionParamsSchema, "params"), listVehicleDecisions);
