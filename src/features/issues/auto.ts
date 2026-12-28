import type { Settings } from "../../core/settings.ts";
import type { StatusInfo } from "../../core/statuses.ts";

/** The label the lab watches. It can't be configured. */
export const READY_LABEL = "agent: ready";

/** The issues feature's settings: autoStartSettings reads and checks both. */
export const ISSUE_SETTINGS: Settings = {
  AUTO_START: { meaning: "on or off: start open issues labelled \"agent: ready\" by owners, members and collaborators, in the GitHub repos you can pick (default off)", default: "off", check: (_v, _n, env) => void autoStartSettings(env) },
  ISSUE_POLL_MIN: { meaning: "Minutes between looks for issues labelled \"agent: ready\" (default 5)", default: "5" },
};

/** AUTO_START (on or off, default off) and ISSUE_POLL_MIN (default 5): a bad value stops the server at startup. */
export function autoStartSettings(env: Record<string, string | undefined>): { enabled: boolean; pollMin: number } {
  const mode = env.AUTO_START ?? ISSUE_SETTINGS.AUTO_START.default;
  if (mode !== "on" && mode !== "off") throw new Error("AUTO_START must be on or off");
  const raw = env.ISSUE_POLL_MIN ?? ISSUE_SETTINGS.ISSUE_POLL_MIN.default!;
  const pollMin = Number(raw);
  if (!Number.isFinite(pollMin) || pollMin <= 0) throw new Error(`ISSUE_POLL_MIN must be a positive number of minutes, not "${raw}"`);
  return { enabled: mode === "on", pollMin };
}

/** Does an auto-started ticket still hold a slot? From creation until its PR opens, it ends, or it stops. Needs you counts. */
export function autoInFlight(status: string, info: StatusInfo | undefined, prOpened: boolean): boolean {
  if (prOpened) return false;
  if (info?.waiting) return false; // waiting for a blocker to merge: no slot, or waiting tickets could keep their blockers from starting
  if (status === "cancelled" || status === "failed" || status === "interrupted") return false;
  if (info?.column === "Stopped" || info?.step === "finished") return false;
  return true;
}
