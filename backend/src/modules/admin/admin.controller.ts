import type { RequestHandler } from "express";
import { asyncHandler } from "../../shared/utils/async-handler";
import { adminService } from "./admin.service";

export const getOverview: RequestHandler = asyncHandler(async (_request, response) => {
  const overview = await adminService.overview(response.locals.auth!);
  response.status(200).json({ success: true, data: overview });
});

export const listUsers: RequestHandler = asyncHandler(async (_request, response) => {
  const result = await adminService.users(response.locals.auth!, response.locals.validatedQuery);
  response.status(200).json({ success: true, data: result });
});

export const listOrganizations: RequestHandler = asyncHandler(async (_request, response) => {
  const result = await adminService.organizations(response.locals.auth!, response.locals.validatedQuery);
  response.status(200).json({ success: true, data: result });
});

export const updateUser: RequestHandler = asyncHandler(async (request, response) => {
  const result = await adminService.updateUser(response.locals.auth!, String(request.params.id), request.body);
  response.status(200).json({ success: true, data: result });
});

export const updateOrganization: RequestHandler = asyncHandler(async (request, response) => {
  const result = await adminService.updateOrganization(response.locals.auth!, String(request.params.id), request.body);
  response.status(200).json({ success: true, data: result });
});

export const listOrganizationMembers: RequestHandler = asyncHandler(async (request, response) => {
  const result = await adminService.organizationMembers(response.locals.auth!, String(request.params.id), response.locals.validatedQuery);
  response.status(200).json({ success: true, data: result });
});

export const updateOrganizationMember: RequestHandler = asyncHandler(async (request, response) => {
  const result = await adminService.updateOrganizationMember(response.locals.auth!, String(request.params.id), String(request.params.memberId), request.body);
  response.status(200).json({ success: true, data: result });
});
