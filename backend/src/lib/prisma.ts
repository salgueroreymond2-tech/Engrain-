import type { PrismaClient as LegacyPrismaClient } from "@prisma/client";
import { PrismaClient as ServiceVerificationPrismaClient } from "../../generated/service-verification-client-runtime";

import { env } from "../config/env";

const globalForPrisma = globalThis as unknown as { prisma?: LegacyPrismaClient; prismaSchemaVersion?: string };

const runtimePrisma = globalForPrisma.prismaSchemaVersion === "service-verification-v1"
  ? globalForPrisma.prisma as unknown as ServiceVerificationPrismaClient
  : new ServiceVerificationPrismaClient({
    // Prisma error logs can contain SQL and connection details; request handlers
    // emit sanitized errors and request IDs in production instead.
    log: env.NODE_ENV === "development" ? ["warn", "error"] : env.NODE_ENV === "production" ? [] : ["error"]
  });

// The runtime client is generated from the complete current schema. The legacy
// export preserves existing module type contracts until the standard client can
// be regenerated after local servers release its Windows query-engine DLL.
export const servicePrisma = runtimePrisma;
export const prisma = runtimePrisma as unknown as LegacyPrismaClient;

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaSchemaVersion = "service-verification-v1";
}
