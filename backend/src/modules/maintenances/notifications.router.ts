import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { authenticate } from "../../middlewares/authenticate";
import { servicePrisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { asyncHandler } from "../../shared/utils/async-handler";
import type { AuthenticatedUser } from "../../shared/types/auth";

const paramsSchema = z.object({ id: z.string().cuid() }).strict();
const querySchema = z.object({ unreadOnly: z.enum(["true", "false"]).optional() }).strict();

const list: RequestHandler = asyncHandler(async (_request, response) => {
  const actor = response.locals.auth as AuthenticatedUser | undefined;
  if (!actor) throw new AppError(401, "AUTHENTICATION_REQUIRED", "An active session is required.");
  const query = querySchema.parse(_request.query);
  const notifications = await servicePrisma.notification.findMany({
    where: { userId: actor.id, ...(query.unreadOnly === "true" ? { readAt: null } : {}) },
    orderBy: { createdAt: "desc" }, take: 100,
    select: { id: true, type: true, title: true, body: true, data: true, readAt: true, createdAt: true, vehicleId: true }
  });
  response.status(200).json({ success: true, data: notifications });
});

const markRead: RequestHandler = asyncHandler(async (request, response) => {
  const actor = response.locals.auth as AuthenticatedUser | undefined;
  if (!actor) throw new AppError(401, "AUTHENTICATION_REQUIRED", "An active session is required.");
  const { id } = paramsSchema.parse(request.params);
  const result = await servicePrisma.notification.updateMany({ where: { id, userId: actor.id, readAt: null }, data: { readAt: new Date() } });
  if (result.count === 0) {
    const existing = await servicePrisma.notification.findFirst({ where: { id, userId: actor.id }, select: { id: true } });
    if (!existing) throw new AppError(404, "NOTIFICATION_NOT_FOUND", "The notification was not found.");
  }
  response.status(200).json({ success: true, data: { id, read: true } });
});

export const notificationRouter = Router();
notificationRouter.use(authenticate);
notificationRouter.get("/", list);
notificationRouter.patch("/:id/read", markRead);
