import type { ErrorRequestHandler, RequestHandler } from "express";
import { Prisma } from "../generated/prisma/client";
import { Prisma as RuntimePrisma } from "../generated/prisma/client";

import { env } from "../config/env";
import { AppError } from "../shared/errors/app-error";

export const notFound: RequestHandler = (request, _response, next) => {
  next(new AppError(404, "ROUTE_NOT_FOUND", `Route ${request.method} was not found.`));
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  let normalized = error instanceof AppError ? error : undefined;

  if (error instanceof Prisma.PrismaClientKnownRequestError || error instanceof RuntimePrisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      normalized = new AppError(409, "RESOURCE_CONFLICT", "A resource with this value already exists.");
    }
    if (error.code === "P2025") {
      normalized = new AppError(404, "RESOURCE_NOT_FOUND", "The requested resource does not exist.");
    }
    if (error.code === "P2024") {
      normalized = new AppError(503, "DATABASE_UNAVAILABLE", "La base de datos de Engrain no está disponible. Verifica la conexión con Supabase e intenta de nuevo.");
    }
  }

  if (!normalized && error?.name === "PrismaClientInitializationError") {
    normalized = new AppError(503, "DATABASE_UNAVAILABLE", "La base de datos de Engrain no está disponible. Verifica que el proyecto Supabase esté activo y vuelve a intentar.");
  }

  if (!normalized && (error?.status === 413 || error?.statusCode === 413 || error?.type === "entity.too.large")) {
    normalized = new AppError(413, "PAYLOAD_TOO_LARGE", "The request body exceeds the allowed size limit.");
  }

  if (!normalized) {
    if (env.NODE_ENV !== "test") {
      const errorType = (error instanceof Error ? error.name : typeof error)
        .replace(/[^A-Za-z0-9_.-]/g, "")
        .slice(0, 80);
      const errorCode = typeof error?.code === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(error.code)
        ? error.code
        : undefined;

      // Keep provider/database messages and request data out of production logs.
      console.error("Unexpected request error", {
        requestId: response.locals.requestId ?? "unknown",
        errorType,
        ...(errorCode ? { errorCode } : {})
      });
    }
    normalized = new AppError(500, "INTERNAL_ERROR", "An unexpected error occurred.");
  }

  response.status(normalized.statusCode).json({
    success: false,
    error: {
      code: normalized.code,
      message: normalized.message,
      ...(normalized.details ? { details: normalized.details } : {})
    },
    meta: { requestId: response.locals.requestId ?? "unknown" }
  });
};
