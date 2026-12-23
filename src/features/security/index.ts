import { type Settings, whole } from "../../core/settings.ts";
import fs from "node:fs";
import path from "node:path";
import type { SDKResultSuccess } from "@anthropic-ai/claude-agent-sdk";
import type { FeatureFactory, Run, StepContext } from "../../core/feature.ts";
import { relativeInside } from "../../core/permissions.ts";
import { status } from "../../core/statuses.ts";
import type { Item, Ticket } from "../../core/store.ts";
import { when } from "../../core/markdown.ts";
import { parsePatterns, securityMatches, type PatternMatch } from "./patterns.ts";
import { judgeSecurity, type Handoff, renderSecurity, SECURITY_SCHEMA, securityFixPrompt, securityPrompt, type SecurityFinding, type SecurityOutput, type Trigger } from "./prompts.ts";

/** The security reviewer reads code and nothing else: no Bash, no edits, no questions. */
export const SECURITY_TOOLS = ["Read", "Glob", "Grep"];

export interface SecuritySettings {
  maxRounds: number;
  /** The ticket's change, without the audit trail. */
  diff: (ticket: Ticket) => string | Promise<string>;
  patterns: RegExp[];
}

/**
 * After the general review passes: if the change is security-relevant (a pattern matched, or the reviewer flagged it),
 * a security-only reviewer in a session of its own reads it. Fails closed: no verdict, no ship.
 */
/** The security review's counts on a job: its round in this cycle. */
type SecurityCounts = { round: number };

/** The security review's settings. */
export const SECURITY_SETTINGS: Settings = {
  MAX_SECURITY_ROUNDS: { meaning: "Fix runs after a blocking security review (default 2)", default: "2", check: whole(0) },
  SECURITY_PATTERNS: { meaning: "Comma-separated regular expressions the security review flags in a diff (default built in)", check: (v) => void parsePatterns(v) },
};

export const security = (s: SecuritySettings): FeatureFactory => (core) => {
  const { addItem, setStatus, enqueue, store } = core;

  /** A finding blocks only if its file is a real file inside the worktree. */
  function exists(ticket: Ticket, file: string): boolean {
    const resolved = path.resolve(ticket.worktree, file);
    if (relativeInside(resolved, ticket.worktree) === null) return false;
    return fs.existsSync(resolved);
  }

  /** The previous round's findings, in this cycle. */
  function previous(ticketId: string, round: number): SecurityFinding[] | undefined {
    if (round === 0) return undefined;
    const last = store.listItems(ticketId).filter((i) => i.kind === "security").at(-1);
    if (!last || Number(last.meta.round) !== round) return undefined;
    return Array.isArray(last.meta.findings) ? (last.meta.findings as SecurityFinding[]) : [];
  }

  async function start({ ticket, job, signal, next }: StepContext): Promise<void> {
    const flagOf = core.feature("review")?.securityFlag;
    if (!flagOf) return next(); // no general review installed: nothing to follow
    let change: string;
    try {
      change = await s.diff(ticket);
    } catch (err) {
      addItem(ticket.id, { kind: "error", text: `Could not collect the change for the security review: ${err instanceof Error ? err.message : err}`, meta: {} });
      return void setStatus(ticket.id, "security_failed");
    }
    if (!change.trim()) return next();
    const round = core.counters<SecurityCounts>(job).round ?? 0;
    const matches: PatternMatch[] = securityMatches(change, s.patterns);
    const flag = flagOf(ticket.id);
    if (!(round > 0 || matches.length || flag?.relevant)) {
      addItem(ticket.id, {
        kind: "securitytrigger",
        text: "Security review skipped: no security pattern matched and the reviewer didn't flag the change." + (flag?.reason ? ` Reviewer: ${flag.reason}` : ""),
        meta: { ran: false, matches: [], flag: flag?.reason ?? "" },
      });
      return next();
    }
    const flagReason = flag?.relevant ? flag.reason : "";
    const why = [
      ...(matches.length ? [`patterns matched: ${matches.map((m) => m.where).join("; ")}`] : []),
      ...(flag?.relevant ? [`the reviewer flagged it: ${flag.reason}`] : []),
      ...(round > 0 ? ["it ran in an earlier round of this cycle"] : []),
    ];
    addItem(ticket.id, { kind: "securitytrigger", text: `Security review: ${why.join("; ")}`, meta: { ran: true, matches, flag: flagReason, round: round + 1 } });
    const ctx = core.reviewContext(ticket);
    const docs = ctx.docs ?? { request: ticket.prompt, plan: "" };
    // The linked issue as GitHub has it now, read here: the reviewer can't run gh.
    const issue = (await ctx.issue?.()) ?? "";
    if (signal.aborted) return void setStatus(ticket.id, "cancelled");
    const prev = previous(ticket.id, round);
    enqueue(ticket.id, securityPrompt({ ...docs, issue }, change, { matches, flag: flagReason }, prev && { findings: prev }), {
      phase: "security", label: `security review, round ${round + 1}`, counters: core.withCounters(job, { round }),
    });
  }

  function reviewed(run: Run, msg: SDKResultSuccess): void | Promise<void> {
    const { ticket, job } = run;
    const round = core.counters<SecurityCounts>(job).round ?? 0;
    const meta = { costUsd: msg.total_cost_usd, turns: msg.num_turns, ...run.model };
    const out = msg.structured_output as Partial<SecurityOutput> | undefined;
    if (typeof out?.summary !== "string" || !Array.isArray(out.findings)) {
      addItem(ticket.id, { kind: "error", text: "The security reviewer returned no findings list.", meta });
      return void setStatus(ticket.id, "security_failed");
    }
    const result = judgeSecurity(out as SecurityOutput, (f) => exists(ticket, f), previous(ticket.id, round));
    const blocking = result.findings.filter((f) => f.severity === "blocking");
    const trig = store.listItems(ticket.id).filter((i) => i.kind === "securitytrigger").at(-1)?.meta;
    const trigger: Trigger = { matches: Array.isArray(trig?.matches) ? (trig.matches as PatternMatch[]) : [], flag: String(trig?.flag ?? "") };
    addItem(ticket.id, { kind: "security", text: renderSecurity(result, trigger), meta: { ...meta, round: round + 1, findings: result.findings, previous: result.previous, blocking: blocking.length, trigger } });
    if (!blocking.length) return core.continueAfter("security", { ticket: store.getTicket(ticket.id)!, job, signal: run.signal });
    if (round >= s.maxRounds) return void setStatus(ticket.id, "security_failed");
    // Only the security count carries over (withCounters): checks and the general review, steps before it, start fresh after the fix.
    enqueue(ticket.id, securityFixPrompt(blocking), { resume: true, fix: true, label: `fix after security review ${round + 1}`, counters: core.withCounters(job, { round: round + 1 }) });
  }

  return {
    name: "security",
    statuses: {
      security_reviewing: status("Running", "Security review", "active", { step: "review", cancellable: true, afterRestart: "interrupted" }),
      security_failed: status("Needs you", "Security review failed", "danger", { step: "review", cancellable: true, resting: true, followUp: true, recorded: true }),
    },
    summary: (t) =>
      t.status === "security_reviewing" ? { phase: "Reviewing security" }
      : t.status === "security_failed" ? { line: "the security review found problems", action: "See what failed" }
      : undefined,
    phases: [{
      name: "security", order: 45, tools: SECURITY_TOOLS, model: { tier: "strong", effort: "high" }, modelFallback: "review",
      schema: SECURITY_SCHEMA, ownSession: true, running: "security_reviewing", failed: "security_failed", onSuccess: reviewed,
    }],
    afterBuild: start,
    artifacts: (t, items) => ({ "security.md": renderSecurityReviews(t, items) }),
  };
};

/** security.md: every security round, oldest first. */
export function renderSecurityReviews(t: Ticket, items: Item[]): string | null {
  const rounds = items.filter((i) => i.kind === "security");
  if (!rounds.length) return null;
  const out = [`# Security review: ${t.title}`, "", "| | |", "|---|---|", `| Ticket | \`${t.id}\` |`, `| Rounds | ${rounds.length} |`];
  for (const r of rounds) {
    const verdict = Number(r.meta.blocking) ? `${r.meta.blocking} blocking, sent back to the build` : "passed";
    out.push("", `## Round ${r.meta.round}: ${verdict}`, "", `${when(r.ts)} · ${r.meta.tier} (${r.meta.effort}), ${r.meta.model}`, "", r.text);
  }
  return out.join("\n") + "\n";
}
