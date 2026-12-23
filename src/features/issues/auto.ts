import type { StatusInfo } from "../../core/statuses.ts";

/** The label the lab watches. It can't be configured. */
export const READY_LABEL = "agent: ready";

/** AUTO_START (on or off, default off) and ISSUE_POLL_MIN (default 5): a bad value stops the server at startup. */
export function autoStartSettings(env: Record<string, string | undefined>): { enabled: boolean; pollMin: number } {
  const mode = env.AUTO_START ?? "off";
  if (mode !== "on" && mode !== "off") throw new Error("AUTO_START must be on or off");
  const raw = env.ISSUE_POLL_MIN ?? "5";
  const pollMin = Number(raw);
  if (!Number.isFinite(pollMin) || pollMin <= 0) throw new Error(`ISSUE_POLL_MIN must be a positive number of minutes, not "${raw}"`);
  return { enabled: mode === "on", pollMin };
}

/** Does an auto-started ticket still hold a slot? From creation until its PR opens, it ends, or it stops. Needs you counts. */
export function autoInFlight(status: string, info: StatusInfo | undefined, prOpened: boolean): boolean {
  if (prOpened) return false;
  if (status === "merged" || status === "cancelled" || status === "failed" || status === "interrupted") return false;
  if (info?.column === "Stopped" || info?.step === "finished") return false;
  return true;
}
