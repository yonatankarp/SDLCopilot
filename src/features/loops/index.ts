import type { FeatureFactory, Run } from "../../core/feature.ts";
import type { Settings } from "../../core/settings.ts";
import { describeTrip, loopWatch } from "./watch.ts";

/** The loop breaker's setting. */
export const LOOP_SETTINGS: Settings = {
  LOOP_LIMIT: {
    meaning: "Times a run may repeat the same failing command, or undo the same edit, before it stops at Decision needed; 0 turns it off (default 3)",
    default: "3",
    check: (v, name) => void loopLimit(v, name),
  },
};

/** LOOP_LIMIT's value: 0 (off) or a whole number of 2 or more. Throws a message naming the setting. */
export function loopLimit(v: string | undefined = "3", name = "LOOP_LIMIT"): number {
  const n = Number(v);
  if (!v.trim() || !Number.isInteger(n) || (n !== 0 && n < 2)) throw new Error(`${name} must be 0 (off) or a whole number of 2 or more, not "${v}"`);
  return n;
}

export interface LoopSettings {
  /** LOOP_LIMIT now: read at each run's start. */
  readonly limit: number;
}

/**
 * Stops a run that goes in circles: the same failing Bash command, or the same edit undone, LOOP_LIMIT times.
 * Watches the run's stored items (subagents' calls included); a trip stops the run at Decision needed.
 */
export const loops = (s: LoopSettings): FeatureFactory => () => {
  const watches = new WeakMap<Run, ReturnType<typeof loopWatch>>();
  return {
    name: "loops",
    on: {
      runStart: (run) => {
        const limit = s.limit;
        if (limit !== 0) watches.set(run, loopWatch(limit));
      },
      item: (run, item) => {
        const trip = watches.get(run)?.item(item);
        if (!trip) return;
        const d = describeTrip(trip, run.ticket.worktree);
        run.stop({ text: d.text, meta: { by: "loop breaker", ...trip, reason: d.reason } });
      },
    },
  };
};
