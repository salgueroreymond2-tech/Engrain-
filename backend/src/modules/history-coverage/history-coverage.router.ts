import { Router } from "express";

import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { trustQueryRateLimit } from "../trust-engine/trust-rate-limit";
import {
  createMaintenanceExpectation,
  getHistoryCoverage,
  getHistoryGaps,
  getMaintenanceExpectations,
  recalculateHistoryCoverage
} from "./history-coverage.controller";
import {
  createMaintenanceExpectationSchema,
  historyCoverageVehicleIdSchema
} from "./history-coverage.schemas";

export const historyCoverageRouter = Router();
historyCoverageRouter.use(authenticate);

historyCoverageRouter.get("/:id/history-coverage", trustQueryRateLimit, validate(historyCoverageVehicleIdSchema, "params"), getHistoryCoverage);
historyCoverageRouter.get("/:id/history-gaps", trustQueryRateLimit, validate(historyCoverageVehicleIdSchema, "params"), getHistoryGaps);
historyCoverageRouter.get("/:id/maintenance-expectations", trustQueryRateLimit, validate(historyCoverageVehicleIdSchema, "params"), getMaintenanceExpectations);
historyCoverageRouter.post("/:id/maintenance-expectations", trustQueryRateLimit, validate(historyCoverageVehicleIdSchema, "params"), validate(createMaintenanceExpectationSchema), createMaintenanceExpectation);
historyCoverageRouter.post("/:id/history-coverage/recalculate", trustQueryRateLimit, validate(historyCoverageVehicleIdSchema, "params"), recalculateHistoryCoverage);
