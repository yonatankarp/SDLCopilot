import { test } from "node:test";
import assert from "node:assert/strict";
import { openStore, type Ticket } from "../../src/core/store.ts";
import { status } from "../../src/core/statuses.ts";
import { createTicket, makeLab, MODELS, setup, msg, result } from "../lab.ts";
import { leftForYou } from "../../src/core/runner.ts";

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

  // Safety settings reach the SDK.
  assert.deepEqual(calls[0].settingSources, []);
  assert.equal(calls[0].permissionMode, "default");
  assert.ok(!calls[0].tools || (Array.isArray(calls[0].tools) && !calls[0].tools.includes("WebFetch")));
  assert.equal(calls[0].allowedTools, undefined, "nothing may skip canUseTool");
  assert.equal(calls[0].strictMcpConfig, true, "no MCP servers from the account or settings");
  assert.deepEqual(calls[0].mcpServers, {});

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
  assert.equal(store.markInterrupted(makeLab({ store }).statuses), 2);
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
  createTicket(store, { id: "a", repo: "/r", title: "t", prompt: "p", models: MODELS, status: "x_wait", phase: "build", branch: "b", worktree: "w", sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 });
  assert.deepEqual(lab.view(store.getTicket("a")!).summary, { line: "for a", action: "Go" });
});

test("view uses coreSummary for core statuses", () => {
  const store = openStore(":memory:");
  const lab = makeLab({ store });
  createTicket(store, { id: "a", repo: "/r", title: "t", prompt: "p", models: MODELS, status: "needs_input", phase: "build", branch: "b", worktree: "w", sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 });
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

test("session mcpServers and allowedTools reach query options", async () => {
  const store = openStore(":memory:");
  const calls: any[] = [];
  const server = { type: "sdk", name: "visual" } as never;
  const lab = makeLab({
    store,
    query: ({ options }) => { calls.push(options); return (async function* () { yield result(0.01); })(); },
    more: [() => ({ name: "x", session: () => ({ mcpServers: { visual: server }, allowedTools: ["mcp__visual__capture"] }) })],
  });
  createTicket(store, { id: "t-1", repo: "/r", title: "t", prompt: "p", models: MODELS, status: "queued", phase: "build", branch: "b", worktree: "/tmp/wt", sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 });
  lab.enqueue("t-1", "p");
  for (let i = 0; i < 50 && !calls.length; i++) await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(calls[0].mcpServers, { visual: server });
  assert.deepEqual(calls[0].allowedTools, ["mcp__visual__capture"]);
  assert.equal(calls[0].strictMcpConfig, true);
});

test("function schema resolved per run", async () => {
  const store = openStore(":memory:");
  const calls: any[] = [];
  let n = 0;
  const lab = makeLab({
    store,
    query: ({ options }) => { calls.push(options); return (async function* () { yield result(0.01); })(); },
    more: [() => ({ name: "x", phases: [{ name: "xp", order: 5, tools: [], model: { tier: "fast", effort: "low" }, schema: () => ({ type: "object", n: ++n }) }] })],
  });
  createTicket(store, { id: "t-1", repo: "/r", title: "t", prompt: "p", models: MODELS, status: "queued", phase: "xp", branch: "b", worktree: "/tmp/wt", sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 });
  lab.enqueue("t-1", "p");
  for (let i = 0; i < 50 && !calls.length; i++) await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual((calls[0].outputFormat as any).schema, { type: "object", n: 1 });
});
