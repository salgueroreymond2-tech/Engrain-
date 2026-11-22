import type { RequestHandler } from "express";

import { AppError } from "../../shared/errors/app-error";

const WINDOW_MS = 15 * 60 * 1_000;
const MAX_REQUESTS = 40;
const buckets = new Map<string, { count: number; resetAt: number }>();

/** Process-local guard for MVP; a distributed deployment needs a shared limiter. */
export const trustQueryRateLimit: RequestHandler = (_request, response, next) => {
  const actorId = response.locals.auth?.id;
  if (!actorId) {
    next(new AppError(401, "AUTHENTICATION_REQUIRED", "A Bearer token is required."));
    return;
  }
  const now = Date.now();
  const bucket = buckets.get(actorId);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(actorId, { count: 1, resetAt: now + WINDOW_MS });
    next();
    return;
  }
  bucket.count += 1;
  if (bucket.count > MAX_REQUESTS) {
    next(new AppError(429, "TRUST_QUERY_RATE_LIMITED", "The trust query limit was reached; try again after the current window."));
    return;
  }
  next();
};

export const resetTrustQueryRateLimitForTests = (): void => buckets.clear();
