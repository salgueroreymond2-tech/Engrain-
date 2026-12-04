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
