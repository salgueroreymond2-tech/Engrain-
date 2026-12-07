import { describe, expect, it } from "vitest";
import { assertIsolatedTestDatabase } from "./test-database-safety";

describe("database integration test safety", () => {
  it("allows only explicitly enabled loopback PostgreSQL for the named disposable database", () => {
    expect(() => assertIsolatedTestDatabase("postgresql://tester:synthetic@127.0.0.1:5432/engrain_test", "true", "engrain_test")).not.toThrow();
  });

  it("rejects tests unless their explicit RUN flag is enabled", () => {
    expect(() => assertIsolatedTestDatabase("postgresql://tester:synthetic@127.0.0.1:5432/engrain_test", undefined, "engrain_test"))
      .toThrow(/disabled/);
  });

  it("rejects hosted databases even if integration tests are enabled", () => {
    const error = () => assertIsolatedTestDatabase("postgresql://private:secret@db.supabase.co:5432/engrain_test", "true", "engrain_test");
    expect(error).toThrow(/loopback PostgreSQL/);
    try { error(); } catch (reason) {
      expect(String(reason)).not.toContain("private");
      expect(String(reason)).not.toContain("secret");
    }
  });

  it("requires the exact disposable database name", () => {
    expect(() => assertIsolatedTestDatabase("postgresql://tester:synthetic@localhost:5432/postgres", "true", "engrain_test"))
      .toThrow(/engrain_test/);
  });
});
