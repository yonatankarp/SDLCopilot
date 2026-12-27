import fs from "node:fs";
import type { FeatureFactory } from "../../core/feature.ts";
import { found, HttpError, or } from "../../core/http.ts";
import { status } from "../../core/statuses.ts";
import type { Ticket } from "../../core/store.ts";
import { type Gh, githubOrigin } from "../../core/git.ts";
import { createShipper, decidedSection, fileStats, type MergeMethod, prState, shipFields } from "./ship.ts";

export interface ShipSettings {
  gh: Gh;
  /** The ticket's change without the audit trail: what ships, and the diff view. */
  diff: (t: Ticket) => string | Promise<string>;
  /** How often to look at open PRs (minutes). 0: never (tests). */
  pollMin: number;
  /** Agent runs the lab starts for an open PR since your last message (09c). */
  maxPrRuns?: number;
  /** Undoes a merge in progress (git merge --abort); tests pass one that fails. */
  abortMerge?: (worktree: string) => void;
  /** Opens the ticket for a failed base-branch CI, resting in a status (tickets' openTicket). */
  open?: (input: { repo: string; title: string; prompt: string; body: Record<string, unknown>; status: string; phase: string }) => Ticket | Promise<Ticket>;
  /** Minutes to watch a merge commit's CI before giving up (default 120). */
  ciWatchMin?: number;
  /** The clock (ms); tests pass one. */
  now?: () => number;
  /** Globs of risky paths: a PR changing one waits for you. */
  riskyPaths?: string[];
  /** How the lab merges a PR (default merge). */
  mergeMethod?: MergeMethod;
}

/**
 * Step 05: a finished ticket leaves the lab, as a PR (opened on its own) or a local merge (your button). Owns the
 * ticket's base branch and PR (fields), the ship statuses, the diff view, and the PR polling.
 * done → shipping → pr_open → merged | pr_closed (GitHub), or done → merged (a local merge).
 */
export const shipping = (s: ShipSettings): FeatureFactory => (core) => {
  const { gh, diff, abortMerge, open, now } = s;
  // Getters: the limits are read where used, so a changed setting applies to the next PR look.
  const shipper = createShipper({
    core, gh, diff, abortMerge, open, now,
    get maxPrRuns() { return s.maxPrRuns; },
    get ciWatchMin() { return s.ciWatchMin; },
    get riskyPaths() { return s.riskyPaths; },
    get mergeMethod() { return s.mergeMethod; },
  });
  // Every PR look, then the waiting tickets look at their blockers again (closed or merged outside the lab).
  const lookThenRecheck = async () => {
    try {
      return await shipper.poll();
    } finally {
      await core.feature("gates")?.recheckBlocked().catch((e: Error) => console.error(`Blockers: ${e.message}`));
    }
  };
  const ticketOf = (id: string) => found(core.store.getTicket(id), "No such ticket");
  /** "Review passed · CI 3 of 4 · merges when green": what is known of the PR; unknown parts are left out. */
  const REVIEWS: Record<string, string> = { APPROVED: "Review passed", CHANGES_REQUESTED: "Changes requested", REVIEW_REQUIRED: "Review pending" };
  const prLine = (id: string) => {
    const p = prState(core, id);
    const parts = [
      p?.review ? REVIEWS[p.review] : null,
      p?.ciTotal ? `CI ${p.ciPassed} of ${p.ciTotal}` : null,
      p?.autoMerge ? (p.risky ? "waits for you when green" : "merges when green") : null,
    ].filter(Boolean);
    return parts.length ? parts.join(" · ") : "PR open";
  };
  return {
    name: "ship",
    statuses: {
      done: { column: "Needs you", label: "Ready to merge", step: "ship", shippable: true },
      shipping: status("Running", "Shipping", "active", { step: "ship", afterRestart: "ship_failed", workDone: true }), // the work is done: Retry ships it, no agent run needed
      ship_failed: status("Needs you", "Ship failed", "danger", { step: "ship", cancellable: true, resting: true, followUp: true, shippable: true, workDone: true }),
      pr_open: status("In review", "PR open", "success", { step: "ship", followUp: true, workDone: true, activity: "pr open" }), // a follow-up's commits go to the same PR
      // The lab stopped looking after the PR (09c): CI fails on a commit it already tried, a merge failed, the run cap.
      pr_needs_you: status("Needs you", "PR needs you", "danger", { step: "ship", followUp: true, workDone: true }),
      pr_held: status("Needs you", "Ready to merge", "success", { step: "ship", followUp: true, workDone: true }), // risky paths: waits for your Merge
      merged: status("Done", "Merged", "merged", { step: "finished", workDone: true }), // merged and pr_closed: the worktree is gone
      pr_closed: status("Stopped", "PR closed", "neutral", { step: "ship", workDone: true }),
      // CI failed on the base branch after a lab merge: waits for you, nothing runs until you send a message.
      base_red: status("Needs you", "Base CI failed", "danger", { followUp: true, resting: true, cancellable: true, recorded: true }),
    },
    migrations: [
      // What the polling last read of a PR, and when it opened (the home screen's "Review passed · CI 3 of 4").
      "CREATE TABLE ship_pr (ticket_id TEXT PRIMARY KEY, opened_at INTEGER, review TEXT, ci_passed INTEGER, ci_total INTEGER, auto_merge INTEGER NOT NULL DEFAULT 0)",
      // The CI result per check, as the PR screen shows it, and whether the PR is held (a draft).
      "CREATE TABLE ship_ci (ticket_id TEXT PRIMARY KEY, checks TEXT NOT NULL, read_at INTEGER NOT NULL, draft INTEGER NOT NULL DEFAULT 0);",
      // One row per lab merge: the CI watch on the merge commit (state: watching | passed | failed | gave_up).
      "CREATE TABLE ship_base_watch (ticket_id TEXT PRIMARY KEY, repo TEXT NOT NULL, base TEXT NOT NULL, pr_url TEXT NOT NULL, merged_at INTEGER NOT NULL, merge_sha TEXT, state TEXT NOT NULL DEFAULT 'watching', failure_ticket TEXT, last_error TEXT, cleared_at INTEGER)",
      "ALTER TABLE ship_pr ADD COLUMN risky INTEGER",
      "ALTER TABLE ship_pr ADD COLUMN held_sha TEXT",
      "ALTER TABLE ship_pr ADD COLUMN held_files TEXT NOT NULL DEFAULT '[]'",
    ],
    summary: (t) => ({
      done: { line: "the work is ready to merge", action: "Merge" },
      shipping: { phase: "Shipping" },
      ship_failed: { line: "shipping failed", action: "See what failed" },
      pr_needs_you: { line: "the pull request needs you", action: "Open PR" },
      pr_open: { line: prLine(t.id) },
      pr_held: { line: "ready to merge: it changes risky paths", action: "Merge" },
      base_red: { line: "CI failed on the base branch after a merge", action: "Decide" },
    })[t.status],
    fields: (t) => ({ ...shipFields(core, t.id), prOpenedAt: prState(core, t.id)?.openedAt ?? null }),
    // The changed files are left out: a diff can take seconds on a big change, and most screens never show them (see /changes).
    detail: (t) => {
      const ci = shipper.ciOf(t.id);
      return { github: !!githubOrigin(t.repo), ci: ci && ci.readAt ? ci : null, held: !!ci?.draft, riskyHeld: shipper.heldOf(t.id), riskyFlag: !!prState(core, t.id)?.risky, decided: decidedSection(core.store.listItems(t.id)) };
    },
    on: {
      created: (t, { baseBranch }) => shipper.started(t.id, baseBranch),
      // After the audit commit, before the next job: shipping is set before anything else can start on the ticket.
      settled: (id, s) => void (s === "done" && shipper.afterDone(id)),
      // A run that ended well: its resolved merge is committed before the steps after it (checks, review) start.
      message: (run, msg) => msg.type === "result" && msg.subtype === "success" && shipper.commitResolvedMerge(run.ticket.id),
    },
    routes: [
      {
        method: "GET",
        path: /^\/api\/tickets\/([\w-]+)\/diff$/,
        handle: async ({ params: [id] }) => {
          const ticket = ticketOf(id);
          const { prUrl } = shipFields(core, id);
          if (!fs.existsSync(ticket.worktree)) throw new HttpError(410, prUrl ? `The worktree is removed: see ${prUrl}` : "The worktree is removed");
          return { diff: await diff(ticket) };
        },
      },
      {
        // The changed files with their line counts, for the screens that list them: asked for only when one shows.
        method: "GET",
        path: /^\/api\/tickets\/([\w-]+)\/changes$/,
        handle: async ({ params: [id] }) => {
          const ticket = ticketOf(id);
          if (!fs.existsSync(ticket.worktree)) return { changes: null, changesError: "The worktree is removed" };
          try {
            return { changes: fileStats(await diff(ticket)), changesError: null };
          } catch (e) {
            return { changes: null, changesError: e instanceof Error ? e.message : String(e) };
          }
        },
      },
      ...[["hold", true], ["release", false]].map(([name, on]) => ({
        method: "POST" as const,
        path: new RegExp(`^/api/tickets/([\\w-]+)/${name}$`),
        handle: async ({ params: [id] }: { params: string[] }) => {
          const ticket = ticketOf(id);
          await shipper.hold(ticket.id, on as boolean);
          return core.view(core.store.getTicket(ticket.id)!);
        },
      })),
      {
        method: "POST",
        path: /^\/api\/tickets\/([\w-]+)\/merge$/,
        handle: async ({ params: [id] }) => {
          const ticket = ticketOf(id);
          await shipper.mergeHeld(ticket.id);
          return core.view(core.store.getTicket(ticket.id)!);
        },
      },
      {
        method: "POST",
        path: /^\/api\/tickets\/([\w-]+)\/ship$/,
        handle: async ({ params: [id] }) => {
          const ticket = ticketOf(id);
          await or(409, () => shipper.ship(ticket.id));
          return core.view(core.store.getTicket(ticket.id)!);
        },
      },
    ],
    start() {
      if (!s.pollMin) return;
      // Open PRs: CI, conflicts, comments, merge (09c). Now, then every few minutes.
      const poll = () => lookThenRecheck().catch((e) => console.error(`Checking pull requests: ${e.message}`));
      // Each look schedules the next with the current PR_POLL_MIN.
      const again = () => setTimeout(() => { void poll().finally(again); }, (s.pollMin || 1) * 60_000).unref();
      void poll().finally(again);
    },
    api: {
      setBase: shipper.started, ship: shipper.ship, hold: shipper.hold, mergeHeld: shipper.mergeHeld, heldOf: shipper.heldOf, ciOf: shipper.ciOf, afterDone: shipper.afterDone, poll: lookThenRecheck,
      /** The open PR's change is unchanged (a run that edited nothing): back to pr_open, and the polling keeps watching. */
      watchAgain: (id: string) => core.setStatus(id, "pr_open"),
    } satisfies ShipApi,
  };
};

export type ShipApi = Pick<ReturnType<typeof createShipper>, "ship" | "hold" | "mergeHeld" | "heldOf" | "ciOf" | "afterDone" | "poll"> & {
  setBase: ReturnType<typeof createShipper>["started"];
  watchAgain: (id: string) => void;
};

declare module "../../core/feature.ts" {
  interface FeatureApis { ship: ShipApi }
}
