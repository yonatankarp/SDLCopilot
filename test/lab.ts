import { EventEmitter } from "node:events";
import type { FeatureFactory } from "../src/core/feature.ts";
import { ticketModels } from "../src/core/models.ts";
import { createLab, type LabDeps, type QueryFn } from "../src/core/runner.ts";
import { openStore, type Item, type Phase, type Status, type Store, type Ticket } from "../src/core/store.ts";
import { artifacts } from "../src/features/artifacts/index.ts";
import { checks, type CheckSettings } from "../src/features/checks/index.ts";
import type { CheckResult, RunCheck } from "../src/features/checks/sandbox.ts";
import { debug } from "../src/features/debug/index.ts";
import { gates } from "../src/features/gates/index.ts";
import { tasks } from "../src/features/tasks/index.ts";
import { security as securityFeature, type SecuritySettings } from "../src/features/security/index.ts";
import { review, type ReviewSettings } from "../src/features/review/index.ts";
import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";

/** What the tests build a lab from: the features the server has, with fakes where they'd reach outside. */
export interface TestLab {
  store: Store;
  /** Overrides for the lab's deps, getters kept (a setting that changes while it runs). */
  over?: Partial<LabDeps>;
  events?: EventEmitter;
  query?: QueryFn;
  runCheck?: RunCheck;
  maxFixRounds?: number;
  /** The reviewer; none: a passing build is done (as without the feature). */
  review?: ReviewSettings;
  /** The security review; installed after review. */
  security?: SecuritySettings;
  /** Stands in for writing and committing the audit trail. */
  record?: (store: Store, ticketId: string, milestone: string) => void;
  /** Features after these (ship, debug, a test's own). */
  more?: FeatureFactory[];
  maxParallel?: number;
  maxBuildBudgetUsd?: number;
  maxTicketUsd?: number;
  /** Starts a lab ticket (gates: a split part when the ticket has no issue). */
  start?: (body: Record<string, unknown>) => Promise<Ticket>;
  /** The checks feature's agent sandbox. */
  agentSandbox?: { allowedDomains: string[]; env: NodeJS.ProcessEnv; home: string; checkHome?: string };
  mergeBase?: CheckSettings["mergeBase"];
}

const noQuery: QueryFn = () => (async function* () {})();

export function makeLab(t: TestLab) {
  const deps: LabDeps = {
    store: t.store,
    events: t.events ?? new EventEmitter(),
    query: t.query ?? noQuery,
    maxTurns: 5,
    maxBudgetUsd: 0.1,
    maxBuildBudgetUsd: t.maxBuildBudgetUsd,
    maxTicketUsd: t.maxTicketUsd,
    maxParallel: t.maxParallel,
    features: [
      gates({ start: t.start }),
      checks({ runCheck: t.runCheck ?? (async () => ({ exitCode: 0, output: "", timedOut: false, durationMs: 1 })), maxFixRounds: t.maxFixRounds ?? 3, lastRoundModel: "plan", agentSandbox: t.agentSandbox, mergeBase: t.mergeBase }),
      tasks(),
      ...(t.review ? [review(t.review)] : []),
      ...(t.security ? [securityFeature(t.security)] : []),
      artifacts({ record: t.record ?? (() => false) }),
      ...(t.more ?? []),
      debug(),
    ],
  };
  // Getters pass through as getters: a test changes a setting between runs.
  if (t.over) Object.defineProperties(deps, Object.getOwnPropertyDescriptors(t.over));
  const lab = createLab(deps);
  const g = lab.feature<{ reviewSpec: (id: string, approve: boolean, feedback: string) => boolean; reviewPlan: (id: string, approve: boolean, feedback: string, edited?: string) => boolean; reviewSplit: (id: string, split: boolean) => Promise<boolean> }>("gates")!;
  return Object.assign(lab, { reviewSpec: g.reviewSpec, reviewPlan: g.reviewPlan, reviewSplit: g.reviewSplit });
}

/** Every phase's default: spec, plan and review strong (opus), build balanced (sonnet). */
export const MODELS = ticketModels(undefined, makeLab({ store: openStore(":memory:"), review: { maxRounds: 1, diff: () => "" } }).core.models);

/** A ticket as the tests write it: the core's fields, plus the features' columns (checks', ship's). */
export type TestTicket = Ticket & { checkCommand?: string | null; baseBranch?: string | null; prUrl?: string | null };

export function createTicket(store: Store, { checkCommand = null, baseBranch = null, prUrl = null, statusSince: _, ...t }: Omit<TestTicket, "statusSince"> & { statusSince?: number }): void {
  store.createTicket(t);
  store.db.prepare("UPDATE tickets SET check_command = ?, base_branch = ?, pr_url = ? WHERE id = ?").run(checkCommand, baseBranch, prUrl, t.id);
}


// The fakes and setup the runner and feature tests share.

export const PASS: CheckResult = { exitCode: 0, output: "all green", timedOut: false, durationMs: 5 };

export const FAIL: CheckResult = { exitCode: 1, output: "1 test failed: add(2, 3) expected 5, got -1", timedOut: false, durationMs: 5 };

export function setup(
  script: (options: Options) => AsyncGenerator<SDKMessage>,
  phase: Phase = "build",
  {
    checkCommand = null as string | null, checks = [] as CheckResult[], runCheck = undefined as RunCheck | undefined, maxFixRounds = 3,
    review = undefined as ReviewSettings | undefined, security = undefined as SecuritySettings | undefined, worktree = "/tmp/wt-t-1",
    maxBuildBudgetUsd = undefined as number | undefined, maxTicketUsd = undefined as number | undefined, costUsd = 0,
    autoApprove = false, plannerAsks = false, start = undefined as TestLab["start"], more = [] as FeatureFactory[], mergeBase = undefined as TestLab["mergeBase"],
  } = {},
) {
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const calls: Options[] = [];
  const prompts: string[] = [];
  const query: QueryFn = ({ prompt, options }) => {
    calls.push(options);
    prompts.push(prompt);
    return script(options);
  };
  // Fake checks: answers from `checks` in order, the last one repeating.
  const checkCalls: { command: string; worktree: string }[] = [];
  const fakeCheck: RunCheck = async (command, worktree) => {
    checkCalls.push({ command, worktree });
    return checks[Math.min(checkCalls.length, checks.length) - 1] ?? PASS;
  };
  const recorded: string[] = [];
  const record = (_s: unknown, _id: string, milestone: string) => void recorded.push(milestone);
  const runner = makeLab({ store, events, query, runCheck: runCheck ?? fakeCheck, maxFixRounds, record, review, security, maxBuildBudgetUsd, maxTicketUsd, start, more, mergeBase });
  const ticket: TestTicket = { statusSince: 0,
    id: "t-1", repo: "/tmp/repo", baseBranch: "main", prUrl: null, title: "t", prompt: "p", models: MODELS, status: "queued", phase, branch: "agent/t-1",
    worktree, sessionId: null, checkCommand, costUsd, priorCostUsd: 0, createdAt: 0, autoApprove, plannerAsks,
  };
  createTicket(store, ticket);
  const deltas: unknown[] = [];
  events.on("delta", (d) => deltas.push(d));
  const statusIs = (s: Status) =>
    new Promise<void>((resolve) => events.on("ticket", (t: Ticket) => t.status === s && resolve()));
  const nextRequest = () => new Promise<Item>((resolve) => events.on("item", (i: Item) => i.kind === "request" && i.meta.state === "pending" && resolve(i)));
  return { store, events, runner, calls, prompts, checkCalls, recorded, deltas, statusIs, nextRequest };
}

export const msg = (m: unknown) => m as SDKMessage;

export const result = (cost: number) => msg({ type: "result", subtype: "success", result: "All done", total_cost_usd: cost, num_turns: 2, session_id: "s-1" });

export const PLAN = "## Goal\nFix add.";

export const planResult = (checkCommand: string, tasks: unknown[] = [], blocker = "", plan = PLAN) =>
  msg({ type: "result", subtype: "success", result: "{json}", structured_output: { plan, checkCommand, blocker, tasks }, total_cost_usd: 0.01, num_turns: 2, session_id: "s-1" });

export const SPEC = "## Problem\nadd() is wrong.\n\n## Acceptance criteria\nAC1: add(2, 3) is 5.";

export const specResult = (spec: string, split?: unknown) =>
  msg({ type: "result", subtype: "success", result: "{json}", structured_output: { spec, ...(split !== undefined && { split }) }, total_cost_usd: 0.01, num_turns: 2, session_id: "s-1" });

/** A spec that proposes splitting the ticket in three, keeping the second part. */
export const SPLIT = {
  reason: "Three deliverables that merge on their own.",
  keep: 1,
  parts: [
    { title: "Bot --avoid-endings flag", body: "The flag.\n\nAC1: the bot avoids endings." },
    { title: "Narration tool", body: "The tool.\n\nAC1: it narrates." },
    { title: "Store packing", body: "Packing.\n\nAC1: it packs." },
  ],
};

/** The plan check's verdict: AC1 covered (passed) or not. */
export const planCheck = (covered: boolean, problems: string[] = []) =>
  msg({ type: "result", subtype: "success", result: "", structured_output: { summary: "Checked.", criteria: [{ id: "AC1", covered, how: covered ? "step 1, test add" : "no test" }], problems }, total_cost_usd: 0.02, num_turns: 2, session_id: "s-check" });

export const isSecurity = (o: Options) => Boolean((o.outputFormat as any)?.schema?.properties?.findings?.items?.properties?.exploit);

export const isReview = (o: Options) => Boolean((o.outputFormat as any)?.schema?.properties?.findings) && !isSecurity(o);

export const verdict = (findings: unknown[], cost = 0.03) =>
  msg({ type: "result", subtype: "success", result: "", structured_output: { summary: "Checked against the plan.", findings }, total_cost_usd: cost, num_turns: 3, session_id: "s-review" });

export const BLOCKING = { severity: "blocking", file: "math.js", title: "Negatives not handled", detail: "AC2 says add(-1, 1) is 0." };

export const SUGGESTION = { severity: "suggestion", file: "math.js", title: "Name the constant", detail: "Optional." };

export const secVerdict = (findings: unknown[], followUps: unknown[] = [], cost = 0.04) =>
  msg({ type: "result", subtype: "success", result: "", structured_output: { summary: "Read the change for exploits.", findings, followUps }, total_cost_usd: cost, num_turns: 3, session_id: "s-sec" });

export const SEC_BLOCKING = { severity: "blocking", file: "math.js", line: 3, title: "Shell injection", exploit: "a branch name with ; runs a command", fix: "use execFile" };

export const verdictFlag = (findings: unknown[], relevant: boolean, reason: string) =>
  msg({ type: "result", subtype: "success", result: "", structured_output: { summary: "Checked against the plan.", findings, security: { relevant, reason } }, total_cost_usd: 0.03, num_turns: 3, session_id: "s-review" });

/** An env's PATH whatever its case: on Windows process.env's entries spell it Path. */
export const envPath = (env: object): string | undefined => Object.entries(env).find(([k]) => k.toUpperCase() === "PATH")?.[1];
