const localDatabaseNames = new Set(["engrain_dev", "engrain_test", "engrain_demo"]);
const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function assertSafeDemoSeedTarget(databaseUrl: string | undefined, allowDemoSeed: string | undefined): string {
  if (allowDemoSeed !== "true") {
    throw new Error("Demo seed disabled. Set ENGRAIN_ALLOW_DEMO_SEED=true only for an isolated local database.");
  }
  if (!databaseUrl) throw new Error("Demo seed requires DATABASE_URL for an isolated local database.");

  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error("Demo seed DATABASE_URL is invalid; no database connection was attempted.");
  }

  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
    throw new Error("Demo seed only supports a local PostgreSQL database.");
  }
  if (!localHosts.has(parsed.hostname) || !localDatabaseNames.has(databaseName)) {
    throw new Error("Demo seed is restricted to localhost databases named engrain_dev, engrain_test, or engrain_demo; no database connection was attempted.");
  }

  return databaseUrl;
}

export function requireDemoSeedPassword(password: string | undefined): string {
  if (!password || password.length < 16) {
    throw new Error("Set ENGRAIN_DEMO_SEED_PASSWORD to a synthetic password of at least 16 characters.");
  }
  return password;
}
