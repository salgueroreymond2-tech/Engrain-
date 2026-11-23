import type { RequestHandler } from "express";

import { AppError } from "../../shared/errors/app-error";
import { asyncHandler } from "../../shared/utils/async-handler";
import { vehiclePhotoUploadHeadersSchema } from "./vehicle.schemas";
import { vehicleService } from "./vehicle.service";

export const listVehicles: RequestHandler = asyncHandler(async (_request, response) => {
  const vehicles = await vehicleService.list(response.locals.auth!);
  response.status(200).json({ success: true, data: { vehicles } });
});

export const getVehicle: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const vehicle = await vehicleService.getById(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { vehicle } });
});

export const createVehicle: RequestHandler = asyncHandler(async (request, response) => {
  const vehicle = await vehicleService.create(response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { vehicle } });
});

export const updateVehicle: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const vehicle = await vehicleService.update(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(200).json({ success: true, data: { vehicle } });
});

export const archiveVehicle: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  await vehicleService.archive(id, response.locals.auth!, response.locals.requestId);
  response.status(204).send();
});

export const grantVehicleAccess: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const grant = await vehicleService.grantAccess(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { grant } });
});

export const getVehicleTimeline: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const timeline = await vehicleService.timeline(id, response.locals.auth!);
  response.status(200).json({ success: true, data: timeline });
});

export const uploadVehiclePhoto: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  if (!Buffer.isBuffer(request.body) || request.body.length === 0) throw new AppError(422, "VEHICLE_PHOTO_BODY_REQUIRED", "Send the photo bytes as application/octet-stream.");
  const encodedFileName = request.get("x-vehicle-photo-filename");
  let fileName = encodedFileName;
  if (encodedFileName) {
    try { fileName = decodeURIComponent(encodedFileName); } catch { /* schema validation rejects malformed or missing metadata */ }
  }
  const parsed = vehiclePhotoUploadHeadersSchema.safeParse({ fileName, mimeType: request.get("x-vehicle-photo-mime-type") });
  if (!parsed.success) throw new AppError(422, "VALIDATION_ERROR", "Vehicle photo metadata is invalid.", parsed.error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })));
  const photo = await vehicleService.uploadPhoto(id, response.locals.auth!, { ...parsed.data, bytes: request.body }, response.locals.requestId);
  response.status(201).json({ success: true, data: { photo } });
});

export const getVehiclePhoto: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const photo = await vehicleService.getPhoto(id, response.locals.auth!, response.locals.requestId);
  response.setHeader("Cache-Control", "private, no-store");
  response.status(200).json({ success: true, data: { photo } });
});

export const deleteVehiclePhoto: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  await vehicleService.deletePhoto(id, response.locals.auth!, response.locals.requestId);
  response.status(204).send();
});
