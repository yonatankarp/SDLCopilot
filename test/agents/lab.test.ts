import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { type Agent, type AgentRequest, askModel, CAPABILITIES, type Capability, lacks } from "../../src/core/agent.ts";
import { AUTO_DENIED } from "../../src/core/runner.ts";
import { openStore } from "../../src/core/store.ts";
import { committedRepo, createTicket, makeLab, until } from "../lab.ts";
import { fakeAgent } from "./fake.ts";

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
