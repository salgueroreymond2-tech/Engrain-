import type { RequestHandler } from "express";

import { asyncHandler } from "../../shared/utils/async-handler";
import { workshopService } from "./workshop.service";

export const listMyWorkshops: RequestHandler = asyncHandler(async (_request, response) => {
  const workshops = await workshopService.listMine(response.locals.auth!);
  response.status(200).json({ success: true, data: workshops });
});

export const getWorkshop: RequestHandler = asyncHandler(async (request, response) => {
  const workshop = await workshopService.getById(request.params.id as string, response.locals.auth!);
  response.status(200).json({ success: true, data: workshop });
});

export const updateWorkshop: RequestHandler = asyncHandler(async (request, response) => {
  const workshop = await workshopService.update(request.params.id as string, response.locals.auth!, request.body, response.locals.requestId);
  response.status(200).json({ success: true, data: workshop });
});

export const listWorkshopMembers: RequestHandler = asyncHandler(async (request, response) => {
  const members = await workshopService.listMembers(request.params.id as string, response.locals.auth!);
  response.status(200).json({ success: true, data: members });
});

export const addWorkshopMember: RequestHandler = asyncHandler(async (request, response) => {
  const member = await workshopService.addMember(request.params.id as string, response.locals.auth!, request.body.email, response.locals.requestId);
  response.status(201).json({ success: true, data: member });
});

export const createWorkshop: RequestHandler = asyncHandler(async (request, response) => {
  const workshop = await workshopService.create(response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: { workshop } });
});

export const listAuthorizedVehicles: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const vehicles = await workshopService.authorizedVehicles(id, response.locals.auth!);
  response.status(200).json({ success: true, data: { vehicles } });
});
