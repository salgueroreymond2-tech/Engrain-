import type { RequestHandler } from "express";

import { asyncHandler } from "../../shared/utils/async-handler";
import { diagnosticService } from "./diagnostic.service";
import type { SimulatedObdScenario } from "./simulated-obd.provider";
import { diagnosticShareService } from "./diagnostic-share.service";

export const simulateDiagnostic: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const { scenario, idempotencyKey } = request.body as { scenario: SimulatedObdScenario; idempotencyKey?: string };
  const diagnostic = await diagnosticService.simulate(id, response.locals.auth!, scenario, response.locals.requestId, idempotencyKey);
  response.status(201).json({ success: true, data: { diagnostic } });
});

export const listDiagnostics: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const diagnostics = await diagnosticService.list(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { diagnostics } });
});

export const getDiagnostic: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const diagnostic = await diagnosticService.get(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { diagnostic } });
});

export const getDiagnosticMeasurements: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const data = await diagnosticService.measurements(id, response.locals.auth!);
  response.status(200).json({ success: true, data });
});

export const getMeasurementSeries: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const { metric, from, to, limit } = response.locals.validatedQuery as { metric: string; from?: Date; to?: Date; limit: number };
  const measurements = await diagnosticService.series(id, response.locals.auth!, metric, from, to, limit);
  response.status(200).json({ success: true, data: { metric, measurements } });
});

export const listScannerWorkshops: RequestHandler = asyncHandler(async (_request, response) => {
  const workshops = await diagnosticShareService.workshops(response.locals.auth!);
  response.status(200).json({ success: true, data: { workshops } });
});

export const listDiagnosticShares: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const shares = await diagnosticShareService.list(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { shares } });
});

export const shareDiagnostic: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const share = await diagnosticShareService.grant(id, request.body.workshopId, response.locals.auth!, response.locals.requestId);
  response.status(201).json({ success: true, data: { share } });
});

export const revokeDiagnosticShare: RequestHandler = asyncHandler(async (request, response) => {
  const { id, shareId } = request.params as { id: string; shareId: string };
  await diagnosticShareService.revoke(id, shareId, response.locals.auth!, response.locals.requestId);
  response.status(204).send();
});

export const listSharedDiagnostics: RequestHandler = asyncHandler(async (_request, response) => {
  const reports = await diagnosticShareService.sharedWithMe(response.locals.auth!);
  response.status(200).json({ success: true, data: { reports } });
});

export const listDiagnosticObservations: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const observations = await diagnosticShareService.observations(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { observations } });
});

export const createDiagnosticObservation: RequestHandler = asyncHandler(async (request, response) => {
  const { shareId } = request.params as { shareId: string };
  const observation = await diagnosticShareService.addObservation(shareId, request.body, response.locals.auth!, response.locals.requestId);
  response.status(201).json({ success: true, data: { observation } });
});
