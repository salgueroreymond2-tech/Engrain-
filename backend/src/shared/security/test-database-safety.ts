const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function assertIsolatedTestDatabase(
  databaseUrl: string | undefined,
  enabled: string | undefined,
  requiredDatabaseName: string
): void {
  if (enabled !== "true") throw new Error("Database integration tests are disabled; set the matching RUN_* flag explicitly.");
  if (!databaseUrl) throw new Error("Database integration tests require DATABASE_URL for a disposable local database.");

  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error("Database integration test DATABASE_URL is invalid; no connection was attempted.");
  }

  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  if ((parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") ||
      !localHosts.has(parsed.hostname) || databaseName !== requiredDatabaseName) {
    throw new Error(`Integration tests require loopback PostgreSQL database ${requiredDatabaseName}; no connection was attempted.`);
  }
}
