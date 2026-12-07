import type { RequestHandler } from "express";
import { asyncHandler } from "../../shared/utils/async-handler";
import { n8nWorkflowsService } from "./n8n-workflows.service";

export const runMaintenanceReminders: RequestHandler = asyncHandler(async (_request, response) => {
  const result = await n8nWorkflowsService.runMaintenanceReminders();
  response.status(200).json({ success: true, data: { workflowId: "WF-01", ...result } });
});

export const runWorkOrderStatusNotifications: RequestHandler = asyncHandler(async (_request, response) => {
  const result = await n8nWorkflowsService.runWorkOrderStatusNotifications();
  response.status(200).json({ success: true, data: { workflowId: "WF-02", ...result } });
});

export const runDeletionRequestNotifications: RequestHandler = asyncHandler(async (_request, response) => {
  const result = await n8nWorkflowsService.runDeletionRequestNotifications();
  response.status(200).json({ success: true, data: { workflowId: "WF-03", ...result } });
});
