import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

import { env } from "../config/env";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const createPostgresAdapter = () => {
  if (!env.DATABASE_SSL_CA_BASE64) {
    return new PrismaPg({ connectionString: env.DATABASE_URL });
  }

  const ca = Buffer.from(env.DATABASE_SSL_CA_BASE64, "base64").toString("utf8");
  if (!ca.includes("-----BEGIN CERTIFICATE-----") || !ca.includes("-----END CERTIFICATE-----")) {
    throw new Error("DATABASE_SSL_CA_BASE64 must decode to a PEM certificate bundle.");
  }

  // node-postgres replaces its ssl config when SSL query parameters are present in
  // the connection URL. Remove them and configure verified TLS explicitly instead.
  const connectionUrl = new URL(env.DATABASE_URL);
  for (const parameter of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) {
    connectionUrl.searchParams.delete(parameter);
  }

  return new PrismaPg({
    connectionString: connectionUrl.toString(),
    ssl: { ca, rejectUnauthorized: true }
  });
};

const adapter = createPostgresAdapter();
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
