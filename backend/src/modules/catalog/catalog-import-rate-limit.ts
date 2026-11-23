import type { RequestHandler } from "express";

import { AppError } from "../../shared/errors/app-error";

const WINDOW_MS = 60 * 60 * 1_000;
const MAX_IMPORT_REQUESTS_PER_HOUR = 10;
const buckets = new Map<string, { count: number; expiresAt: number }>();

/** Small process-local abuse guard for the admin-only import preview and commit routes. */
export const catalogImportRateLimit: RequestHandler = (_request, response, next) => {
  const actorId = response.locals.auth?.id as string | undefined;
  if (!actorId) {
    next(new AppError(401, "AUTHENTICATION_REQUIRED", "An authenticated administrator is required."));
    return;
  }
  const now = Date.now();
  for (const [id, bucket] of buckets) if (bucket.expiresAt <= now) buckets.delete(id);
  const bucket = buckets.get(actorId);
  if (bucket && bucket.expiresAt > now && bucket.count >= MAX_IMPORT_REQUESTS_PER_HOUR) {
    next(new AppError(429, "RATE_LIMITED", "Catalog imports are limited to 10 preview or commit requests per administrator per hour."));
    return;
  }
  if (!bucket || bucket.expiresAt <= now) buckets.set(actorId, { count: 1, expiresAt: now + WINDOW_MS });
  else bucket.count += 1;
  next();
};
