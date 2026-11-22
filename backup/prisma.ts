import { PrismaClient as LegacyPrismaClient } from "@prisma/client";


import { env } from "../config/env";

const globalForPrisma = globalThis as unknown as { prisma?: LegacyPrismaClient; prismaSchemaVersion?: string };

const runtimePrisma = new LegacyPrismaClient({
  log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"]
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
