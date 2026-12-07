import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middlewares/validate";
import { authenticateN8nWorkflow } from "./n8n-auth.middleware";
import { runDeletionRequestNotifications, runMaintenanceReminders, runWorkOrderStatusNotifications } from "./n8n-workflows.controller";

export const n8nWorkflowRouter = Router();
const emptyRunRequest = z.object({}).strict();

n8nWorkflowRouter.use(authenticateN8nWorkflow);
n8nWorkflowRouter.post("/wf-01/maintenance-reminders/run", validate(emptyRunRequest), runMaintenanceReminders);
n8nWorkflowRouter.post("/wf-02/work-order-status/run", validate(emptyRunRequest), runWorkOrderStatusNotifications);
n8nWorkflowRouter.post("/wf-03/deletion-requests/run", validate(emptyRunRequest), runDeletionRequestNotifications);
