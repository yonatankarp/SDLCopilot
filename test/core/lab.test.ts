import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { FeatureFactory } from "../../src/core/feature.ts";
import { createLab } from "../../src/core/runner.ts";
import { claude, type QueryFn } from "../../src/agents/claude/index.ts";
import { status } from "../../src/core/statuses.ts";
import { openStore, type Ticket } from "../../src/core/store.ts";

// Step 06f: the core runs tickets without knowing any feature, and a feature plugs in without editing the core.

const result = (cost = 0.01) =>
  ({ type: "result", subtype: "success", result: "ok", total_cost_usd: cost, num_turns: 1, session_id: "s-1" }) as unknown as SDKMessage;
const once: QueryFn = () => (async function* () { yield result(); })();

function ticket(id: string, phase = "build"): Ticket {
  const model = { tier: "balanced" as const, effort: "medium" as const, model: "sonnet" };
  return { id, repo: "/r", title: "t", prompt: "p", models: { build: model, triage: model }, status: "queued", phase, branch: "b", worktree: "/w", sessionId: null, costUsd: 0, priorCostUsd: 0, createdAt: 0, statusSince: 0 };
}

const settledAs = (events: EventEmitter, status: string) =>
  new Promise<void>((resolve) => events.on("ticket", (t: Ticket) => t.status === status && resolve()));

test("no features: a ticket is a build run that ends done, and only the core's statuses exist", async () => {
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const lab = createLab({ store, events, agent: claude(once), maxTurns: 1, maxBudgetUsd: 1 });
  assert.deepEqual(Object.keys(lab.statuses), ["queued", "running", "needs_input", "needs_decision", "cost_cap", "done", "no_change", "failed", "interrupted", "cancelled"]);
  assert.deepEqual(lab.begin(ticket("x"), { prompt: "p", body: {} }), { phase: "build", prompt: "p" });
  store.createTicket(ticket("t-1"));
  const done = settledAs(events, "done");
  lab.enqueue("t-1", "p");
  await done;
  assert.deepEqual(store.listItems("t-1").map((i) => i.kind), ["result"]);
  assert.deepEqual(lab.routes(), []);
  assert.throws(() => lab.core.setStatus("t-1", "spec_review"), /No feature registers the status "spec_review"/);
});

test("a feature from outside the core: its phase, status, fields, route and hooks, in order", async () => {
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const seen: string[] = [];
  // Everything about "triage" lives here, in the test: nothing under src/ names it.
  const triage: FeatureFactory = (core) => ({
    name: "triage",
    statuses: { triaged: status("Needs you", "Triaged", "attention", { resting: true, cancellable: true }) },
    phases: [{
      name: "triage", order: 5, abilities: ["read"], model: { tier: "fast", effort: "low" },
      onSuccess: (run) => core.setStatus(run.ticket.id, "triaged"),
    }],
    begin: (_t, { prompt }) => ({ phase: "triage", prompt: `Triage: ${prompt}` }),
    fields: () => ({ severity: "low" }),
    routes: [{ method: "GET", path: "/api/triage", handle: () => ({ ok: true }) }],
    on: {
      milestone: (_id, name) => seen.push(`milestone ${name}`),
      settled: (_id, s) => seen.push(`settled ${s}`),
      cancelling: (_id, s) => seen.push(`cancelling ${s}`),
    },
  });
  const lab = createLab({ store, events, agent: claude(once), maxTurns: 1, maxBudgetUsd: 1, features: [triage] });

  assert.deepEqual(Object.keys(lab.core.models.defaults), ["triage", "build"], "phases in their order");
  assert.equal(lab.routes()[0].path, "/api/triage");
  assert.deepEqual(lab.begin(ticket("x"), { prompt: "p", body: {} }), { phase: "triage", prompt: "Triage: p" });

  store.createTicket(ticket("t-1", "triage"));
  assert.equal(lab.view(store.getTicket("t-1")!).severity, "low");
  const triaged = settledAs(events, "triaged");
  lab.enqueue("t-1", "Triage: p");
  await triaged;
  await new Promise((r) => setImmediate(r)); // the run's end (shortcut: a cancel before it is recorded twice, as before 06f)
  assert.deepEqual(store.listItems("t-1").map((i) => i.kind), [], "a phase with its own end says no \"Completed.\"");
  assert.ok(lab.cancel("t-1"), "a resting status of a feature is cancelled right away");
  assert.deepEqual(seen, ["settled triaged", "cancelling triaged", "milestone cancelled", "settled cancelled"]);

  store.createTicket({ ...ticket("t-2"), phase: "build" });
  const done = settledAs(events, "done");
  lab.enqueue("t-2", "p");
  await done;
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(seen.slice(-2), ["milestone done", "settled done"], "the milestone (the audit commit) before settled (ship)");
});

test("a phase no installed feature runs fails its ticket (never a build with write tools); the queue goes on", async () => {
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const tools: (string[] | undefined)[] = [];
  const query: QueryFn = ({ options }) => (tools.push(options.tools as string[]), once({ prompt: "", options }));
  const lab = createLab({ store, events, agent: claude(query), maxTurns: 1, maxBudgetUsd: 1, features: [(core) => ({ name: "broken", on: { runStart: () => { throw new Error("boom"); } } })] });
  store.createTicket(ticket("t-spec", "spec")); // gates isn't installed
  store.createTicket({ ...ticket("t-2"), models: {} }); // from before the build had a model of its own
  const failed = settledAs(events, "failed");
  const done = settledAs(events, "done");
  lab.enqueue("t-spec", "p");
  lab.enqueue("t-2", "p");
  await Promise.all([failed, done]);
  assert.match(store.listItems("t-spec").find((i) => i.kind === "error")!.text, /No installed feature runs the "spec" phase/);
  assert.equal(tools.length, 1, "only the build ran");
  assert.equal(store.listItems("t-2").at(-1)!.meta.model, "sonnet", "no model on the ticket: today's default");
});

test("session additions: features' instructions, skills and tools reach the SDK; none leaves the options as they were", async () => {
  const runOnce = async (features: FeatureFactory[]) => {
    const store = openStore(":memory:");
    const events = new EventEmitter();
    const seen: Record<string, unknown>[] = [];
    const query: QueryFn = ({ options }) => (seen.push(options as Record<string, unknown>), once({ prompt: "", options }));
    const lab = createLab({ store, events, agent: claude(query), maxTurns: 1, maxBudgetUsd: 1, features });
    store.createTicket(ticket("t-1"));
    const done = settledAs(events, "done");
    lab.enqueue("t-1", "p");
    await done;
    return seen[0];
  };
  const plain = await runOnce([]);
  assert.equal(plain.systemPrompt, undefined, "no system prompt: the SDK's empty one, as before");
  assert.equal(plain.skills, undefined);
  assert.equal(plain.plugins, undefined);
  assert.deepEqual(plain.settingSources, [], "never the repo's settings");

  const a: FeatureFactory = () => ({ name: "a", session: () => ({ instructions: "Use tabs." }) });
  const b: FeatureFactory = () => ({ name: "b", session: () => ({ instructions: "Say hi.", skills: { names: ["repo:x"], folders: ["/p"] }, labTools: { visual: [{ name: "capture", description: "", input: {}, run: async () => ({ content: [] }) }] } }) });
  const broken: FeatureFactory = () => ({ name: "broken", session: () => { throw new Error("boom"); } });
  const added = await runOnce([a, broken, b]);
  assert.equal(added.systemPrompt, "Use tabs.\n\nSay hi.", "in feature order; a failing feature is left out, not fatal");
  assert.deepEqual(added.skills, ["repo:x"]);
  assert.deepEqual(added.plugins, [{ type: "local", path: "/p" }]);
  assert.deepEqual(Object.entries(added.mcpServers as Record<string, { type: string; name: string }>).map(([k, s]) => [k, s.type, s.name]), [["visual", "sdk", "visual"]]);
  assert.deepEqual(added.allowedTools, ["mcp__visual__capture"]);
  assert.equal(added.strictMcpConfig, true);
  assert.ok(Array.isArray(added.tools) && (added.tools as string[]).includes("Skill") && (added.tools as string[]).filter((t) => t === "Read").length === 1);
  assert.deepEqual(added.settingSources, []);
});

test("a failed or interrupted ticket: Cancel closes it right away; a message resumes it", async () => {
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const lab = createLab({ store, events, agent: claude(once), maxTurns: 1, maxBudgetUsd: 1 });
  for (const s of ["failed", "interrupted"]) {
    store.createTicket({ ...ticket(`c-${s}`), status: s });
    assert.ok(lab.cancel(`c-${s}`), `${s}: nothing runs, so Cancel ends it`);
    assert.equal(store.getTicket(`c-${s}`)!.status, "cancelled");
    store.createTicket({ ...ticket(`r-${s}`), status: s, sessionId: "s-0" });
    const done = settledAs(events, "done");
    lab.enqueue(`r-${s}`, "Carry on from where you stopped.", { resume: true, byYou: true });
    await done;
    assert.equal(store.getTicket(`r-${s}`)!.status, "done", `${s}: Retry ran it again`);
  }
});

test("a feature sets only its own statuses and the core's: another's throws, its owner's api moves it", () => {
  const store = openStore(":memory:");
  store.createTicket(ticket("t-1"));
  let pr!: Parameters<FeatureFactory>[0];
  let other!: Parameters<FeatureFactory>[0];
  const lab = createLab({
    store, events: new EventEmitter(), agent: claude(once), maxTurns: 1, maxBudgetUsd: 1,
    features: [
      (core) => {
        pr = core;
        // Flags on the core's done don't make done this feature's.
        return { name: "pr", statuses: { pr_open: status("In review", "PR open", "success"), done: { shippable: true } }, api: { reopen: (id: string) => core.setStatus(id, "pr_open") } };
      },
      (core) => ((other = core), { name: "other" }),
    ],
  });
  assert.throws(() => other.setStatus("t-1", "pr_open"), /Feature other set the status "pr_open", which is pr's: ask pr through its api/);
  assert.equal(store.getTicket("t-1")!.status, "queued", "nothing was stored");
  other.setStatus("t-1", "done"); // the core's
  assert.equal(store.getTicket("t-1")!.status, "done");
  (lab.core.feature as (n: string) => { reopen: (id: string) => void })("pr").reopen("t-1");
  assert.equal(store.getTicket("t-1")!.status, "pr_open");
  pr.setStatus("t-1", "failed");
  assert.equal(store.getTicket("t-1")!.status, "failed");
});

test("a feature that needs one that isn't installed: the lab doesn't start, and says which", () => {
  const make = (features: FeatureFactory[]) => () => createLab({ store: openStore(":memory:"), events: new EventEmitter(), agent: claude(once), maxTurns: 1, maxBudgetUsd: 1, features });
  assert.throws(make([() => ({ name: "tasks", requires: ["gates"] })]), /Feature tasks needs gates, which isn't installed/);
  assert.doesNotThrow(make([() => ({ name: "tasks", requires: ["gates"] }), () => ({ name: "gates" })]), "installed after it counts too");
});

test("counters: each feature reads and sets only its own; a later step's round starts the earlier steps' over", () => {
  const cores: Record<string, Parameters<FeatureFactory>[0]> = {};
  const step = (name: string): FeatureFactory => (core) => ((cores[name] = core), { name, afterBuild: ({ next }) => next() });
  createLab({ store: openStore(":memory:"), events: new EventEmitter(), agent: claude(once), maxTurns: 1, maxBudgetUsd: 1, features: [step("checks"), step("review"), step("security"), (core) => ((cores.ship = core), { name: "ship" })] });
  let job = { counters: {} };
  job = { counters: cores.checks.withCounters(job, { fixRound: 2 }) };
  job = { counters: cores.security.withCounters(job, { round: 1 }) };
  job = { counters: cores.ship.withCounters(job, { runs: 1 }) };
  assert.deepEqual(cores.checks.counters(job), {}, "security's round started the checks over");
  assert.deepEqual(cores.security.counters(job), { round: 1 });
  job = { counters: cores.checks.withCounters(job, { fixRound: 1 }) };
  job = { counters: cores.review.withCounters(job, { round: 1 }) };
  // The review keeps security's count (a later step) and its own; the checks' (before it) start over.
  assert.deepEqual(job.counters, { security: { round: 1 }, ship: { runs: 1 }, review: { round: 1 } });
  assert.deepEqual(cores.review.counters(job), { round: 1 });
  assert.deepEqual(cores.checks.counters(job), {});
});
