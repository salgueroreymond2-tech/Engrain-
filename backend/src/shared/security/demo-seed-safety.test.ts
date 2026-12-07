import { describe, expect, it } from "vitest";
import { assertSafeDemoSeedTarget, requireDemoSeedPassword } from "./demo-seed-safety";

describe("demo seed safety", () => {
  it("allows only explicit, isolated loopback ENGRAIN databases", () => {
    expect(assertSafeDemoSeedTarget("postgresql://demo:synthetic@127.0.0.1:5432/engrain_test", "true"))
      .toContain("127.0.0.1:5432/engrain_test");
  });

  it("blocks the seed unless the operator opts in", () => {
    expect(() => assertSafeDemoSeedTarget("postgresql://demo:synthetic@127.0.0.1:5432/engrain_test", undefined))
      .toThrow(/ENGRAIN_ALLOW_DEMO_SEED/);
  });

  it("blocks hosted databases even when seed opt-in is set", () => {
    expect(() => assertSafeDemoSeedTarget("postgresql://demo:synthetic@db.example.test:5432/engrain_test", "true"))
      .toThrow(/restricted to localhost/);
  });

  it("blocks local databases outside the named isolated ENGRAIN set", () => {
    expect(() => assertSafeDemoSeedTarget("postgresql://demo:synthetic@127.0.0.1:5432/postgres", "true"))
      .toThrow(/restricted to localhost/);
  });

  it("does not echo database credentials in target errors", () => {
    const error = () => assertSafeDemoSeedTarget("postgresql://private-user:private-password@supabase.example.test:5432/postgres", "true");
    expect(error).toThrow(/restricted to localhost/);
    try { error(); } catch (reason) {
      expect(String(reason)).not.toContain("private-user");
      expect(String(reason)).not.toContain("private-password");
    }
  });

  it("requires a synthetic demo password instead of embedding one in the seed", () => {
    expect(() => requireDemoSeedPassword("short")).toThrow(/at least 16 characters/);
    expect(requireDemoSeedPassword("synthetic-only-password")).toBe("synthetic-only-password");
  });
});
