import type { RequestHandler, Response } from "express";

import { AppError } from "../../shared/errors/app-error";
import { asyncHandler } from "../../shared/utils/async-handler";
import type { AuthenticatedUser } from "../../shared/types/auth";
import {
  createMaintenanceExpectationSchema,
  historyCoverageVehicleIdSchema
} from "./history-coverage.schemas";
import { vehicleHistoryCoverageService } from "./history-coverage.service";

const actorFor = (response: Response): AuthenticatedUser => {
  const actor = response.locals.auth as AuthenticatedUser | undefined;
  if (!actor) throw new AppError(401, "AUTHENTICATION_REQUIRED", "An active session is required.");
  return actor;
};

export const getHistoryCoverage: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = historyCoverageVehicleIdSchema.parse(request.params);
  const data = await vehicleHistoryCoverageService.analyze(id, actorFor(response));
  response.status(200).json({ success: true, data });
});

export const getHistoryGaps: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = historyCoverageVehicleIdSchema.parse(request.params);
  const data = await vehicleHistoryCoverageService.analyze(id, actorFor(response));
  response.status(200).json({
    success: true,
    data: {
      vehicleId: data.vehicleId,
      analysisDate: data.analysisDate,
      gaps: data.missingDocumentation,
      unknownHistory: data.historyAvailability,
      limitations: data.limitations
    }
  });
});

export const getMaintenanceExpectations: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = historyCoverageVehicleIdSchema.parse(request.params);
  const data = await vehicleHistoryCoverageService.listExpectations(id, actorFor(response));
  response.status(200).json({ success: true, data });
});

export const createMaintenanceExpectation: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = historyCoverageVehicleIdSchema.parse(request.params);
  const input = createMaintenanceExpectationSchema.parse(request.body);
  const data = await vehicleHistoryCoverageService.createOwnerExpectation(id, actorFor(response), input, response.locals.requestId as string | undefined);
  response.status(201).json({ success: true, data });
});

export const recalculateHistoryCoverage: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = historyCoverageVehicleIdSchema.parse(request.params);
  const data = await vehicleHistoryCoverageService.recalculate(id, actorFor(response), response.locals.requestId as string | undefined);
  response.status(201).json({ success: true, data });
});
