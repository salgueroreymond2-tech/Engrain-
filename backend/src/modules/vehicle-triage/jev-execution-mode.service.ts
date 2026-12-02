import { env } from "../../config/env";

export type JevExecutionMode = "REAL" | "DEMO" | "UNAVAILABLE";
export type JevModeReason =
  | "EXPLICIT_DEMO_MODE"
  | "MISSING_CREDENTIALS"
  | "PROVIDER_DISABLED"
  | "MODEL_NOT_APPROVED"
  | "PROVIDER_NOT_SUPPORTED"
  | "JEV_PROVIDER_ERROR"
  | "SIMULATED_INPUT"
  | "PROMPT_INJECTION_BLOCKED"
  | "PRIVACY_GUARD_BLOCKED"
  | "PROVIDER_ERROR"
  | "JEV_TIMEOUT"
  | "JEV_RATE_LIMITED"
  | "JEV_INVALID_CREDENTIALS"
  | "JEV_INVALID_RESPONSE"
  | "JEV_NETWORK_ERROR"
  | "REAL_PROVIDER_READY"
  | "EXPLICIT_REAL_MODE";

export type JevExecutionChoice = {
  mode: JevExecutionMode;
  useRealProvider: boolean;
  useDemoProvider: boolean;
  modeReason: JevModeReason;
  fallbackSuppressed?: boolean;
};

export type JevConnectionCheck = {
  status: "AVAILABLE" | "UNAVAILABLE";
  checkedAt: string;
  reason?: string;
};

type ModeInput = {
  apiKeyConfigured: boolean;
  modelApproved: boolean;
  providerEnabled: boolean;
  providerSupported: boolean;
  isSimulated: boolean;
  promptInjectionDetected: boolean;
};

export type JevExecutionConfiguration = {
  mode: "auto" | "real" | "demo";
  provider: string;
  allowDemoFallback: boolean;
};

export class JevExecutionModeService {
  private lastConnectionCheck: JevConnectionCheck | null = null;

  constructor(private readonly configuration: JevExecutionConfiguration = {
    mode: env.JEV_MODE,
    provider: env.JEV_PROVIDER,
    allowDemoFallback: env.JEV_ALLOW_DEMO_FALLBACK
  }) {}

  choose(input: ModeInput): JevExecutionChoice {
    if (this.configuration.mode === "demo") return this.demo("EXPLICIT_DEMO_MODE");

    const configuredProviderSupported = this.configuration.provider === "typesafe" && input.providerSupported;
    const blockedReason = !configuredProviderSupported
      ? "PROVIDER_NOT_SUPPORTED"
      : !input.providerEnabled
        ? "PROVIDER_DISABLED"
        : !input.apiKeyConfigured
          ? "MISSING_CREDENTIALS"
          : !input.modelApproved
            ? "MODEL_NOT_APPROVED"
            : input.isSimulated
              ? "SIMULATED_INPUT"
              : input.promptInjectionDetected
                ? "PROMPT_INJECTION_BLOCKED"
                : null;

    if (blockedReason === null) {
      return { mode: "REAL", useRealProvider: true, useDemoProvider: false, modeReason: this.configuration.mode === "real" ? "EXPLICIT_REAL_MODE" : "REAL_PROVIDER_READY" };
    }

    if (this.configuration.mode === "real") return this.unavailable(blockedReason);
    return this.autoFallback(blockedReason);
  }

  afterProviderFailure(reason: JevModeReason): JevExecutionChoice {
    if (this.configuration.mode === "auto") return this.autoFallback(reason);
    return this.unavailable(reason);
  }

  recordConnection(success: boolean, reason?: JevModeReason): void {
    this.lastConnectionCheck = {
      status: success ? "AVAILABLE" : "UNAVAILABLE",
      checkedAt: new Date().toISOString(),
      ...(reason ? { reason } : {})
    };
  }

  status(input: { modelApprovalStatus: string; apiKeyConfigured: boolean }) {
    const providerSupported = this.configuration.provider === "typesafe";
    const providerEnabled = env.TYPESAFE_ENABLED;
    return {
      configuredMode: this.configuration.mode,
      provider: this.configuration.provider,
      model: providerSupported ? env.TYPESAFE_MODEL : null,
      credentialsConfigured: providerSupported && input.apiKeyConfigured,
      providerEnabled,
      modelApprovalStatus: input.modelApprovalStatus,
      providerReadyToTest: providerSupported && providerEnabled && input.apiKeyConfigured && input.modelApprovalStatus === "ACTIVE",
      demoFallbackAllowed: this.configuration.allowDemoFallback,
      availability: this.lastConnectionCheck?.status ?? "NOT_CHECKED",
      lastConnectionCheck: this.lastConnectionCheck,
      simulatedWhenSelected: this.configuration.mode === "demo"
    };
  }

  private autoFallback(reason: JevModeReason): JevExecutionChoice {
    if (this.configuration.allowDemoFallback) return this.demo(reason);
    return { ...this.unavailable(reason), fallbackSuppressed: true };
  }

  private demo(reason: JevModeReason): JevExecutionChoice {
    return { mode: "DEMO", useRealProvider: false, useDemoProvider: true, modeReason: reason };
  }

  private unavailable(reason: JevModeReason): JevExecutionChoice {
    return { mode: "UNAVAILABLE", useRealProvider: false, useDemoProvider: false, modeReason: reason };
  }
}

/** Free-form reports are not yet safe to send to an external provider. */
export const guardTriagePrivacy = (choice: JevExecutionChoice, service: Pick<JevExecutionModeService, "afterProviderFailure">): JevExecutionChoice =>
  choice.useRealProvider ? service.afterProviderFailure("PRIVACY_GUARD_BLOCKED") : choice;

export const jevExecutionModeService = new JevExecutionModeService();
