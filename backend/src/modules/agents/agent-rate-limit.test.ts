import { afterEach, describe, expect, it } from "vitest";

import { consumeAgentRateLimit, resetAgentRateLimitsForTests } from "./agent-rate-limit";

afterEach(resetAgentRateLimitsForTests);

describe("agent request rate limit", () => {
  it("limits an individual key, isolates users and resets after the configured window", () => {
    const now = 1_000_000;
    for (let count = 0; count < 20; count += 1) expect(consumeAgentRateLimit("user-a:127.0.0.1", now)).toBe(true);
    expect(consumeAgentRateLimit("user-a:127.0.0.1", now)).toBe(false);
    expect(consumeAgentRateLimit("user-b:127.0.0.1", now)).toBe(true);
    expect(consumeAgentRateLimit("user-a:127.0.0.1", now + 15 * 60 * 1_000)).toBe(true);
  });
});
