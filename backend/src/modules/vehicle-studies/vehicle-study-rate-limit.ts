import type { RequestHandler } from "express";

import { AppError } from "../../shared/errors/app-error";

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const WINDOW_MS = 60 * 60 * 1_000;
const MAX_STUDIES_PER_HOUR = 8;

/** In-process MVP limit; replace with a shared limiter before scaling to multiple instances. */
export const vehicleStudyRateLimit: RequestHandler = (request, response, next) => {
  const actorId = response.locals.auth?.id;
  if (!actorId) {
    next(new AppError(401, "AUTHENTICATION_REQUIRED", "A Bearer token is required."));
    return;
  }

  const now = Date.now();
  const current = buckets.get(actorId);
  const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + WINDOW_MS } : current;
  bucket.count += 1;
  buckets.set(actorId, bucket);
  response.setHeader("RateLimit-Limit", MAX_STUDIES_PER_HOUR);
  response.setHeader("RateLimit-Remaining", Math.max(0, MAX_STUDIES_PER_HOUR - bucket.count));
  response.setHeader("RateLimit-Reset", Math.ceil(bucket.resetAt / 1_000));
  if (bucket.count > MAX_STUDIES_PER_HOUR) {
    next(new AppError(429, "RATE_LIMITED", "Too many vehicle studies were requested. Try again later."));
    return;
  }
  next();
};

export const resetVehicleStudyRateLimitForTests = (): void => buckets.clear();
