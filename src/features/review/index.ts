import type { SDKResultSuccess } from "@anthropic-ai/claude-agent-sdk";
import type { FeatureFactory, Run, StepContext } from "../../core/feature.ts";
import { status } from "../../core/statuses.ts";
import type { Item, Ticket } from "../../core/store.ts";
import { when } from "../../core/markdown.ts";
import { type Handoff, renderReview, REVIEW_SCHEMA, type ReviewOutput, reviewFixPrompt, reviewPrompt, judge, type Previous, stuck } from "./prompts.ts";

/** The reviewer reads code and nothing else: no Bash, no questions (it reports, the build fixes). */
export const REVIEW_TOOLS = ["Read", "Glob", "Grep"];

export interface ReviewSettings {
  maxRounds: number;
  /** The ticket's change, without the audit trail. */
  diff: (ticket: Ticket) => string | Promise<string>;
  /** The worktree's commit now, and the change since an earlier one: a new cycle reads what changed since the last review. */
  head?: (ticket: Ticket) => string;
  diffSince?: (ticket: Ticket, commit: string) => string | Promise<string>;
}

/**
 * Step 04: after the checks pass, a reviewer in a session of its own reads the change. Blocking findings go back to
 * the build's session, at most maxRounds times; then the ticket waits for you. Not installed: a passing build is done.
 */
export const review = (s: ReviewSettings): FeatureFactory => (core) => {
  const { diff } = s;
  const { addItem, setStatus, enqueue, store } = core;
  /** The commit each queued review reads (by ticket): its card keeps it, so the next cycle can read only what changed since. */
  const reviewedAt = new Map<string, string | undefined>();

  /** Keep the security round count across the review's own counters. */
  const keep = (c: Record<string, number>): Record<string, number> => (c.securityRound !== undefined ? { securityRound: c.securityRound } : {});

  /**
   * The review before this one: the round just before in this cycle, or, starting a new cycle (a follow-up, a CI fix,
   * a merge), the ticket's last review. A new cycle then follows up on its findings instead of reviewing from scratch.
   */
  function previousReview(ticketId: string, round: number): Previous | undefined {
    const last = store.listItems(ticketId).filter((i) => i.kind === "review").at(-1);
    if (!last || (round > 0 && Number(last.meta.round) !== round)) return undefined;
    const arr = (v: unknown) => (Array.isArray(v) ? v : []);
    return { findings: arr(last.meta.findings), tests: arr(last.meta.tests), head: typeof last.meta.head === "string" ? last.meta.head : undefined };
  }

  /** What changed since the last review's commit ("" when unknown or nothing). */
  async function changedSince(ticket: Ticket, prev: Previous | undefined): Promise<string> {
    if (!prev?.head || !s.diffSince) return "";
    try {
      return await s.diffSince(ticket, prev.head);
    } catch {
      return ""; // its commit is gone (a rebase): the whole change is reviewed, as before
    }
  }

  /** An open PR whose last review passed, and no code changed since (a CI fix or comments run that edited nothing; fbd2: twice). */
  async function unchangedOnPr(ticket: Ticket): Promise<boolean> {
    if (!core.feature("ship")) return false; // pr_url and pr_open are the ship feature's
    const row = store.db.prepare("SELECT pr_url FROM tickets WHERE id = ?").get(ticket.id) as { pr_url: string | null } | undefined;
    const last = store.listItems(ticket.id).filter((i) => i.kind === "review").at(-1);
    if (!row?.pr_url || !last || Number(last.meta.blocking ?? 1) > 0 || typeof last.meta.head !== "string" || !s.diffSince) return false;
    try {
      return !(await s.diffSince(ticket, last.meta.head)).trim();
    } catch {
      return false; // its commit is gone (a rebase): review it
    }
  }

  /**
   * The checks passed (or there are none): queue the reviewer on the change. Nothing changed: nothing to review, and
   * nothing to ship either, so it waits for you instead of passing as done (green checks on untouched code prove nothing).
   */
  async function start({ ticket, job, signal, next }: StepContext): Promise<void> {
    let change: string;
    try {
      change = await diff(ticket);
    } catch (err) {
      addItem(ticket.id, { kind: "error", text: `Could not collect the change for review: ${err instanceof Error ? err.message : err}`, meta: {} });
      return void setStatus(ticket.id, "review_failed");
    }
    if (!change.trim()) {
      addItem(ticket.id, { kind: "error", text: "The build changed no code, so there is nothing to review or ship. Tell the agent what to do next, or press Mark done if nothing needed to change.", meta: {} });
      return void setStatus(ticket.id, "needs_decision");
    }
    const round = job.counters.reviewRound ?? 0;
    if (round === 0 && (await unchangedOnPr(ticket))) {
      addItem(ticket.id, { kind: "ship", text: "The run changed no code since the last review passed, so nothing was reviewed or pushed: pushing would only start CI over. The lab keeps watching the pull request.", meta: {} });
      return void setStatus(ticket.id, "pr_open");
    }
    const checkCommand = String(core.view(ticket).checkCommand ?? ""); // the plan's, if there was one
    // The spec and plan to judge against (gates'); without them, the request.
    const docs = core.feature<{ handoff: (id: string) => Handoff }>("gates")?.handoff(ticket.id) ?? { request: ticket.prompt, plan: "" };
    // The linked issue as GitHub has it now, read here: the reviewer can't run gh.
    const issue = (await core.feature<{ issueNow?: (id: string) => Promise<string> }>("issues")?.issueNow?.(ticket.id)) ?? "";
    if (signal.aborted) return void setStatus(ticket.id, "cancelled");
    const visual = core.feature<{ forReview: (id: string) => string }>("visual")?.forReview(ticket.id) ?? "";
    const prev = previousReview(ticket.id, round);
    const head = s.head?.(ticket);
    enqueue(ticket.id, reviewPrompt({ ...docs, issue }, change, checkCommand, prev, visual, await changedSince(ticket, prev)), { phase: "review", label: `review, round ${round + 1}`, counters: { ...keep(job.counters), reviewRound: round } });
    reviewedAt.set(ticket.id, head);
  }

  /** The reviewer's verdict. Blocking findings go back to the build's session, until maxRounds; then it waits for you. */
  function reviewed(run: Run, msg: SDKResultSuccess): void | Promise<void> {
    const { ticket, job } = run;
    const round = job.counters.reviewRound ?? 0;
    const meta = { costUsd: msg.total_cost_usd, turns: msg.num_turns, ...run.model };
    const out = msg.structured_output as Partial<ReviewOutput> | undefined;
    if (typeof out?.summary !== "string" || !Array.isArray(out.findings)) {
      addItem(ticket.id, { kind: "error", text: "The reviewer returned no findings list.", meta });
      return void setStatus(ticket.id, "review_failed");
    }
    // The rows' gaps join the reviewer's own findings (09d); against the spec the review saw.
    const spec = core.feature<{ handoff: (id: string) => Handoff }>("gates")?.handoff(ticket.id).spec;
    const prev = previousReview(ticket.id, round);
    const result = judge(spec, out as ReviewOutput, prev);
    const blocking = result.findings.filter((f) => f.severity === "blocking");
    const head = reviewedAt.get(ticket.id);
    const security = out.security && typeof out.security.relevant === "boolean" ? { relevant: out.security.relevant, reason: String(out.security.reason ?? "") } : { relevant: false, reason: "" };
    const visual = core.feature<{ forReview: (id: string) => string }>("visual")?.forReview(ticket.id) ?? "";
    addItem(ticket.id, { kind: "review", text: renderReview(result), meta: { ...meta, security, visual, round: round + 1, head, findings: result.findings, tests: result.tests, previous: result.previous, blocking: blocking.length, criteria: result.criteria } });
    if (!blocking.length) return core.continueAfter("review", { ticket: store.getTicket(ticket.id)!, job, signal: run.signal });
    if (round >= s.maxRounds) return void setStatus(ticket.id, "review_failed");
    // The last fix changed none of them: another fix run would send the same list back. Ask you instead.
    if (prev && stuck(blocking, result.previous ?? [])) {
      addItem(ticket.id, { kind: "error", text: `The review found the same blocking problems as the last one, so the lab stopped instead of sending them back again: ${blocking.map((f) => f.title).join("; ")}. Reply with what to do: a fix, or why a finding doesn't apply.`, meta: {} });
      return void setStatus(ticket.id, "review_failed");
    }
    enqueue(ticket.id, reviewFixPrompt(blocking), { resume: true, fix: true, label: `fix after review ${round + 1}`, counters: { ...keep(job.counters), reviewRound: round + 1 } });
  }

  return {
    name: "review",
    statuses: {
      reviewing: status("Running", "Reviewing", "active", { step: "review", cancellable: true, afterRestart: "interrupted" }),
      review_failed: status("Needs you", "Review failed", "danger", { step: "review", cancellable: true, resting: true, followUp: true, recorded: true }),
    },
    summary: (t) =>
      t.status === "reviewing" ? { phase: "Reviewing the change" }
      : t.status === "review_failed" ? { line: "the review found problems", action: "See what failed" }
      : undefined,
    phases: [{
      name: "review", order: 40, tools: REVIEW_TOOLS, maxTurns: 40, model: { tier: "strong", effort: "high" }, modelFallback: "plan", // tickets from 03e: the plan's, the other strong-model reader
      schema: REVIEW_SCHEMA, ownSession: true, running: "reviewing", failed: "review_failed", onSuccess: reviewed,
    }],
    afterBuild: start,
    api: {
      /** The newest review's verdict on whether the change is security-relevant. */
      securityFlag: (ticketId: string): { relevant: boolean; reason: string } | undefined => {
        const last = store.listItems(ticketId).filter((i) => i.kind === "review").at(-1);
        return last?.meta.security as { relevant: boolean; reason: string } | undefined;
      },
    },
    artifacts: (t, items) => ({ "review.md": renderReviews(t, items) }),
  };
};

/** review.md: every review round, newest last, each with its findings as the reviewer wrote them. */
export function renderReviews(t: Ticket, items: Item[]): string | null {
  const reviews = items.filter((i) => i.kind === "review");
  if (!reviews.length) return null;
  const out = [`# Review: ${t.title}`, "", "| | |", "|---|---|", `| Ticket | \`${t.id}\` |`, `| Rounds | ${reviews.length} |`];
  for (const r of reviews) {
    const verdict = Number(r.meta.blocking) ? `${r.meta.blocking} blocking, sent back to the build` : "passed";
    out.push("", `## Round ${r.meta.round}: ${verdict}`, "", `${when(r.ts)} · ${r.meta.tier} (${r.meta.effort}), ${r.meta.model}`, "", r.text);
    if (typeof r.meta.visual === "string" && r.meta.visual) out.push("", "### Screens captured", "", r.meta.visual);
  }
  return out.join("\n") + "\n";
}

