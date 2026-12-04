import { Router } from "express";
import { prisma } from "../../lib/prisma";

export const healthRouter = Router();

export const liveness: import("express").RequestHandler = (_request, response) => {
  response.status(200).json({
    success: true,
    data: {
      service: "engrain-api",
      status: "ok",
      timestamp: new Date().toISOString()
    }
  });
};

healthRouter.get("/", liveness);

// Coalesce concurrent probes and cache briefly to avoid one query per poll.
let inFlight: Promise<boolean> | undefined;
let cached: { value: boolean; until: number } | undefined;
healthRouter.get("/ready", async (_request, response) => {
  const now = Date.now();
  if (!cached || cached.until <= now) {
    if (!inFlight) {
      inFlight = prisma.$queryRaw`SELECT 1`.then(() => true, () => false).finally(() => { inFlight = undefined; });
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const value = await Promise.race([inFlight, new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), 3000); })]);
    if (timer) clearTimeout(timer);
    cached = { value, until: Date.now() + 1000 };
  }
  const ready = cached.value;
  if (!ready) {
    response.status(503).json({ success: false, error: { code: "DATABASE_UNAVAILABLE", message: "Service temporarily unavailable." }, meta: { requestId: response.locals.requestId ?? "unknown" } });
    return;
  }
  response.status(200).json({ success: true, data: { service: "engrain-api", status: "ready" } });
});
