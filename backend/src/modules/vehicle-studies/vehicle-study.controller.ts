import type { RequestHandler } from "express";

import { asyncHandler } from "../../shared/utils/async-handler";
import { renderVehicleStudyPdf } from "./vehicle-study.pdf";
import { vehicleStudyService } from "./vehicle-study.service";

export const createVehicleStudy: RequestHandler = asyncHandler(async (request, response) => {
  const study = await vehicleStudyService.create(response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { study } });
});

export const getVehicleStudy: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const study = await vehicleStudyService.get(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { study } });
});

export const getVehicleStudyProgress: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const progress = await vehicleStudyService.progress(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { progress } });
});

export const getVehicleStudySources: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const sources = await vehicleStudyService.sources(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { sources } });
});

export const refreshVehicleStudySection: RequestHandler = asyncHandler(async (request, response) => {
  const { id, sectionKey } = request.params as { id: string; sectionKey: string };
  const study = await vehicleStudyService.refresh(id, sectionKey as never, response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: { study } });
});

export const createVehicleStudyShare: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const share = await vehicleStudyService.createShare(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { share } });
});

export const revokeVehicleStudyShare: RequestHandler = asyncHandler(async (request, response) => {
  const { id, shareId } = request.params as { id: string; shareId: string };
  const share = await vehicleStudyService.revokeShare(id, shareId, response.locals.auth!, response.locals.requestId);
  response.status(200).json({ success: true, data: { share } });
});

export const getPublicVehicleStudy: RequestHandler = asyncHandler(async (request, response) => {
  const { publicToken } = request.params as { publicToken: string };
  const data = await vehicleStudyService.publicView(publicToken);
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({ success: true, data: { study: data } });
});

export const getVehicleStudyPdf: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const report = await vehicleStudyService.privateReport(id, response.locals.auth!);
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", "application/pdf");
  response.setHeader("Content-Disposition", `attachment; filename="engrain-study-${id}.pdf"`);
  response.status(200).end(renderVehicleStudyPdf(report));
});

export const getPublicVehicleStudyPdf: RequestHandler = asyncHandler(async (request, response) => {
  const { publicToken } = request.params as { publicToken: string };
  const report = await vehicleStudyService.publicReport(publicToken);
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", "application/pdf");
  response.setHeader("Content-Disposition", `attachment; filename="engrain-shared-study.pdf"`);
  response.status(200).end(renderVehicleStudyPdf(report));
});

export const askVehicleStudy: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const result = await vehicleStudyService.ask(id, response.locals.auth!, request.body.question, request.body.conversationId, response.locals.requestId);
  response.status(200).json({ success: true, data: result });
});

export const askPublicVehicleStudy: RequestHandler = asyncHandler(async (request, response) => {
  const { publicToken } = request.params as { publicToken: string };
  const result = await vehicleStudyService.askPublic(publicToken, request.body.question, response.locals.requestId, request.ip);
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({ success: true, data: result });
});
