import { execFileSync } from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { FeatureFactory } from "../src/core/feature.ts";
import { ticketModels, type PhaseModels } from "../src/core/models.ts";
import { createLab, type LabDeps } from "../src/core/runner.ts";
import type { Agent } from "../src/core/agent.ts";
import { claude, type QueryFn } from "../src/agents/claude/index.ts";
import { openStore, type Item, type Phase, type Status, type Store, type Ticket } from "../src/core/store.ts";
import { createWorktree } from "../src/core/worktree.ts";
import { artifacts } from "../src/features/artifacts/index.ts";
import { artifactDir, recordArtifacts } from "../src/features/artifacts/artifacts.ts";
import { checks, type CheckSettings } from "../src/features/checks/index.ts";
import type { RunCheck } from "../src/features/checks/sandbox.ts";
import type { CheckResult } from "../src/core/sandbox.ts";
import { debug } from "../src/features/debug/index.ts";
import { gates } from "../src/features/gates/index.ts";
import { tasks } from "../src/features/tasks/index.ts";
import { testsFirst } from "../src/features/testsfirst/index.ts";
import { security as securityFeature, type SecuritySettings } from "../src/features/security/index.ts";
import { review, type ReviewSettings } from "../src/features/review/index.ts";
import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";

/** What the tests build a lab from: the features the server has, with fakes where they'd reach outside. */
export interface TestLab {
  store: Store;
  /** Overrides for the lab's deps, getters kept (a setting that changes while it runs). */
  over?: Partial<LabDeps>;
  events?: EventEmitter;
  /** A fake of Claude's SDK, behind the lab's own adapter. */
  query?: QueryFn;
  /** Another agent in Claude's place. */
  agent?: Agent;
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
  /** Gates: brings a ticket's branch up to date with its base after a wait. */
  updateBranch?: (t: Ticket) => Promise<string>;
  mergeBase?: CheckSettings["mergeBase"];
  /** Installs the tests-first feature (off by default, so a test not about it keeps its flow). It runs the checks' runner. */
  testsFirst?: boolean;
}

const noQuery: QueryFn = () => (async function* () {})();

export function makeLab(t: TestLab) {
  const runCheck: RunCheck = t.runCheck ?? (async () => ({ exitCode: 0, output: "", timedOut: false, durationMs: 1 }));
  const deps: LabDeps = {
    store: t.store,
    events: t.events ?? new EventEmitter(),
    agent: t.agent ?? claude(t.query ?? noQuery),
    maxTurns: 5,
    maxBudgetUsd: 0.1,
    maxBuildBudgetUsd: t.maxBuildBudgetUsd,
    maxTicketUsd: t.maxTicketUsd,
    maxParallel: t.maxParallel,
    features: [
      gates({ start: t.start, updateBranch: t.updateBranch }),
      checks({ runCheck, maxFixRounds: t.maxFixRounds ?? 3, lastRoundModel: "plan", agentSandbox: t.agentSandbox, mergeBase: t.mergeBase }),
      ...(t.testsFirst ? [testsFirst({ runCheck })] : []),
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
  const g = lab.feature("gates")!;
  return Object.assign(lab, { reviewSpec: g.reviewSpec, reviewPlan: g.reviewPlan, reviewSplit: g.reviewSplit });
}

/** Every phase's default: spec, plan and review strong (opus), build balanced (sonnet). */
export const MODELS = ticketModels(undefined, makeLab({ store: openStore(":memory:"), review: { maxRounds: 1, diff: () => "" } }).core.models);

/** A ticket as the tests write it: the core's fields, plus the features' columns (checks', ship's). */
export type TestTicket = Ticket & { checkCommand?: string | null; baseBranch?: string | null; prUrl?: string | null };

/** A queued build ticket t-1 in /tmp/repo, with what a test sets on top. */
export const testTicket = (over: Partial<TestTicket> = {}): TestTicket => ({
  statusSince: 0, id: "t-1", repo: "/tmp/repo", baseBranch: "main", prUrl: null, title: "t", prompt: "p", models: MODELS, status: "queued", phase: "build",
  branch: "agent/t-1", worktree: "/tmp/wt-t-1", sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0, ...over,
});

/** Saves testTicket(over): fields a test leaves out get its defaults. */
export function createTicket(store: Store, over: Partial<TestTicket> = {}): void {
  const { checkCommand = null, baseBranch = null, prUrl = null, statusSince: _, ...t } = testTicket(over);
  store.createTicket(t);
  store.db.prepare("UPDATE tickets SET check_command = ?, base_branch = ?, pr_url = ? WHERE id = ?").run(checkCommand, baseBranch, prUrl, t.id);
}

/** A git repo with one commit holding math.js and .gitignore (a worktree for the tests that run git in it). */
export function committedRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-checks-"));
  const git = (...a: string[]) => execFileSync("git", a, { cwd: dir, stdio: "ignore" });
  git("init", "-q");
  fs.writeFileSync(path.join(dir, "math.js"), "export const add = (a, b) => a - b;\n");
  fs.writeFileSync(path.join(dir, ".gitignore"), "node_modules/\n");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init");
  return dir;
}

/** Calls the POST route of a ticket whose path ends in `path` ("checks/retry", "tests/build-anyway"). */
export const postRoute = (runner: ReturnType<typeof setup>["runner"], path: string, id = "t-1") => {
  const route = runner.routes().find((r) => new RegExp(r.path).test(`/api/tickets/${id}/${path}`))!;
  return route.handle({ params: [id] } as never);
};

/** An empty git repo, with origin set to `origin` when given. */
export function gitRepo(origin: string | null = null): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-repo-"));
  execFileSync("git", ["init", "-q"], { cwd: dir });
  if (origin) execFileSync("git", ["config", "remote.origin.url", origin], { cwd: dir });
  return dir;
}

/** A GitHub issue as the GraphQL backlog query returns it: labelled "agent: ready", by a member. */
export const issueNode = (n: number, o: Record<string, unknown> = {}) => ({
  number: n, title: `Issue ${n}`, body: `Body ${n}`, createdAt: `2026-01-${String(n).padStart(2, "0")}T00:00:00Z`, updatedAt: "2026-01-30T00:00:00Z",
  author: { login: "ana" }, authorAssociation: "MEMBER", labels: { nodes: [{ name: "agent: ready" }] }, blockedBy: { nodes: [] }, ...o,
});

const gitIn = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

/** A repo with one commit, a done ticket's worktree on it, and the audit trail recorder the server uses. */
export function artifactsFixture() {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-art-")));
  const repo = path.join(root, "repo");
  fs.mkdirSync(repo);
  gitIn(repo, "init", "-q", "-b", "main");
  fs.writeFileSync(path.join(repo, "math.js"), "export const add = (a, b) => a - b;\n");
  gitIn(repo, "add", "-A");
  gitIn(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qm", "init");
  const { branch, worktree } = createWorktree(repo, path.join(root, "wts"), "t-mxir07j1-650a", "Fix add");
  const store = openStore(":memory:");
  const ticket = testTicket({
    id: "t-mxir07j1-650a", repo, title: "Fix add", prompt: "add() is wrong.\nFix it, keep it small.", status: "done",
    branch, worktree, sessionId: "s", checkCommand: "node --test", createdAt: Date.UTC(2026, 11, 11, 9, 30),
  });
  createTicket(store, ticket);
  // Every feature's files of the trail, as the server records them.
  const sections = makeLab({ store, review: { maxRounds: 1, diff: () => "" } }).core.sections();
  const record = (id: string, milestone: string) => recordArtifacts(store, id, milestone, sections);
  let n = 0;
  const add = (kind: Item["kind"], text: string, meta: Record<string, unknown>) =>
    store.saveItem({ id: `i${++n}`, ticketId: ticket.id, kind, text, meta, ts: ticket.createdAt + n * 1000 });
  return { root, repo, worktree, store, ticket, add, record, dir: path.join(worktree, artifactDir(ticket)) };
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
    autoApprove = false, plannerAsks = false, models = MODELS as PhaseModels, start = undefined as TestLab["start"], more = [] as FeatureFactory[], mergeBase = undefined as TestLab["mergeBase"],
    testsFirst = false, agentSandbox = undefined as TestLab["agentSandbox"],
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
  const runner = makeLab({ store, events, query, runCheck: runCheck ?? fakeCheck, maxFixRounds, record, review, security, maxBuildBudgetUsd, maxTicketUsd, start, more, mergeBase, testsFirst, agentSandbox });
  createTicket(store, { phase, worktree, checkCommand, costUsd, autoApprove, plannerAsks, models });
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
    { title: "Store packing", body: "Packing.\n\nAC1: it packs.", needsKept: true },
  ],
};

/** The plan check's verdict: AC1 covered (passed) or not. */
export const planCheck = (covered: boolean, problems: string[] = []) =>
  msg({ type: "result", subtype: "success", result: "", structured_output: { summary: "Checked.", criteria: [{ id: "AC1", covered, how: covered ? "step 1, test add" : "no test" }], problems }, total_cost_usd: 0.02, num_turns: 2, session_id: "s-check" });

/** The test step's answer: the tests it wrote. Its own session id, so a send-back or a retry resumes it. */
export const testsResult = (written: unknown[], cost = 0.01) =>
  msg({ type: "result", subtype: "success", result: "{json}", structured_output: { written }, total_cost_usd: cost, num_turns: 2, session_id: "s-t" });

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

/** p, or a failure after ms: a wait for an event that never comes fails the test instead of hanging the run. */
export function within<T>(p: Promise<T>, what: string, ms = 10_000): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`no ${what} within ${ms} ms`)), ms); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

/** Polls until check() is truthy, failing after ms: for a state no event announces (a file, a row, a page). */
export async function until<T>(check: () => T | Promise<T>, what: string, ms = 10_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await check();
    if (v) return v;
    if (Date.now() > end) throw new Error(`no ${what} within ${ms} ms`);
    await new Promise((r) => setTimeout(r, 10));
  }
}
