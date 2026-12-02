import { describe, expect, it } from "vitest";

import { guardTriagePrivacy, JevExecutionModeService, type JevExecutionConfiguration } from "./jev-execution-mode.service";

const input = (overrides: Partial<Parameters<JevExecutionModeService["choose"]>[0]> = {}) => ({
  apiKeyConfigured: true,
  modelApproved: true,
  providerEnabled: true,
  providerSupported: true,
  isSimulated: false,
  promptInjectionDetected: false,
  ...overrides
});

const service = (configuration: JevExecutionConfiguration) => new JevExecutionModeService(configuration);

describe("JevExecutionModeService", () => {
  it("runs Jev only in real/auto mode when credentials, provider and approval are available", () => {
    expect(service({ mode: "auto", provider: "typesafe", allowDemoFallback: true }).choose(input())).toMatchObject({
      mode: "REAL", useRealProvider: true, useDemoProvider: false, modeReason: "REAL_PROVIDER_READY"
    });
  });

  it("selects local demo in auto mode when the key is missing and fallback is enabled", () => {
    expect(service({ mode: "auto", provider: "typesafe", allowDemoFallback: true }).choose(input({ apiKeyConfigured: false }))).toMatchObject({
      mode: "DEMO", useRealProvider: false, useDemoProvider: true, modeReason: "MISSING_CREDENTIALS"
    });
  });

  it("does not silently substitute demo in explicitly configured real mode", () => {
    expect(service({ mode: "real", provider: "typesafe", allowDemoFallback: true }).choose(input({ apiKeyConfigured: false }))).toMatchObject({
      mode: "UNAVAILABLE", useRealProvider: false, useDemoProvider: false, modeReason: "MISSING_CREDENTIALS"
    });
  });

  it("never calls an external provider in explicit demo mode", () => {
    expect(service({ mode: "demo", provider: "typesafe", allowDemoFallback: false }).choose(input())).toMatchObject({
      mode: "DEMO", useRealProvider: false, useDemoProvider: true, modeReason: "EXPLICIT_DEMO_MODE"
    });
  });

  it("falls back after provider errors only in auto mode and when enabled", () => {
    const automatic = service({ mode: "auto", provider: "typesafe", allowDemoFallback: true });
    expect(automatic.afterProviderFailure("JEV_TIMEOUT").mode).toBe("DEMO");
    const productionReal = service({ mode: "real", provider: "typesafe", allowDemoFallback: true });
    expect(productionReal.afterProviderFailure("JEV_TIMEOUT").mode).toBe("UNAVAILABLE");
    const noFallback = service({ mode: "auto", provider: "typesafe", allowDemoFallback: false });
    expect(noFallback.afterProviderFailure("JEV_TIMEOUT")).toMatchObject({ mode: "UNAVAILABLE", modeReason: "JEV_TIMEOUT", fallbackSuppressed: true });
  });

  it("respects fallback policy when privacy prevents a real call", () => {
    const automatic = service({ mode: "auto", provider: "typesafe", allowDemoFallback: true });
    const real = service({ mode: "real", provider: "typesafe", allowDemoFallback: true });
    expect(guardTriagePrivacy(automatic.choose(input()), automatic)).toMatchObject({ mode: "DEMO", useRealProvider: false, modeReason: "PRIVACY_GUARD_BLOCKED" });
    expect(guardTriagePrivacy(real.choose(input()), real)).toMatchObject({ mode: "UNAVAILABLE", useRealProvider: false, useDemoProvider: false });
  });

  it("blocks simulated, injected, unapproved and unsupported provider calls", () => {
    const auto = service({ mode: "auto", provider: "typesafe", allowDemoFallback: true });
    expect(auto.choose(input({ isSimulated: true })).modeReason).toBe("SIMULATED_INPUT");
    expect(auto.choose(input({ promptInjectionDetected: true })).modeReason).toBe("PROMPT_INJECTION_BLOCKED");
    expect(auto.choose(input({ modelApproved: false })).modeReason).toBe("MODEL_NOT_APPROVED");
    expect(service({ mode: "real", provider: "vercel", allowDemoFallback: false }).choose(input()).modeReason).toBe("PROVIDER_NOT_SUPPORTED");
  });

  it("does not claim connectivity before a real request has completed", () => {
    const modeService = service({ mode: "real", provider: "typesafe", allowDemoFallback: false });
    expect(modeService.status({ modelApprovalStatus: "ACTIVE", apiKeyConfigured: true })).toMatchObject({
      credentialsConfigured: true, providerReadyToTest: true, availability: "NOT_CHECKED", lastConnectionCheck: null
    });
    modeService.recordConnection(false, "JEV_INVALID_CREDENTIALS");
    expect(modeService.status({ modelApprovalStatus: "ACTIVE", apiKeyConfigured: true }).lastConnectionCheck).toMatchObject({
      status: "UNAVAILABLE", reason: "JEV_INVALID_CREDENTIALS"
    });
  });
});
