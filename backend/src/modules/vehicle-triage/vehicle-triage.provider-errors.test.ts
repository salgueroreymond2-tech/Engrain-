import { AuthenticationError } from "@typesafe-ai/sdk";
import { describe, expect, it } from "vitest";

import { providerFailureCode } from "./vehicle-triage.service";

describe("providerFailureCode", () => {
  it("reports invalid TypeSafe credentials without exposing response details", () => {
    const error = new AuthenticationError(401, { message: "secret detail must not be returned" }, new Headers());
    expect(providerFailureCode(error)).toBe("JEV_INVALID_CREDENTIALS");
    expect(providerFailureCode(new Error("JEV_INVALID_RESPONSE"))).toBe("JEV_INVALID_RESPONSE");
  });
});
