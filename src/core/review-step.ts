import type { SDKResultSuccess } from "@anthropic-ai/claude-agent-sdk";
import type { Core, FixKind, Job, Run } from "./feature.ts";
import { when } from "./markdown.ts";
import type { Item, Ticket } from "./store.ts";

/**
 * The round loop a review-like step shares (the review, the security review): queue the reviewer with its round,
 * check its findings list, keep its verdict, then go on, stop at maxRounds, or send the blocking findings to a fix
 * run in the build's session. A stuck verdict (the fix fixed none of them) first gets one fix run on the strong tier,
 * unless the fix just ran on strong, the round limit is reached, or the budget left is under one build run.
 * Each feature keeps its own prompts, statuses, settings and what it judges.
 */
export interface ReviewStep<Out, F> {
  /** The phase, the item kind of its verdicts, and the step continueAfter goes on from. */
  name: string;
  /** The feature's own status for a step that can't go on. */
  failed: string;
  /** In the labels: "review, round 2", "fix after review 2". */
  label: string;
  /** In the error when the output has no findings list: "The reviewer returned no findings list." */
  who: string;
  /** Fix runs after a blocking verdict (read each time: the setting is live). */
  maxRounds: () => number;
  /** The verdict on the output: the item's text and meta, its blocking findings, and why to stop instead of a fix run. */
  judge: (run: Run, out: Out, round: number) => { text: string; meta: Record<string, unknown>; blocking: F[]; stuck?: string };
  fixPrompt: (blocking: F[]) => string;
}

/** The review round of this cycle: the feature's own counter (core.counters). */
type Round = { round: number; escalated?: number };

export function reviewStep<Out extends { summary: string; findings: unknown[] }, F>(core: Core, step: ReviewStep<Out, F>) {
  const { addItem, setStatus, enqueue, store } = core;
  const round = (job: Pick<Job, "counters">) => core.counters<Round>(job).round ?? 0;
  return {
    round,
    /** Queues the reviewer on the ticket with this round's count. */
    queue(ticket: Ticket, job: Job, prompt: string): void {
      const r = round(job);
      enqueue(ticket.id, prompt, { phase: step.name, label: `${step.label}, round ${r + 1}`, counters: core.withCounters(job, { ...core.counters<Round>(job), round: r }) });
    },
    /** The phase's onSuccess: the reviewer's verdict. */
    reviewed(run: Run, msg: SDKResultSuccess): void | Promise<void> {
      const { ticket, job } = run;
      const r = round(job);
      const meta = { costUsd: msg.total_cost_usd, turns: msg.num_turns, ...run.model };
      const out = msg.structured_output as Partial<Out> | undefined;
      if (typeof out?.summary !== "string" || !Array.isArray(out.findings)) {
        addItem(ticket.id, { kind: "error", text: `The ${step.who} returned no findings list.`, meta });
        return void setStatus(ticket.id, step.failed);
      }
      const v = step.judge(run, out as Out, r);
      addItem(ticket.id, { kind: step.name, text: v.text, meta: { ...meta, round: r + 1, ...v.meta, blocking: v.blocking.length } });
      if (!v.blocking.length) return core.continueAfter(step.name, { ticket: store.getTicket(ticket.id)!, job, signal: run.signal });
      if (r >= step.maxRounds()) return void setStatus(ticket.id, step.failed);
      if (v.stuck) {
        const build = core.modelOf(store.getTicket(ticket.id)!, "build");
        const onStrong = !!core.counters<Round>(job).escalated || build.tier === "strong";
        if (!onStrong && core.buildRunFits(ticket.id)) {
          const model = { tier: "strong" as const, effort: build.effort, model: core.models.tiers.strong };
          const label = `fix after ${step.label} ${r + 1}, escalated to strong`;
          addItem(ticket.id, { kind: "setup", text: `The last fix fixed none of the blocking findings, so the lab is trying one round on the strong tier (${model.model}, ${model.effort} effort) before it stops for you: ${label}.`, meta: { escalated: true, from: build.tier, ...model, label } });
          return void enqueue(ticket.id, step.fixPrompt(v.blocking), { resume: true, fix: true, fixKind: step.name as FixKind, label, model, counters: core.withCounters(job, { round: r + 1, escalated: 1 }) });
        }
        const why = onStrong ? "" : " The lab didn't try the strong tier first: what is left of the ticket's cost cap wouldn't cover another full run.";
        addItem(ticket.id, { kind: "error", text: v.stuck + why, meta: {} });
        return void setStatus(ticket.id, step.failed);
      }
      // Only this step's count carries over (withCounters): the steps before it start fresh after the fix.
      enqueue(ticket.id, step.fixPrompt(v.blocking), { resume: true, fix: true, fixKind: step.name as FixKind, label: `fix after ${step.label} ${r + 1}`, counters: core.withCounters(job, { round: r + 1 }) });
    },
  };
}

/** The audit file of a review-like step: every round of `kind`, oldest first, with its verdict and findings; null with no round. */
export function renderRounds(t: Ticket, items: Item[], kind: string, heading: string, extra?: (round: Item) => string[]): string | null {
  const rounds = items.filter((i) => i.kind === kind);
  if (!rounds.length) return null;
  const out = [`# ${heading}: ${t.title}`, "", "| | |", "|---|---|", `| Ticket | \`${t.id}\` |`, `| Rounds | ${rounds.length} |`];
  for (const r of rounds) {
    const verdict = Number(r.meta.blocking) ? `${r.meta.blocking} blocking, sent back to the build` : "passed";
    out.push("", `## Round ${r.meta.round}: ${verdict}`, "", `${when(r.ts)} · ${r.meta.tier} (${r.meta.effort}), ${r.meta.model}`, "", r.text, ...(extra?.(r) ?? []));
  }
  return out.join("\n") + "\n";
}
