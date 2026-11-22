import type { RequestHandler } from "express";

import { AppError } from "../../shared/errors/app-error";

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const WINDOW_MS = 60 * 60 * 1_000;
const MAX_REPORTS_PER_HOUR = 12;

/** Per-user in-process MVP limiter. Use a shared store before scaling to multiple instances. */
export const vehicleTriageRateLimit: RequestHandler = (request, response, next) => {
  const actorId = response.locals.auth?.id;
  if (!actorId) {
    next(new AppError(401, "AUTHENTICATION_REQUIRED", "A Bearer token is required."));
    return;
  }
  const now = Date.now();
  const key = `${actorId}:${request.method}:${request.route?.path ?? request.path}`;
  const current = buckets.get(key);
  const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + WINDOW_MS } : current;
  bucket.count += 1;
  buckets.set(key, bucket);
  response.setHeader("RateLimit-Limit", MAX_REPORTS_PER_HOUR);
  response.setHeader("RateLimit-Remaining", Math.max(0, MAX_REPORTS_PER_HOUR - bucket.count));
  response.setHeader("RateLimit-Reset", Math.ceil(bucket.resetAt / 1_000));
  if (bucket.count > MAX_REPORTS_PER_HOUR) {
    next(new AppError(429, "RATE_LIMITED", "Too many vehicle triage requests. Try again later."));
    return;
  }
  next();
};

export const resetVehicleTriageRateLimitForTests = (): void => buckets.clear();
