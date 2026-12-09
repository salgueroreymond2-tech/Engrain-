import { env } from "../../config/env";
import { contextualAgentService } from "./contextual.service";

/** Timers only wake the durable PostgreSQL worker; pending tasks are never held solely in memory. */
export const startContextualWorker = () => {
  if (!env.AI_CONTEXTUAL_ENABLED) return () => {};
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastScheduleCheck = 0;
  const tick = async () => {
    if (stopped) return;
    try {
      if (Date.now() - lastScheduleCheck >= 60 * 60_000) {
        const scan = await contextualAgentService.schedulePreventive();
        lastScheduleCheck = Date.now() - (scan.truncated ? 59 * 60_000 : 0);
      }
      await contextualAgentService.processPending();
    } catch {
      // Never log Prisma errors/URLs, prompts, responses or personal data.
      console.error("AI_CONTEXTUAL_WORKER_RETRY_PENDING");
    } finally {
      if (!stopped) { timer = setTimeout(() => { void tick(); }, 15_000); timer.unref(); }
    }
  };
  timer = setTimeout(() => { void tick(); }, 2_000); timer.unref();
  return () => { stopped = true; if (timer) clearTimeout(timer); };
};
