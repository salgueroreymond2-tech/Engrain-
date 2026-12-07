import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";

import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";

/** Authenticate the persistent n8n service account; a user JWT is deliberately not accepted. */
export const authenticateN8nWorkflow: RequestHandler = (request, _response, next) => {
  const expected = env.N8N_WORKFLOW_API_KEY;
  if (!expected) {
    next(new AppError(503, "WORKFLOW_INTEGRATION_DISABLED", "The workflow integration is not configured."));
    return;
  }

  const supplied = request.get("X-Engrain-Workflow-Key") ?? "";
  const expectedBytes = Buffer.from(expected, "utf8");
  const suppliedBytes = Buffer.from(supplied, "utf8");
  const authorized = expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes);
  if (!authorized) {
    next(new AppError(401, "WORKFLOW_AUTHENTICATION_REQUIRED", "A valid workflow service credential is required."));
    return;
  }
  next();
};
