import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { type Agent, type AgentRequest, askModel, CAPABILITIES, type Capability, lacks } from "../../src/core/agent.ts";
import { AUTO_DENIED } from "../../src/core/runner.ts";
import { openStore } from "../../src/core/store.ts";
import { codex } from "../../src/agents/codex/index.ts";
import { committedRepo, createTicket, makeLab, until } from "../lab.ts";
import { fakeAgent, type Move, scriptedAcp } from "./fake.ts";

// The lab with an agent that isn't Claude: what the runner itself owes to any adapter.

const all = Object.keys(CAPABILITIES) as Capability[];

test("a run the agent can't be held to fails before it starts, naming what is missing", async () => {
  const seen: AgentRequest[] = [];
  const store = openStore(":memory:");
  const lab = makeLab({ store, agent: fakeAgent([], { name: "Limited", can: ["readonly", "typed"], seen }) });
  createTicket(store);
  lab.enqueue("t-1", "p");
  await until(() => store.getTicket("t-1")!.status === "failed", "the refusal");
  const text = store.listItems("t-1").find((i) => i.kind === "error")!.text;
  assert.equal(text, "Limited can't run the build phase: it can't ask the lab before each change and command, or run its commands in the lab's sandbox, or go on with an earlier session.");
  assert.equal(seen.length, 0, "it never started");
});

test("lacks: each need of a phase, and nothing for an agent that meets it", () => {
  const read = { abilities: ["read" as const], schema: {}, ownSession: true };
  assert.deepEqual(lacks({ can: ["readonly", "typed"] }, read), [], "a review needs no more than this");
  assert.deepEqual(lacks({ can: ["typed"] }, read), [CAPABILITIES.readonly]);
  assert.deepEqual(lacks({ can: ["readonly"] }, read), [CAPABILITIES.typed]);
  assert.deepEqual(lacks({ can: all.filter((c) => c !== "question") }, { abilities: ["read", "question"] }), [CAPABILITIES.question]);
  assert.deepEqual(lacks({ can: all.filter((c) => c !== "resume") }, { abilities: ["read"] }), [CAPABILITIES.resume]);
  assert.deepEqual(lacks({ can: all }, { abilities: ["read", "change", "run", "question"], schema: {} }), []);
});

test("an action nobody can classify asks you; on auto-approve it is denied without asking", async () => {
  for (const autoApprove of [false, true]) {
    const store = openStore(":memory:");
    const lab = makeLab({ store, agent: fakeAgent([{ unknown: "LaunchRocket" }]) });
    createTicket(store, { autoApprove });
    lab.enqueue("t-1", "p");
    const request = (await until(() => store.listItems("t-1").find((i) => i.kind === "request"), "the request"))!;
    assert.equal(request.meta.tool, "LaunchRocket");
    if (autoApprove) assert.equal(request.meta.state, "denied");
    else {
      assert.equal(store.getTicket("t-1")!.status, "needs_input");
      lab.answer(request.id, { allow: false, message: "No rockets." });
    }
    const got = (await until(() => store.listItems("t-1").find((i) => i.kind === "tool_result"), "its result"))!;
    assert.equal(got.text, autoApprove ? AUTO_DENIED : "No rockets.");
    await until(() => store.getTicket("t-1")!.status === "done", "the end");
  }
});

test("the ticket's session is its agent's: that agent resumes it, another starts its own from a written handoff", async () => {
  const store = openStore(":memory:");
  createTicket(store, { prompt: "Fix add().", worktree: committedRepo() });
  const { addItem } = makeLab({ store });
  addItem("t-1", { kind: "spec", text: "AC1: add works.", meta: { state: "approved" } });
  addItem("t-1", { kind: "plan", text: "Swap the sign.", meta: { state: "approved" } });
  addItem("t-1", { kind: "user", text: "Keep it small.", meta: { message: true } });
  const run = async (name: string, prompt: string, seen: AgentRequest[]) => {
    const lab = makeLab({ store, events: new EventEmitter(), agent: fakeAgent([{ say: `${name} was here` }, { spend: 0.02 }], { name, seen }) });
    lab.enqueue("t-1", prompt, { resume: true });
    await until(() => ["done", "failed"].includes(store.getTicket("t-1")!.status), "the run");
    return store.getTicket("t-1")!;
  };
  const one: AgentRequest[] = [], two: AgentRequest[] = [];
  let t = await run("one", "Start.", one);
  assert.deepEqual([t.sessionAgent, t.sessionId], ["one", "one-1"]);
  t = await run("one", "Go on.", one);
  assert.deepEqual(one[1].resume, { session: "one-1", costUsd: 0.02 });
  assert.equal(one[1].prompt, "Go on.", "no handoff in its own session");

  t = await run("two", "Finish it.", two);
  assert.equal(two[0].resume, undefined, "it can't go on in another agent's session");
  assert.deepEqual([t.sessionAgent, t.sessionId], ["two", "two-1"]);
  for (const part of ["Fix add().", "AC1: add works.", "Swap the sign.", "Keep it small.", "one was here"]) assert.ok(two[0].prompt.includes(part), `the handoff has: ${part}`);
  assert.ok(two[0].prompt.endsWith("Finish it."), "then its task");
  assert.equal(t.costUsd, 0.06, "all three runs count");
  await run("two", "Again.", two);
  assert.deepEqual(two[1].resume, { session: "two-1", costUsd: 0.02 }, "its own cost so far, not the first agent's");
});

test("askModel: the answer and its cost; a failed call says how it ended, not what the agent throws after", async () => {
  const ask = (agent: Agent) => askModel(agent, { prompt: "p", model: "m", effort: "low", maxTurns: 2, maxBudgetUsd: 0.05 });
  assert.deepEqual(await ask(fakeAgent([{ spend: 0.02 }, { answer: { links: [] } }])), { output: { links: [] }, costUsd: 0.02 });
  const over = fakeAgent([{ spend: 1 }]);
  const throwsAfter: Agent = { ...over, start: (r) => (async function* () { yield* over.start(r); throw new Error("the SDK's own words"); })() };
  await assert.rejects(ask(throwsAfter), /^Error: the model ended with budget$/);
  await assert.rejects(ask({ ...over, start: () => (async function* () {})() }), /returned no result/);
});

const REVIEW = { summary: "It subtracts.", findings: [] as object[], criteria: [], tests: [], security: { relevant: true, reason: "a gate" }, followUps: [] };
const BLOCKING = { id: "", severity: "blocking", file: "math.js", title: "add subtracts", detail: "Use +." };

/** A ticket built by one agent and reviewed by Codex's adapter over a scripted agent: rounds are the reviews' moves, in order. */
function reviewedByCodex(rounds: Move[][], over: { env?: Record<string, string>; maxBudgetUsd?: number; maxTicketUsd?: number } = {}) {
  const store = openStore(":memory:");
  const built: AgentRequest[] = [];
  const builder = fakeAgent([{ say: "Built it." }, { spend: 0.01 }], { name: "claude", seen: built });
  let n = 0;
  const reviewer: Agent = { ...scriptedAcp([]), start: (r) => scriptedAcp(rounds[Math.min(n++, rounds.length - 1)]).start(r) };
  const worktree = committedRepo();
  createTicket(store, { worktree });
  const env: Record<string, string> = { AGENT_REVIEW: "codex", AGENT_SECURITY: "codex", ...over.env };
  const lab = makeLab({
    store, agent: builder, review: { maxRounds: 2, diff: () => "+change" }, security: { maxRounds: 1, diff: () => "+change", patterns: [] },
    over: { others: [reviewer], env, ...(over.maxBudgetUsd && { maxBudgetUsd: over.maxBudgetUsd, maxBuildBudgetUsd: 1 }), ...(over.maxTicketUsd && { maxTicketUsd: over.maxTicketUsd }) },
  });
  lab.enqueue("t-1", "Build it.");
  const end = () => until(() => ["done", "failed", "review_failed", "security_failed", "cost_cap"].includes(store.getTicket("t-1")!.status), "the end", 20_000);
  return { store, built, end, lab, worktree, env };
}

test("AC4: Codex reviews what Claude built: its findings are in the ticket and review.md, a blocking one goes back to the build, then its security review runs", async () => {
  const { store, built, end } = reviewedByCodex([
    [{ read: "math.js" }, { spend: 0.02 }, { answer: { ...REVIEW, findings: [BLOCKING] } }],
    [{ spend: 0.02 }, { answer: { ...REVIEW, followUps: [{ id: "F1", status: "fixed", severity: "blocking", reason: "" }] } }],
    [{ spend: 0.02 }, { answer: { summary: "Safe.", findings: [], followUps: [] } }],
  ]);
  await end();
  const items = store.listItems("t-1");
  assert.equal(store.getTicket("t-1")!.status, "done", items.filter((i) => i.kind === "error").map((i) => i.text).join());
  const reviews = items.filter((i) => i.kind === "review");
  assert.equal(reviews.length, 2);
  assert.match(reviews[0].text, /add subtracts/);
  assert.equal(reviews[0].meta.model, "m", "the card says which model reviewed");
  const { renderReviews } = await import("../../src/features/review/index.ts");
  assert.match(renderReviews(store.getTicket("t-1")!, items)!, /add subtracts/);
  assert.equal(built.length, 2, "the build, and one fix");
  assert.match(built[1].prompt, /add subtracts/);
  assert.match(items.find((i) => i.kind === "security")!.text, /Safe\./);
  const read = items.find((i) => i.kind === "tool" && i.meta.tool === "read_file");
  assert.deepEqual(read!.meta.input, { path: "math.js" }, "what it did is on the record");
  assert.equal(store.getTicket("t-1")!.costUsd, 0.08, "two builds at 0.01, three reviews at 0.02");
  assert.equal(store.getTicket("t-1")!.sessionAgent, "claude", "the ticket's session stays the builder's");
});

test("AC5: a Codex review that tries to change a file is refused, and the review goes on", async () => {
  const { store, end, worktree } = reviewedByCodex([[{ write: "math.js", content: "gone" }, { write: "new.js", content: "x" }, { answer: { ...REVIEW, security: { relevant: false, reason: "" } } }]]);
  const before = fs.readFileSync(path.join(worktree, "math.js"), "utf8");
  await end();
  assert.equal(store.getTicket("t-1")!.status, "done");
  assert.equal(fs.readFileSync(path.join(worktree, "math.js"), "utf8"), before);
  assert.ok(!fs.existsSync(path.join(worktree, "new.js")));
  assert.equal(store.listItems("t-1").filter((i) => i.kind === "tool_result" && i.meta.isError).length, 2);
  assert.ok(!store.listItems("t-1").some((i) => i.kind === "request"), "nor were you asked");
});

test("AC6: Codex chosen for the build is refused when the run starts, naming what it can't do; the choice is read at each run", async () => {
  const { store, end, built, env, lab } = reviewedByCodex([[{ answer: REVIEW }]], { env: { AGENT_BUILD: "codex" } });
  await end();
  assert.equal(store.getTicket("t-1")!.status, "failed");
  assert.match(store.listItems("t-1").find((i) => i.kind === "error")!.text, /^AGENT_BUILD: Codex can't run the build phase: it can't ask the lab before each change and command, or run its commands in the lab's sandbox/);
  assert.equal(built.length, 0, "and Claude didn't build instead");
  env.AGENT_BUILD = "claude";
  lab.enqueue("t-1", "Again.");
  await until(() => built.length === 1, "Claude's build");
  await until(() => store.getTicket("t-1")!.status !== "running", "its end");
  lab.cancel("t-1");
});

test("AC7: a Codex review over its budget is cancelled, and what it cost counts on the ticket", async () => {
  const { store, end } = reviewedByCodex([[{ spend: 0.03 }, { spend: 0.03 }, { answer: REVIEW }]], { maxBudgetUsd: 0.05 });
  await end();
  assert.equal(store.getTicket("t-1")!.status, "review_failed");
  assert.equal(store.getTicket("t-1")!.costUsd, 0.07, "the build's 0.01 and the review's 0.06");
  assert.ok(!store.listItems("t-1").some((i) => i.kind === "review"), "its answer didn't count");
});

test("AC7: what Codex spends counts toward the ticket's cap: its review reaches it, and the fix it asks for waits for you", async () => {
  const { store, built, end } = reviewedByCodex([[{ spend: 0.06 }, { answer: { ...REVIEW, findings: [BLOCKING] } }]], { maxTicketUsd: 0.05 });
  await end();
  assert.equal(store.getTicket("t-1")!.status, "cost_cap");
  assert.equal(store.getTicket("t-1")!.costUsd, 0.07);
  assert.equal(built.length, 1, "no fix run");
});

test("AC8: Codex missing or not signed in stops the ticket with what to do; Claude doesn't review instead", { skip: process.platform === "win32" }, async () => {
  const bin = fs.mkdtempSync(path.join(committedRepo(), "bin-"));
  const env: NodeJS.ProcessEnv = { PATH: bin };
  for (const [says, prepare] of [[/isn't installed.*npm install -g/, () => {}], [/isn't signed in.*codex-acp login/, () => fs.writeFileSync(path.join(bin, "codex-acp"), "", { mode: 0o755 })]] as const) {
    prepare();
    const store = openStore(":memory:");
    const seen: AgentRequest[] = [];
    createTicket(store);
    const lab = makeLab({ store, agent: fakeAgent([], { name: "claude", seen }), review: { maxRounds: 1, diff: () => "+change" }, over: { others: [codex({ env, home: path.join(bin, "codex") })], env: { AGENT_REVIEW: "codex" } } });
    lab.enqueue("t-1", "Build it.");
    await until(() => store.getTicket("t-1")!.status === "review_failed", "the stop");
    assert.match(store.listItems("t-1").find((i) => i.kind === "error")!.text, says);
    assert.equal(seen.length, 1, "only the build ran");
  }
});
