import { env } from "../../config/env";

type Entry = { startedAt: number; count: number };
const entries = new Map<string, Entry>();

export const consumeAgentRateLimit = (key: string, now = Date.now()): boolean => {
  const entry = entries.get(key);
  if (!entry || now - entry.startedAt >= env.AI_AGENT_RATE_LIMIT_WINDOW_MS) {
    entries.set(key, { startedAt: now, count: 1 });
    return true;
  }
  if (entry.count >= env.AI_AGENT_RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
};

export const resetAgentRateLimitsForTests = (): void => entries.clear();
