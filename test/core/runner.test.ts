import { test } from "node:test";
import assert from "node:assert/strict";
import { openStore, type Ticket } from "../../src/core/store.ts";
import { status } from "../../src/core/statuses.ts";
import { createTicket, envPath, until, FAIL, makeLab, MODELS, setup, msg, result, SPEC, specResult } from "../lab.ts";
import { agentEnv } from "../../src/agents/claude/index.ts";
import { leftForYou } from "../../src/core/runner.ts";
import { ticketModels } from "../../src/core/models.ts";
import type { FeatureFactory } from "../../src/core/feature.ts";

const TOOLS_SEEN = ["Read", "Glob", "Grep", "Edit", "Write", "Bash"];
test("Bash waits for approval, then the run completes and is stored", async () => {
  let bashDecision: unknown;
  const { store, runner, calls, deltas, statusIs, nextRequest } = setup(async function* (options) {
    yield msg({ type: "system", subtype: "init", session_id: "s-1" });
    yield msg({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: "Hel" } }, session_id: "s-1" });
    yield msg({ type: "assistant", message: { content: [{ type: "text", text: "Hello" }, { type: "tool_use", name: "Bash", input: { command: "ls" } }] }, session_id: "s-1" });
    bashDecision = await options.canUseTool!("Bash", { command: "ls" }, { signal: options.abortController!.signal } as any);
    yield result(0.02);
  });

  const done = statusIs("done");
  const needs = statusIs("needs_input");
  const request = nextRequest();
  runner.enqueue("t-1", "p");
  await new Promise((r) => setImmediate(r)); // the session hooks are awaited (they may run git) before the SDK is called

  // Safety settings reach the SDK.
  assert.deepEqual(calls[0].settingSources, []);
  assert.deepEqual(calls[0].settings, { attribution: { commit: "", pr: "" } }, "no attribution in commits or PRs");
  assert.equal(calls[0].permissionMode, "default");
  assert.deepEqual(calls[0].tools, TOOLS_SEEN, "the build's own tools: never the SDK default of every tool (WebFetch, WebSearch)");
  assert.equal(calls[0].allowedTools, undefined, "nothing may skip canUseTool");
  assert.equal(calls[0].strictMcpConfig, true, "no MCP servers from the account or settings");
  assert.deepEqual(calls[0].mcpServers, {});
  assert.equal(calls[0].env?.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS, "1", "no background tasks: the session ends with the turn");

  const req = await request;
  await needs;
  assert.equal(req.text, "Bash: ls");
  assert.ok(runner.answer(req.id, { allow: true }));
  await done;

  assert.deepEqual(bashDecision, { behavior: "allow" });
  const t = store.getTicket("t-1")!;
  assert.equal(t.sessionId, "s-1");
  assert.equal(t.costUsd, 0.02);
  const kinds = store.listItems("t-1").map((i) => i.kind);
  assert.deepEqual(kinds, ["run", "assistant", "tool", "request", "result"]);
  assert.equal(store.listItems("t-1")[3].meta.state, "approved");
  assert.equal(deltas.length, 1, "deltas are emitted but not stored");
});

test("the run moves on at its result, without waiting for an agent that never exits, and closes it", async () => {
  let closed = false;
  const { runner, statusIs } = setup(async function* () {
    try {
      yield result(0.01);
      await new Promise(() => {}); // a command it left running keeps the CLI alive
    } finally {
      closed = true;
    }
  });
  const done = statusIs("done");
  runner.enqueue("t-1", "p");
  await done;
  assert.ok(closed, "the query is closed");
});

test("AskUserQuestion answers are keyed by the question text", async () => {
  let decision: any;
  const input = { questions: [{ question: "Which DB?", header: "DB", options: [{ label: "SQLite" }, { label: "Postgres" }] }] };
  const { runner, statusIs, nextRequest } = setup(async function* (options) {
    decision = await options.canUseTool!("AskUserQuestion", input, { signal: options.abortController!.signal } as any);
    yield result(0.01);
  });
  const done = statusIs("done");
  const request = nextRequest();
  runner.enqueue("t-1", "p");
  runner.answer((await request).id, { allow: true, answers: { "Which DB?": "SQLite", "Injected?": "x" } });
  await done;
  assert.equal(decision.behavior, "allow");
  assert.deepEqual(decision.updatedInput.answers, { "Which DB?": "SQLite" });
});

test("cancel settles a pending request and marks the ticket cancelled", async () => {
  let decision: any;
  const { store, runner, statusIs, nextRequest } = setup(async function* (options) {
    decision = await options.canUseTool!("Bash", { command: "rm -rf /" }, { signal: options.abortController!.signal } as any);
    if (options.abortController!.signal.aborted) throw new Error("aborted");
    yield result(0);
  });
  const cancelled = statusIs("cancelled");
  const request = nextRequest();
  runner.enqueue("t-1", "p");
  await request;
  runner.cancel("t-1");
  await cancelled;
  assert.equal(decision.behavior, "deny");
  assert.equal(store.listItems("t-1")[0].meta.state, "expired");
});

test("mark done closes a ticket waiting for your decision as done; a running ticket can't be marked done", async () => {
  let release!: () => void;
  const { store, runner } = setup(async function* () {
    await new Promise<void>((r) => (release = r));
    yield result(0);
  });
  runner.enqueue("t-1", "p");
  await until(() => store.getTicket("t-1")!.status === "running", "running");
  assert.equal(runner.markDone("t-1"), false);
  assert.equal(store.getTicket("t-1")!.status, "running");
  release();
  await until(() => store.getTicket("t-1")!.status === "done", "done");
  store.updateTicket("t-1", { status: "needs_decision" });
  assert.equal(runner.markDone("t-1"), true);
  assert.equal(store.getTicket("t-1")!.status, "no_change"); // not "done": with the ship feature that is "Ready to merge"
});

test("a run that throws is marked failed with the error", async () => {
  const { store, runner, statusIs } = setup(async function* () {
    throw new Error("auth failed");
  });
  const failed = statusIs("failed");
  runner.enqueue("t-1", "p");
  await failed;
  assert.equal(store.listItems("t-1").at(-1)!.text, "auth failed");
});

test("an error result followed by the SDK's throw shows one error, not two", async () => {
  const { store, runner, events } = setup(async function* () {
    yield msg({ type: "result", subtype: "error_max_budget_usd", errors: ["Reached maximum budget"], total_cost_usd: 0.2, num_turns: 2, session_id: "s-1" });
    throw new Error("Claude Code returned an error result: Reached maximum budget");
  });
  const settled = new Promise<void>((r) => events.on("ticket", (t: Ticket) => t.status === "failed" && setImmediate(r)));
  runner.enqueue("t-1", "p");
  await settled;
  assert.equal(store.listItems("t-1").filter((i) => i.kind === "error").length, 1);
});

test("resume passes the stored session id", async () => {
  const { store, runner, calls, statusIs } = setup(async function* () {
    yield result(0.05);
  });
  store.updateTicket("t-1", { sessionId: "s-old" });
  const done = statusIs("done");
  runner.enqueue("t-1", "again", { resume: true });
  await done;
  assert.equal(calls[0].resume, "s-old");
});

test("restart marks unfinished tickets and open requests as interrupted", () => {
  const store = openStore(":memory:");
  const base = { repo: "/tmp/repo", baseBranch: "main", prUrl: null, title: "t", prompt: "p", models: MODELS, phase: "build" as const, branch: "b", worktree: "w", sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 };
  createTicket(store, { ...base, id: "a", status: "needs_input" });
  createTicket(store, { ...base, id: "b", status: "done" });
  createTicket(store, { ...base, id: "c", status: "plan_review", phase: "plan" });
  createTicket(store, { ...base, id: "d", status: "checking" });
  createTicket(store, { ...base, id: "e", status: "checks_failed" });
  store.saveItem({ id: "r", ticketId: "a", kind: "request", text: "Bash: ls", meta: { state: "pending" }, ts: 0 });
  assert.deepEqual(store.markInterrupted(makeLab({ store }).statuses).sort(), ["a", "d"]);
  assert.equal(store.getTicket("a")!.status, "interrupted");
  assert.equal(store.getTicket("b")!.status, "done");
  assert.equal(store.getTicket("c")!.status, "plan_review", "a plan waiting for review survives a restart");
  assert.equal(store.getTicket("d")!.status, "interrupted", "a check that was running is gone");
  assert.equal(store.getTicket("e")!.status, "checks_failed", "failed checks waiting for you survive");
  assert.equal(store.listItems("a")[0].meta.state, "expired");
});

test("a resumed session's run cost is its own, not the session's running total", async () => {
  let n = 0;
  const { store, runner, statusIs } = setup(async function* () {
    n++;
    yield msg({ type: "system", subtype: "init", session_id: "s-1" });
    yield msg({ type: "result", subtype: "success", result: "ok", total_cost_usd: n === 1 ? 0.05 : 0.08, num_turns: 1, session_id: "s-1" });
  });
  let done = statusIs("done");
  runner.enqueue("t-1", "p");
  await done;
  done = statusIs("done");
  runner.enqueue("t-1", "more", { resume: true });
  await done;
  const costs = store.listItems("t-1").filter((i) => i.kind === "run").map((r) => Number((r.meta.costUsd as number).toFixed(6)));
  assert.deepEqual(costs, [0.05, 0.03]);
});

test("view adds the owning feature's summary", () => {
  const store = openStore(":memory:");
  const lab = makeLab({
    store,
    more: [() => ({ name: "x", statuses: { x_wait: status("Needs you", "X", "attention") }, summary: (t) => ({ line: `for ${t.id}`, action: "Go" }) })],
  });
  createTicket(store, { id: "a", repo: "/r", status: "x_wait", branch: "b", worktree: "w" });
  assert.deepEqual(lab.view(store.getTicket("a")!).summary, { line: "for a", action: "Go" });
});

test("view uses coreSummary for core statuses", () => {
  const store = openStore(":memory:");
  const lab = makeLab({ store });
  createTicket(store, { id: "a", repo: "/r", status: "needs_input", branch: "b", worktree: "w" });
  assert.equal((lab.view(store.getTicket("a")!).summary as { action: string }).action, "Answer");
  store.updateTicket("a", { status: "running" });
  assert.deepEqual(lab.view(store.getTicket("a")!).summary, { phase: "Building" });
});

test("summary is null when the owner has none or it throws", () => {
  const store = openStore(":memory:");
  const lab = makeLab({
    store,
    more: [() => ({
      name: "x",
      statuses: { x_none: status("Needs you", "N", "attention"), x_boom: status("Needs you", "B", "attention") },
      summary: (t) => { if (t.status === "x_boom") throw new Error("boom"); return undefined; },
    })],
  });
  const base = { repo: "/r", title: "t", prompt: "p", models: MODELS, phase: "build", branch: "b", worktree: "w", sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 };
  createTicket(store, { ...base, id: "a", status: "x_none" });
  createTicket(store, { ...base, id: "b", status: "x_boom" });
  const quiet = console.error;
  console.error = () => {};
  try {
    assert.equal(lab.view(store.getTicket("a")!).summary, null);
    assert.equal(lab.view(store.getTicket("b")!).summary, null);
  } finally {
    console.error = quiet;
  }
});

test("leftForYou: a fix run's \"Needs you\" section with something in it", () => {
  assert.equal(leftForYou("Fixed 1.\n\n## Needs you\n\n- AC7 asks for CI state that ship doesn't poll: build it?"), true);
  assert.equal(leftForYou("Fixed all.\n\n## Needs you\n\n- AC7?\n\n## Decided without you\n- x"), true, "a section after it");
  assert.equal(leftForYou("Fixed all.\n\n## Needs you\n\nNone."), false);
  assert.equal(leftForYou("Fixed all.\n\n## Needs you\n\n## Decided without you\n- x"), false, "empty");
  assert.equal(leftForYou("I fixed finding 1 and left 2 to 7: they need you."), false, "prose isn't the section: the prompt asks for it");
});

test("function schema resolved per run", async () => {
  let n = 0;
  const { runner, calls, store, events } = setup(async function* () { yield result(0.01); }, "xp" as never, {
    more: [() => ({ name: "x", phases: [{ name: "xp", order: 5, abilities: [], model: { tier: "fast", effort: "low" }, schema: () => ({ type: "object", n: ++n }) }] })],
  });
  const settled = () => new Promise<void>((resolve) => events.on("ticket", (t: Ticket) => t.id === "t-1" && t.status !== "running" && t.status !== "queued" && resolve()));
  for (const run of [1, 2]) {
    const s = settled();
    runner.enqueue("t-1", "p");
    await s;
    assert.equal(calls.length, run, store.getTicket("t-1")!.status);
  }
  assert.deepEqual(calls.map((c) => (c.outputFormat as any).schema.n), [1, 2], "each run asks for the schema again (live settings)");
});

test("a job's own model wins over the phase's: it runs on it and its result says so", async () => {
  const { runner, calls, store, events } = setup(async function* () { yield result(0.01); });
  const settled = new Promise<void>((resolve) => events.on("ticket", (t: Ticket) => t.id === "t-1" && t.status !== "running" && t.status !== "queued" && resolve()));
  runner.enqueue("t-1", "p", { model: { tier: "strong", effort: "low", model: "opus-x" } });
  await settled;
  assert.equal(calls[0].model, "opus-x");
  assert.equal(calls[0].effort, "low");
  const item = store.listItems("t-1").find((i) => i.kind === "result")!;
  assert.equal(item.meta.tier, "strong");
  assert.equal(item.meta.model, "opus-x");
});

// The cost cap and the build budget.
const statusOf = (s: { store: ReturnType<typeof openStore> }, status: string, id = "t-1") => until(() => s.store.getTicket(id)!.status === status, `${id} ${status}`);
const overBudget = () =>
  msg({ type: "result", subtype: "error_max_budget_usd", errors: ["Reached maximum budget"], total_cost_usd: 1.5, num_turns: 2, session_id: "s-1" });

test("build runs use the build budget, other phases the run budget", async () => {
  const build = setup(async function* () { yield result(0.01); }, "build", { maxBuildBudgetUsd: 3 });
  build.runner.enqueue("t-1", "p");
  await until(() => build.calls.length, "the build run");
  assert.equal(build.calls[0].maxBudgetUsd, 3);
  const spec = setup(async function* () { yield result(0.01); }, "spec", { maxBuildBudgetUsd: 3 });
  spec.runner.enqueue("t-1", "p", { phase: "spec" });
  await until(() => spec.calls.length, "the spec run");
  assert.equal(spec.calls[0].maxBudgetUsd, 0.1);
});

test("no cap: the full budget and no cost_cap", async () => {
  const s = setup(async function* () { yield result(0.01); }, "build", { costUsd: 50, maxBuildBudgetUsd: 3 });
  s.runner.enqueue("t-1", "p");
  await statusOf(s, "done");
  assert.equal(s.calls[0].maxBudgetUsd, 3);
  assert.equal(s.store.getTicket("t-1")!.status, "done");
  assert.equal(s.runner.view(s.store.getTicket("t-1")!).capUsd, null);
});

test("a run under the cap gets what's left", async () => {
  const s = setup(async function* () { yield result(0.01); }, "build", { costUsd: 8.5, maxBuildBudgetUsd: 3, maxTicketUsd: 10 });
  s.runner.enqueue("t-1", "p");
  await statusOf(s, "done");
  assert.equal(s.calls[0].maxBudgetUsd, 1.5);
  assert.equal(s.runner.view(s.store.getTicket("t-1")!).capUsd, 10);
});

test("hitting the cut-down budget stops at the cap, not failed", async () => {
  const s = setup(async function* () { yield overBudget(); throw new Error("Reached maximum budget"); }, "build", { maxBuildBudgetUsd: 3, maxTicketUsd: 1, costUsd: 0 });
  s.runner.enqueue("t-1", "p");
  await statusOf(s, "cost_cap");
  const t = s.store.getTicket("t-1")!;
  assert.equal(t.status, "cost_cap");
  const items = s.store.listItems("t-1");
  assert.ok(items.some((i) => i.kind === "cap"));
  assert.ok(!items.some((i) => i.kind === "error" && i.meta.state === undefined && /Agent stopped/.test(i.text)));
  assert.equal(s.runner.view(t).held, null);
});

test("the full budget running out still fails", async () => {
  const s = setup(async function* () { yield overBudget(); throw new Error("Reached maximum budget"); });
  s.runner.enqueue("t-1", "p");
  await statusOf(s, "failed");
  assert.equal(s.store.getTicket("t-1")!.status, "failed");
});

test("a lab-started run over the cap is held", async () => {
  const s = setup(async function* () { yield result(0.01); }, "build", { costUsd: 10.2, maxTicketUsd: 10 });
  s.runner.enqueue("t-1", "p", { label: "review, round 1" });
  await statusOf(s, "cost_cap");
  await until(() => s.recorded.includes("cost cap"), "the cost cap recorded");
  assert.equal(s.calls.length, 0);
  const t = s.store.getTicket("t-1")!;
  assert.equal(t.status, "cost_cap");
  assert.equal(s.runner.view(t).held, "review, round 1");
  const cap = s.store.listItems("t-1").find((i) => i.kind === "cap")!;
  for (const x of ["review, round 1", "$10.20", "$10.00"]) assert.ok(cap.text.includes(x), x);
  assert.ok(s.recorded.includes("cost cap"));
});

test("continueHeld runs it once with the full budget", async () => {
  const s = setup(async function* () { yield result(0.01); }, "build", { costUsd: 10.2, maxTicketUsd: 10, maxBuildBudgetUsd: 3 });
  s.runner.enqueue("t-1", "p", { label: "build" });
  await statusOf(s, "cost_cap");
  assert.equal(s.runner.continueHeld("t-1"), true);
  await statusOf(s, "done");
  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0].maxBudgetUsd, 3);
  assert.equal(s.runner.continueHeld("t-1"), false, "once");
});

test("after a restart, Continue runs the held run the cap card saved", async () => {
  const s = setup(async function* () { yield result(0.01); }, "build", { costUsd: 10.2, maxTicketUsd: 10 });
  s.runner.enqueue("t-1", "the held prompt", { label: "review, round 1" });
  await statusOf(s, "cost_cap");
  const prompts: string[] = [];
  const restarted = makeLab({ store: s.store, maxTicketUsd: 10, query: ({ prompt }) => (prompts.push(prompt), (async function* () { yield result(0.01); })()) });
  assert.equal(restarted.view(s.store.getTicket("t-1")!).held, "review, round 1", "the Continue button is back");
  assert.equal(restarted.continueHeld("t-1"), true);
  await until(() => prompts.length, "the held run");
  assert.deepEqual(prompts, ["the held prompt"]);
});

test("a reply drops the held run", async () => {
  const s = setup(async function* () { yield result(0.01); }, "build", { costUsd: 10.2, maxTicketUsd: 10, maxBuildBudgetUsd: 3 });
  s.runner.enqueue("t-1", "p", { label: "review, round 1" });
  await statusOf(s, "cost_cap");
  s.runner.enqueue("t-1", "skip the review", { resume: true, byYou: true });
  await statusOf(s, "done");
  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0].maxBudgetUsd, 3);
  assert.equal(s.runner.view(s.store.getTicket("t-1")!).held, null);
});

test("cancel at the cap", async () => {
  const s = setup(async function* () { yield result(0.01); }, "build", { costUsd: 10.2, maxTicketUsd: 10 });
  s.runner.enqueue("t-1", "p");
  await statusOf(s, "cost_cap");
  assert.ok(s.runner.cancel("t-1"));
  const t = s.store.getTicket("t-1")!;
  assert.equal(t.status, "cancelled");
  assert.equal(s.runner.view(t).held, null);
});

test("a ticket at the cap doesn't hold a slot", async () => {
  const store = openStore(":memory:");
  const calls: string[] = [];
  const lab = makeLab({
    store, maxParallel: 1, maxTicketUsd: 10,
    query: ({ prompt }) => { calls.push(prompt); return (async function* () { yield result(0.01); })(); },
  });
  const base = { statusSince: 0, repo: "/tmp/repo", baseBranch: "main", prUrl: null, title: "t", prompt: "p", models: MODELS, status: "queued", phase: "build", worktree: "/tmp/wt", sessionId: null, checkCommand: null, priorCostUsd: 0, createdAt: 0 } as const;
  createTicket(store, { ...base, id: "a", branch: "a", costUsd: 11 } as Ticket);
  createTicket(store, { ...base, id: "b", branch: "b", costUsd: 0 } as Ticket);
  lab.enqueue("a", "A");
  lab.enqueue("b", "B");
  await until(() => store.getTicket("b")!.status === "done" && store.getTicket("a")!.status === "cost_cap", "b done while a is held");
  assert.deepEqual(calls, ["B"]);
  assert.equal(store.getTicket("a")!.status, "cost_cap");
});

test("after a byYou run, a lab follow-up is held again", async () => {
  const s = setup(async function* () { yield result(0.01); }, "build", { costUsd: 10.2, maxTicketUsd: 10, checkCommand: "npm test", checks: [FAIL] });
  s.runner.enqueue("t-1", "p", { byYou: true });
  await statusOf(s, "cost_cap");
  assert.equal(s.calls.length, 1, "the fix run is held");
  assert.equal(s.store.getTicket("t-1")!.status, "cost_cap");
  assert.ok(s.runner.view(s.store.getTicket("t-1")!).held);
});

test("checks still run while the review is held", async () => {
  const s = setup(async function* () { yield result(0.01); }, "build", { costUsd: 10.2, maxTicketUsd: 10, checkCommand: "npm test", review: { maxRounds: 1, diff: () => "diff --git a b" } });
  s.runner.enqueue("t-1", "p", { byYou: true });
  await statusOf(s, "cost_cap");
  assert.equal(s.checkCalls.length, 1);
  assert.equal(s.calls.length, 1, "no review query");
  assert.equal(s.store.getTicket("t-1")!.status, "cost_cap");
  assert.match(s.runner.view(s.store.getTicket("t-1")!).held as string, /review/);
});

test("the plan's weekly window: the last run's 7-day rate_limit_event; other windows leave it", async () => {
  const { runner, statusIs } = setup(async function* () {
    yield msg({ type: "rate_limit_event", rate_limit_info: { status: "allowed", rateLimitType: "seven_day", unifiedWindows: { seven_day: { utilization: 0.19, resetsAt: 1798131600 } } }, session_id: "s-1" });
    yield msg({ type: "rate_limit_event", rate_limit_info: { status: "allowed", rateLimitType: "five_hour", unifiedWindows: { five_hour: { utilization: 0.5 } } }, session_id: "s-1" });
    yield result(0.01);
  });
  assert.equal(runner.weekly(), null, "unknown before any run");
  const done = statusIs("done");
  runner.enqueue("t-1", "p");
  await done;
  const w = runner.weekly()!;
  assert.deepEqual({ used: w.used, resetsAt: w.resetsAt }, { used: 0.19, resetsAt: 1798131600_000 });
});

// Settings read while the lab runs (the Settings screen changes them).
const mk = (store: ReturnType<typeof openStore>, id: string, models = MODELS) =>
  createTicket(store, { id, repo: "/r", models, branch: id, worktree: `/tmp/wt-${id}` });

test("maxTurns and budgets are read per run", async () => {
  const store = openStore(":memory:");
  const turns: unknown[] = [];
  let n = 5;
  const lab = makeLab({ store, over: { get maxTurns() { return n; } }, query: ({ options }) => { turns.push(options.maxTurns); return (async function* () { yield result(0.01); })(); } });
  mk(store, "t-1");
  lab.enqueue("t-1", "p");
  await until(() => turns.length === 1 && store.getTicket("t-1")!.status === "done", "run 1");
  n = 9;
  lab.enqueue("t-1", "p");
  await until(() => turns.length === 2, "run 2");
  assert.deepEqual(turns, [5, 9]);
});

test("a phase's own turn limit caps MAX_TURNS, never raises it; each run gets another tier's model as its fallback", async () => {
  const store = openStore(":memory:");
  const calls: any[] = [];
  let n = 30;
  const lab = makeLab({
    store, over: { get maxTurns() { return n; } },
    query: ({ options }) => { calls.push(options); return (async function* () { yield result(0.01); })(); },
    more: [() => ({ name: "x", phases: [{ name: "xp", order: 5, abilities: [], maxTurns: 10, model: { tier: "strong", effort: "low" } }] })],
  });
  createTicket(store, { repo: "/r", models: ticketModels(undefined, lab.core.models), phase: "xp", branch: "b", worktree: "/tmp/wt" });
  mk(store, "t-2", ticketModels(undefined, lab.core.models));
  const settled = (k: number) => until(() => calls.length === k && !["queued", "running"].includes(store.getTicket(k < 3 ? "t-1" : "t-2")!.status), `run ${k}`);
  lab.enqueue("t-1", "p");
  await settled(1);
  n = 4;
  lab.enqueue("t-1", "p");
  await settled(2);
  lab.enqueue("t-2", "p"); // the build: no limit of its own
  await settled(3);
  assert.deepEqual(calls.map((c) => c.maxTurns), [10, 4, 4]);
  const { strong, balanced } = lab.core.models.tiers;
  assert.notEqual(strong, balanced);
  assert.deepEqual(calls.map((c) => [c.model, c.fallbackModel]), [[strong, balanced], [strong, balanced], [balanced, strong]]);
});

test("lowering maxParallel stops no running ticket and starts none until under the limit", async () => {
  const store = openStore(":memory:");
  let limit = 3;
  let started = 0;
  let aborted = 0;
  const release: (() => void)[] = [];
  const lab = makeLab({
    store,
    over: { get maxParallel() { return limit; } },
    query: ({ options }) => {
      started++;
      options.abortController?.signal.addEventListener("abort", () => aborted++);
      return (async function* () { await new Promise<void>((r) => release.push(r)); yield result(0.01); })();
    },
  });
  for (const id of ["t-1", "t-2", "t-3", "t-4"]) { mk(store, id); lab.enqueue(id, "p"); }
  await until(() => started === 3, "3 started");
  limit = 1;
  lab.settingsChanged();
  assert.equal(started, 3, "none started, none aborted");
  // Each release finishes one run; the next start, if any, comes as that run ends.
  const finished = (k: number) => until(() => ["t-1", "t-2", "t-3", "t-4"].filter((id) => store.getTicket(id)!.status === "done").length === k, `${k} done`);
  release.shift()!(); // 2 still running: under the old limit, over the new
  await finished(1);
  assert.equal(started, 3);
  release.shift()!();
  await finished(2);
  assert.equal(started, 3, "1 still running");
  release.shift()!();
  await until(() => started === 4, "the 4th started");
  assert.equal(started, 4, "the 4th starts once none runs");
  assert.equal(aborted, 0);
  release.forEach((r) => r());
});

test("models follow the env for new tickets only", async () => {
  const store = openStore(":memory:");
  const env: Record<string, string> = {};
  const seen: Record<string, { model?: unknown; effort?: unknown }> = {};
  let current = "";
  const lab = makeLab({
    store,
    over: { env },
    query: ({ options }) => { seen[current] = { model: options.model, effort: options.effort }; return (async function* () { yield result(0.01); })(); },
  });
  const newTicket = (id: string, requested?: unknown) => mk(store, id, ticketModels(requested, lab.core.models));
  const run = async (id: string) => { current = id; lab.enqueue(id, "p"); await until(() => seen[id] && store.getTicket(id)!.status === "done", `${id} run`); };

  // Created before the change, with build on strong:high (AC13).
  newTicket("old", { build: { tier: "strong", effort: "high" } });
  assert.deepEqual(store.getTicket("old")!.models.build, { tier: "strong", effort: "high", model: "opus" });

  env.TIER_BUILD = "fast:low";
  env.MODEL_STRONG = "some-other-model";
  const m = lab.core.models;
  assert.deepEqual([m.defaults.build.tier, m.defaults.build.effort], ["fast", "low"], "the new default");
  assert.equal(m.tiers.strong, "some-other-model");

  await run("old");
  assert.deepEqual(seen.old, { model: "opus", effort: "high" }, "an existing ticket keeps its tier, effort and model");

  // Created after: the form's defaults give fast:low; a choice of strong:high is kept (AC12) and uses the new model.
  newTicket("dflt");
  assert.deepEqual([store.getTicket("dflt")!.models.build.tier, store.getTicket("dflt")!.models.build.effort], ["fast", "low"]);
  await run("dflt");
  assert.equal(seen.dflt.effort, "low");
  assert.notEqual(seen.dflt.model, "opus");

  newTicket("strong", { build: { tier: "strong", effort: "high" } });
  await run("strong");
  assert.deepEqual(seen.strong, { model: "some-other-model", effort: "high" });
});

test("a request carries the agent's words before the call as its reason, whether they reach the loop before or after it asks", async () => {
  const edit = { file_path: "/w/a.ts", old_string: "a", new_string: "b" };
  const { store, runner, statusIs, nextRequest } = setup(async function* (options) {
    yield msg({ type: "assistant", message: { content: [{ type: "text", text: "Rename a to b: the spec calls it b." }, { type: "tool_use", id: "tu-1", name: "Edit", input: edit }] }, session_id: "s" });
    await options.canUseTool!("Edit", edit, { signal: options.abortController!.signal, toolUseID: "tu-1" } as any);
    yield msg({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: "tu-1", content: "ok" }] }, session_id: "s" });
    // The SDK may ask before the loop sees the message: the reason is added to the waiting request.
    const asked = options.canUseTool!("Bash", { command: "npm test" }, { signal: options.abortController!.signal, toolUseID: "tu-2" } as any);
    yield msg({ type: "assistant", message: { content: [{ type: "text", text: "Run the tests to check the rename." }, { type: "tool_use", id: "tu-2", name: "Bash", input: { command: "npm test" } }] }, session_id: "s" });
    await asked;
    // No words since the last result: no reason, not a stale one.
    await options.canUseTool!("Bash", { command: "ls" }, { signal: options.abortController!.signal, toolUseID: "tu-3" } as any);
    yield result(0.01);
  });
  const done = statusIs("done");
  runner.enqueue("t-1", "p");
  for (let i = 0; i < 3; i++) {
    const req = await nextRequest();
    if (i === 1) await new Promise((r) => setTimeout(r, 10)); // let the message arrive while it waits
    runner.answer(req.id, { allow: true });
  }
  await done;
  const requests = new Map(store.listItems("t-1").filter((i) => i.kind === "request").map((i) => [i.meta.tool === "Bash" ? (i.meta.input as any).command : i.meta.tool, i.meta]));
  assert.equal(requests.get("Edit")!.reason, "Rename a to b: the spec calls it b.");
  assert.equal(requests.get("npm test")!.reason, "Run the tests to check the rename.");
  assert.equal(requests.get("npm test")!.state, "approved", "settling keeps the reason added while it waited");
  assert.equal(requests.get("ls")!.reason, undefined);
});

test("proof: the agent's session doesn't inherit the server's secrets (GH_TOKEN, cloud keys)", async () => {
  process.env.SDLC_PROOF_SECRET = "PROOF-SECRET-123";
  try {
    const { runner, calls, statusIs } = setup(async function* () {
      yield result(0.01);
    });
    const done = statusIs("done");
    runner.enqueue("t-1", "p");
    await done;
    assert.equal(calls[0].env?.SDLC_PROOF_SECRET, undefined, "a server-only variable reaches the agent's Bash");
    assert.equal(envPath(calls[0].env!), process.env.PATH, "the rest stays");
  } finally {
    delete process.env.SDLC_PROOF_SECRET;
  }
});

test("agentEnv: secrets out, Claude Code's own sign-in and the cloud it names in", () => {
  const env = { PATH: "/bin", GH_TOKEN: "x", GITHUB_TOKEN: "x", NPM_TOKEN: "x", AWS_SECRET_ACCESS_KEY: "x", STRIPE_API_KEY: "x", DB_PASSWORD: "x", ANTHROPIC_API_KEY: "k", CLAUDE_CODE_OAUTH_TOKEN: "t", HTTPS_PROXY: "p" };
  assert.deepEqual(Object.keys(agentEnv(env)).sort(), ["ANTHROPIC_API_KEY", "CLAUDE_CODE_OAUTH_TOKEN", "HTTPS_PROXY", "PATH"]);
  assert.ok(agentEnv({ ...env, CLAUDE_CODE_USE_BEDROCK: "1" }).AWS_SECRET_ACCESS_KEY, "Bedrock signs in with AWS's keys");
});

test("proof: a cancel that lands while the run is closing cancels it, instead of the spec going on to review", async () => {
  let closing = false;
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const { store, runner } = setup(async function* () {
    try {
      yield specResult(SPEC);
    } finally {
      closing = true;
      await gate; // the CLI takes a moment to exit
    }
  }, "spec");
  runner.enqueue("t-1", "p", { phase: "spec" });
  for (let i = 0; i < 100 && !closing; i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(closing);
  assert.equal(runner.cancel("t-1"), true, "the run is still active: cancel is accepted");
  release();
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(store.getTicket("t-1")!.status, "cancelled");
});

test("proof: a cancelled run's spend still counts toward the ticket's cost", async () => {
  // A query as the SDK gives it: interrupt() makes it end with a result that carries the cost so far.
  let interrupted = false;
  const query = (options: { abortController?: AbortController }) => {
    const gen = (async function* () {
      yield msg({ type: "system", subtype: "init", session_id: "s-1" });
      await new Promise<void>((r) => {
        const tick = setInterval(() => (interrupted || options.abortController!.signal.aborted) && (clearInterval(tick), r()), 5);
      });
      if (!interrupted) throw new Error("aborted");
      yield msg({ type: "result", subtype: "error_during_execution", errors: ["interrupted"], total_cost_usd: 0.02, num_turns: 1, session_id: "s-1" });
    })();
    return Object.assign(gen, { interrupt: async () => void (interrupted = true) });
  };
  const { store, runner, statusIs } = setup(query as never);
  const running = statusIs("running");
  runner.enqueue("t-1", "p");
  await running;
  const cancelled = statusIs("cancelled");
  runner.cancel("t-1");
  await Promise.race([cancelled, new Promise((r) => setTimeout(r, 500))]);
  assert.equal(store.getTicket("t-1")!.costUsd, 0.02, "the run spent $0.02 before the cancel");
});

test("proof: a resumed run whose result reports $0 doesn't lower the ticket's cost", async () => {
  let n = 0;
  const { store, runner, statusIs } = setup(async function* () {
    n++;
    yield msg({ type: "system", subtype: "init", session_id: "s-1" });
    yield n === 1
      ? msg({ type: "result", subtype: "success", result: "ok", total_cost_usd: 0.05, num_turns: 1, session_id: "s-1" })
      : msg({ type: "result", subtype: "error_during_execution", errors: ["resume failed"], total_cost_usd: 0, num_turns: 0, session_id: "s-1" });
  });
  let done = statusIs("done");
  runner.enqueue("t-1", "p");
  await done;
  assert.equal(store.getTicket("t-1")!.costUsd, 0.05);
  done = statusIs("failed");
  runner.enqueue("t-1", "more", { resume: true });
  await done;
  assert.ok(store.getTicket("t-1")!.costUsd >= 0.05, `cost went back to $${store.getTicket("t-1")!.costUsd}`);
});

// A feature's Run.stop. The fake query is built like the SDK's: interrupt() makes it end with a result.
const stopperFeature = (texts: string[] = ["Stopped: looped."], beforeStop?: () => void): FeatureFactory => () => ({
  name: "stopper",
  on: {
    event: (run, ev) => {
      if (ev.type !== "text") return;
      beforeStop?.();
      for (const text of texts) run.stop({ text, meta: { by: "test" } });
    },
  },
});
function stoppable(end: "error" | "success" | "none", opts: { release?: () => Promise<void> } = {}) {
  let interrupted = false;
  const query = (options: { abortController?: AbortController }) => {
    const gen = (async function* () {
      yield msg({ type: "system", subtype: "init", session_id: "s-1" });
      yield msg({ type: "assistant", message: { content: [{ type: "text", text: "going round" }] }, session_id: "s-1" });
      await new Promise<void>((r) => {
        const tick = setInterval(() => (interrupted || options.abortController!.signal.aborted) && (clearInterval(tick), r()), 5);
      });
      await opts.release?.();
      if (end === "none" || !interrupted) throw new Error("aborted");
      yield end === "error"
        ? msg({ type: "result", subtype: "error_during_execution", errors: ["interrupted"], total_cost_usd: 0.03, num_turns: 1, session_id: "s-1" })
        : msg({ type: "result", subtype: "success", result: "ok", total_cost_usd: 0.03, num_turns: 1, session_id: "s-1" });
    })();
    return end === "none" ? gen : Object.assign(gen, { interrupt: async () => void (interrupted = true) });
  };
  return query as never;
}
const statusLog = (events: import("node:events").EventEmitter) => {
  const log: string[] = [];
  events.on("ticket", (t: Ticket) => log.push(t.status));
  return log;
};
const settled = (store: ReturnType<typeof openStore>, wanted: string) =>
  until(() => store.getTicket("t-1")!.status === wanted, `status ${wanted}`);

test("a feature's stop ends the run at Decision needed with its card and keeps its cost", async () => {
  const { store, events, runner } = setup(stoppable("error"), "build", { checkCommand: "npm test", more: [stopperFeature()] });
  const log = statusLog(events);
  runner.enqueue("t-1", "p");
  await settled(store, "needs_decision");
  assert.equal(store.getTicket("t-1")!.costUsd, 0.03);
  const items = store.listItems("t-1");
  assert.deepEqual(items.filter((i) => i.kind === "stopped").map((i) => i.text), ["Stopped: looped."]);
  assert.equal(items.filter((i) => i.kind === "error").length, 0);
  assert.ok(!log.includes("failed") && !log.includes("cancelled"), log.join());
  assert.deepEqual(items.find((i) => i.kind === "run")!.meta.stop, { by: "test" });
});

test("a stopped run whose query still ends in success runs nothing after it", async () => {
  const { store, events, runner, checkCalls } = setup(stoppable("success"), "build", { checkCommand: "npm test", more: [stopperFeature()] });
  const log = statusLog(events);
  runner.enqueue("t-1", "p");
  await settled(store, "needs_decision");
  assert.equal(checkCalls.length, 0);
  assert.ok(!log.includes("done"), log.join());
});

test("a stop without interrupt aborts the query and still ends at Decision needed", async () => {
  const { store, runner } = setup(stoppable("none"), "build", { checkCommand: "npm test", more: [stopperFeature()] });
  runner.enqueue("t-1", "p");
  await settled(store, "needs_decision");
  assert.deepEqual(store.listItems("t-1").filter((i) => i.kind === "stopped").map((i) => i.text), ["Stopped: looped."]);
});

test("a cancel before or during a stop wins", async () => {
  // Before: the cancel lands, then the feature's stop is ignored.
  let lab = setup(stoppable("error"), "build", { checkCommand: "npm test", more: [stopperFeature(["Stopped: looped."], () => lab.runner.cancel("t-1"))] });
  lab.runner.enqueue("t-1", "p");
  await settled(lab.store, "cancelled");
  assert.equal(lab.store.listItems("t-1").filter((i) => i.kind === "stopped").length, 0);
  // During: the stop comes first, the cancel lands before the result.
  lab = setup(stoppable("error", { release: async () => void lab.runner.cancel("t-1") }), "build", { checkCommand: "npm test", more: [stopperFeature()] });
  lab.runner.enqueue("t-1", "p");
  await settled(lab.store, "cancelled");
  assert.equal(lab.store.listItems("t-1").filter((i) => i.kind === "stopped").length, 0);
});

test("stop is accepted once", async () => {
  const { store, runner } = setup(stoppable("error"), "build", { checkCommand: "npm test", more: [stopperFeature(["Stopped: first.", "Stopped: second."])] });
  runner.enqueue("t-1", "p");
  await settled(store, "needs_decision");
  assert.deepEqual(store.listItems("t-1").filter((i) => i.kind === "stopped").map((i) => i.text), ["Stopped: first."]);
});
