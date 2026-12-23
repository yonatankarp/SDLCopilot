/**
 * What a status means for the rest of the lab: its column, its label and colour on the page, and what it allows.
 * The core has the statuses every ticket can have; features add theirs (Feature.statuses), so a new status is a
 * line in its feature, not here. The page gets the whole table from GET /api/statuses.
 */
export interface StatusInfo {
  /** The board column it shows in. */
  column: (typeof COLUMNS)[number];
  /** What the page calls it: for a status that waits for you, what you need to do. */
  label: string;
  /** Its colour on the page. */
  tone: "neutral" | "active" | "attention" | "danger" | "success" | "merged";
  /** Where it puts the ticket in the phases on the page, when that isn't the ticket's phase ("finished": past the last one). */
  step?: string;
  /** The work is finished: what's left is shipping it, or it has shipped (done on). */
  workDone?: boolean;
  /** The work stopped before it finished and waits for you to start it again (failed, cancelled…). */
  stopped?: boolean;
  /** A feature's own work runs with no agent run (the checks): Cancel ends it at once. */
  background?: boolean;
  /** What the ticket is doing, in a word, where its step says too little ("checks", "pr open"): the issue label shows it. */
  activity?: string;
  /** Nothing runs and the worktree is there: a message from you starts a new run. */
  followUp: boolean;
  /** Waiting for you with nothing running: Cancel ends it right away (otherwise Cancel stops the run). */
  resting: boolean;
  /** Cancel applies (the page shows the button). */
  cancellable: boolean;
  /** When a run ends here, it's a milestone (the audit trail records it). */
  recorded: boolean;
  /** What a server restart turns it into: the run that was going is gone. */
  afterRestart?: string;
  /** A feature's own flags (whether a ticket can ship…): the core passes them on to the page and never reads them. */
  [flag: string]: unknown;
}

export const COLUMNS = ["Queued", "Running", "Needs you", "In review", "Done", "Stopped"] as const;

type Flags = Partial<Omit<StatusInfo, "column" | "label" | "tone">>;
/** A status: its column, label and tone, then only the flags that are true. */
export const status = (column: StatusInfo["column"], label: string, tone: StatusInfo["tone"], flags: Flags = {}): StatusInfo => ({
  column, label, tone, followUp: false, resting: false, cancellable: false, recorded: false, ...flags,
});

export const CORE_STATUSES: Record<string, StatusInfo> = {
  queued: status("Queued", "Queued", "neutral", { cancellable: true, afterRestart: "interrupted" }),
  running: status("Running", "Running", "active", { cancellable: true, afterRestart: "interrupted" }),
  needs_input: status("Needs you", "Answer needed", "attention", { cancellable: true, afterRestart: "interrupted" }),
  // A fix run that left something only you can settle (its "## Needs you" section): it waits, nothing runs.
  needs_decision: status("Needs you", "Decision needed", "attention", { followUp: true, resting: true, cancellable: true, recorded: true, stopped: true }),
  // The lab held back a run (or a run used what was left) because the ticket reached MAX_TICKET_USD. It survives a restart.
  cost_cap: status("Needs you", "Cost cap reached", "attention", { followUp: true, resting: true, cancellable: true, recorded: true }),
  done: status("Done", "Done", "success", { followUp: true, recorded: true, workDone: true }),
  // You marked it done: nothing needed to change (Mark done). Nothing ships; a reply starts a new run.
  no_change: status("Done", "Nothing to change", "success", { followUp: true, recorded: true }),
  // Failed or cut off by a restart: your turn. Retry (a message) resumes it where it stopped; Cancel closes it.
  failed: status("Needs you", "Failed", "danger", { followUp: true, resting: true, cancellable: true, recorded: true, stopped: true }),
  interrupted: status("Needs you", "Interrupted", "danger", { followUp: true, resting: true, cancellable: true, stopped: true }),
  cancelled: status("Stopped", "Cancelled", "neutral", { followUp: true, recorded: true, stopped: true }),
};

/** The home screen's wording for a ticket in a status. The status's owner (core or feature) supplies it. */
export interface Summary {
  /** What's waiting (Needs you) or the pull request's state (On GitHub). */
  line?: string;
  /** The button's label. */
  action?: string;
  /** The drawer tab the button opens; default: the conversation. */
  tab?: string;
  /** The words shown in Working on it. */
  phase?: string;
}

/** The core's own statuses' wording. */
export function coreSummary(t: { status: string; phase: string }): Summary | undefined {
  if (t.status === "needs_input") return { line: "a question is waiting for your answer", action: "Answer" };
  if (t.status === "cost_cap") return { line: "it reached its cost cap", action: "Decide" };
  if (t.status === "failed") return { line: "the run failed: Retry resumes it", action: "See what failed" };
  if (t.status === "interrupted") return { line: "a restart stopped the run: Retry resumes it", action: "See what failed" };
  if (t.status === "queued") return { phase: "Queued · waiting to start" };
  if (t.status === "running") return { phase: t.phase === "build" ? "Building" : `Working on the ${t.phase}` };
  return undefined;
}
