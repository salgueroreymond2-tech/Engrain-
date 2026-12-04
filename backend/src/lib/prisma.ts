import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

import { env } from "../config/env";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
const runtimePrisma = globalForPrisma.prisma ?? new PrismaClient({
  adapter,
  // Prisma error logs can contain SQL and connection details; request handlers
  // emit sanitized errors and request IDs in production instead.
  log: env.NODE_ENV === "development" ? ["warn", "error"] : env.NODE_ENV === "production" ? [] : ["error"]
});

export const servicePrisma = runtimePrisma;
export const prisma = runtimePrisma;

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
