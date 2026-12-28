import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import { claudeTools, toAction } from "../../../src/agents/claude/index.ts";
import { buildPrompt, itemPrompt, planCheckPrompt, planPrompt, specPrompt, type Handoff } from "../../../src/features/gates/prompts.ts";
import fs from "node:fs";
import { EXPLAIN_NOTE, PLAN_ABILITIES, PLANNER_NOTE, renderDoc } from "../../../src/features/gates/index.ts";
import { openStore, type Ticket } from "../../../src/core/store.ts";
import { createTicket, isReview, makeLab, MODELS, PASS, setup, msg, result, PLAN, planCheck, planResult, SPEC, specResult, SPLIT, until, verdict } from "../../lab.ts";
import { KEEP_AS_ONE } from "../../../src/features/gates/prompts.ts";
import { approvalRoutes } from "../../../src/features/gates/routes.ts";
import { HttpError } from "../../../src/core/http.ts";
import { reviewPrompt } from "../../../src/features/review/prompts.ts";
import { REVIEW_ABILITIES } from "../../../src/features/review/index.ts";
import { decide } from "../../../src/core/permissions.ts";

/** A schema's property names, in any order. */
const keys = (o: object) => Object.keys(o).sort();

test("plan phase: read-only tools, and the final message becomes a plan waiting for review", async () => {
  const { store, runner, calls, statusIs } = setup(async function* () {
    yield msg({ type: "assistant", message: { content: [{ type: "text", text: PLAN }] }, session_id: "s-1" });
    yield msg({ type: "result", subtype: "success", result: PLAN, total_cost_usd: 0.01, num_turns: 3, session_id: "s-1" });
  }, "plan");
  const review = statusIs("plan_review");
  runner.enqueue("t-1", "plan it");
  await review;

  assert.deepEqual(calls[0].tools, ["Read", "Glob", "Grep"], "no Edit, Write or Bash while planning, and the planner decides: no questions");
  assert.ok(String(calls[0].systemPrompt).includes(PLANNER_NOTE));
  const items = store.listItems("t-1");
  const plan = items.find((i) => i.kind === "plan")!;
  assert.equal(plan.text, PLAN);
  assert.equal(plan.meta.state, "pending");
  assert.ok(!items.some((i) => i.kind === "result"), "no 'Completed.' card: the plan is the outcome");
  assert.equal(store.getTicket("t-1")!.costUsd, 0.01);
});

test("approving the plan starts the build in a new session, from the plan, on the build model", async () => {
  let runs = 0;
  const { store, runner, calls, prompts, statusIs } = setup(async function* () {
    runs++;
    yield msg({ type: "result", subtype: "success", result: runs === 1 ? PLAN : "Fixed.", total_cost_usd: 0.01 * runs, num_turns: 1, session_id: "s-1" });
  }, "plan");
  const review = statusIs("plan_review");
  runner.enqueue("t-1", "plan it");
  await review;

  const done = statusIs("done");
  assert.ok(runner.reviewPlan("t-1", true, "Keep it small."));
  await done;

  assert.equal(calls.length, 2);
  assert.deepEqual([calls[0].model, calls[0].effort], ["opus", "high"], "the plan on the plan model");
  assert.equal(calls[1].resume, undefined, "the build doesn't see the planning conversation");
  assert.deepEqual([calls[1].model, calls[1].effort], ["sonnet", "medium"], "the build on the build model");
  assert.match(prompts[1], /<request>\np\n<\/request>/, "no spec: the request instead");
  assert.ok(prompts[1].includes(`<plan>\n${PLAN}\n</plan>`), "the approved plan");
  assert.match(prompts[1], /Keep it small\./);
  assert.ok((calls[1].tools as string[]).includes("Edit"));
  const t = store.getTicket("t-1")!;
  assert.equal(t.phase, "build");
  assert.equal(t.costUsd, 0.03, "each session's cost is added: 0.01 planning + 0.02 building");
  assert.equal(store.listItems("t-1").find((i) => i.kind === "result")!.meta.model, "sonnet", "the card says which model ran");
  const plan = store.listItems("t-1").find((i) => i.kind === "plan")!;
  assert.equal(plan.meta.state, "approved");
  assert.equal(plan.meta.feedback, "Keep it small.");
  assert.equal(runner.reviewPlan("t-1", true, ""), false, "a plan can be reviewed only while it waits");
});

test("requesting changes re-runs planning with the feedback, still read-only", async () => {
  const seen: string[] = [];
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const calls: Options[] = [];
  const runner = makeLab({
    store, events, runCheck: async () => PASS,
    query: ({ prompt, options }) => {
      seen.push(prompt);
      calls.push(options);
      return (async function* () {
        yield msg({ type: "result", subtype: "success", result: PLAN, total_cost_usd: 0.01, num_turns: 1, session_id: "s-1" });
      })();
    },
  });
  createTicket(store, { phase: "plan", branch: "b", worktree: "/tmp/w" });
  const reviews = () => new Promise<void>((r) => events.once("ticket", function on(t: Ticket) { t.status === "plan_review" ? r() : events.once("ticket", on); }));
  let wait = reviews();
  runner.enqueue("t-1", "plan it");
  await wait;
  wait = reviews();
  assert.ok(runner.reviewPlan("t-1", false, "Also add a test."));
  await wait;

  assert.match(seen[1], /Also add a test\./);
  assert.deepEqual(calls[1].tools, ["Read", "Glob", "Grep"], "a revision after you send the plan back can't ask either");
  assert.equal(store.getTicket("t-1")!.phase, "plan");
  const plans = store.listItems("t-1").filter((i) => i.kind === "plan");
  assert.deepEqual(plans.map((p) => p.meta.state), ["changes_requested", "pending"], "the old plan keeps its verdict, the new one waits");
});

test("cancelling while a plan waits closes the plan", async () => {
  const { store, runner, statusIs } = setup(async function* () {
    yield msg({ type: "result", subtype: "success", result: PLAN, total_cost_usd: 0.01, num_turns: 1, session_id: "s-1" });
  }, "plan");
  const review = statusIs("plan_review");
  runner.enqueue("t-1", "plan it");
  await review;
  assert.ok(runner.cancel("t-1"));
  assert.equal(store.getTicket("t-1")!.status, "cancelled");
  assert.equal(store.listItems("t-1").find((i) => i.kind === "plan")!.meta.state, "cancelled");
});

// ---- step 03: the plan agrees on a check command; checks run after the build; failures loop back ----

test("planning returns structured output: the plan and a proposed check command", async () => {
  const { store, runner, calls, statusIs } = setup(async function* () {
    yield msg({ type: "assistant", message: { content: [{ type: "tool_use", name: "StructuredOutput", input: {} }] }, session_id: "s-1" });
    yield planResult("  npm test  ");
  }, "plan");
  const review = statusIs("plan_review");
  runner.enqueue("t-1", "plan it");
  await review;

  assert.equal((calls[0].outputFormat as { type: string }).type, "json_schema");
  const items = store.listItems("t-1");
  const plan = items.find((i) => i.kind === "plan")!;
  assert.equal(plan.text, PLAN, "from structured_output, not the raw result string");
  assert.equal(plan.meta.checkCommand, "npm test");
  assert.ok(!items.some((i) => i.kind === "tool"), "the StructuredOutput call is the plan card, not a tool card");
});

test("approving saves the command as edited; the build is checked and passes", async () => {
  let runs = 0;
  const { store, runner, calls, prompts, checkCalls, statusIs } = setup(async function* () {
    runs++;
    yield runs === 1 ? planResult("npm test") : result(0.02);
  }, "plan", { checks: [PASS] });
  const review = statusIs("plan_review");
  runner.enqueue("t-1", "plan it");
  await review;

  const done = statusIs("done");
  assert.ok(runner.reviewPlan("t-1", true, "", "npm test -- --runInBand"));
  await done;

  assert.equal(calls[1].outputFormat, undefined, "only planning returns structured output");
  assert.match(prompts[1], /npm test -- --runInBand/, "the build run knows which checks will run");
  assert.deepEqual(checkCalls, [{ command: "npm test -- --runInBand", worktree: "/tmp/wt-t-1" }]);
  assert.equal(runner.view(store.getTicket("t-1")!).checkCommand, "npm test -- --runInBand");
  const items = store.listItems("t-1");
  assert.equal(items.find((i) => i.kind === "plan")!.meta.checkCommand, "npm test -- --runInBand");
  const check = items.find((i) => i.kind === "check")!;
  assert.equal(check.meta.passed, true);
  assert.equal(check.text, "all green");
});

test("approving without a command field keeps the proposed one; an empty one turns checks off", async () => {
  for (const [edited, expected] of [[undefined, "npm test"], ["", ""]] as const) {
    let runs = 0;
    const { store, runner, checkCalls, statusIs } = setup(async function* () {
      runs++;
      yield runs === 1 ? planResult("npm test") : result(0.02);
    }, "plan");
    const review = statusIs("plan_review");
    runner.enqueue("t-1", "plan it");
    await review;
    const done = statusIs("done");
    runner.reviewPlan("t-1", true, "", edited);
    await done;
    assert.equal(runner.view(store.getTicket("t-1")!).checkCommand, expected);
    assert.equal(checkCalls.length, expected ? 1 : 0);
  }
});

test("spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you", async () => {
  let runs = 0;
  const { store, runner, calls, prompts, recorded, statusIs } = setup(async function* () {
    runs++;
    if (runs <= 2) yield specResult(runs === 1 ? SPEC : `${SPEC}\nAC2: add(-1, 1) is 0.`);
    else if (runs === 3) yield planResult("node --test");
    else if (runs === 4) yield planCheck(true);
    else yield result(0.02);
  }, "spec");

  let review = statusIs("spec_review");
  runner.enqueue("t-1", "spec it");
  await review;
  assert.ok(!String(calls[0].systemPrompt ?? "").includes(EXPLAIN_NOTE), "the spec can't edit or run anything: nothing of it waits for approval");
  assert.deepEqual(calls[0].tools, claudeTools(PLAN_ABILITIES), "the spec run is read-only");
  assert.deepEqual(keys((calls[0].outputFormat as any).schema.properties), ["spec", "split"]);
  assert.equal(runner.reviewPlan("t-1", true, ""), false, "no plan to approve yet");

  review = statusIs("spec_review");
  assert.equal(runner.reviewSpec("t-1", false, "Cover negatives too."), true);
  await review;
  assert.match(prompts[1], /changes to the spec:\n\nCover negatives too\.[\s\S]*revised spec,/);
  assert.equal(calls[1].resume, "s-1");

  const done = statusIs("done");
  runner.reviewSpec("t-1", true, "Keep it small.");
  await done;
  assert.ok(prompts[2].includes("Keep it small."), "the planner gets your note on the spec");
  assert.deepEqual(keys((calls[2].outputFormat as any).schema.properties), ["blocker", "checkCommand", "ciOnly", "plan", "tasks"]);
  assert.equal(calls[2].resume, "s-1", "the planner sees the spec conversation");
  assert.match(prompts[2], /## Decided without you/);
  assert.match(prompts[2], /Nobody will answer questions while you plan/);
  assert.doesNotMatch(prompts[2], /AskUserQuestion/);
  assert.ok(!(calls[2].tools as string[]).includes("AskUserQuestion"), "the planner decides: no questions");
  // The plan check: a fresh, read-only reader of the approved spec and the plan.
  assert.deepEqual(calls[3].tools, ["Read", "Glob", "Grep"]);
  assert.equal(calls[3].resume, undefined);
  assert.match(prompts[3], /<spec>\n[\s\S]*AC2[\s\S]*<note>\nKeep it small\.\n<\/note>[\s\S]*<plan>/, "the check holds the plan to your note too");
  assert.equal(store.listItems("t-1").findLast((i) => i.kind === "plan")!.meta.state, "approved");
  await new Promise((r) => setImmediate(r));
  const specs = store.listItems("t-1").filter((i) => i.kind === "spec");
  assert.deepEqual(specs.map((s) => s.meta.state), ["changes_requested", "approved"]);
  assert.equal(specs[0].meta.feedback, "Cover negatives too.");
  const runsOf = (phase: string) => store.listItems("t-1").filter((i) => i.kind === "run" && i.meta.phase === phase);
  assert.deepEqual(runsOf("spec").map((i) => i.meta.fixKind), [null, "revision"], "the revision is a fix round, the first run is not");
  assert.equal(runsOf("plan")[0].meta.fixKind, null);
  assert.equal(store.getTicket("t-1")!.phase, "build");
  assert.deepEqual(recorded, ["spec approved", "plan approved", "done"]);
  assert.equal(calls[4].resume, undefined);
  assert.deepEqual(calls[4].tools, ["Read", "Glob", "Grep", "Edit", "Write", "Bash"], "the build can't ask: it decides and names it");
  assert.match(prompts[4], /<spec>\n[\s\S]*AC2: add\(-1, 1\) is 0\.\n<\/spec>/, "the build gets the approved (revised) spec");
  assert.match(prompts[4], /Decided without you/);
  assert.doesNotMatch(prompts[4], /<request>/);
});

test("a plan check that finds a gap, or returns no verdict, hands the plan to you", async () => {
  for (const check of [planCheck(false), result(0.02)]) {
    let runs = 0;
    const { store, runner, statusIs } = setup(async function* () {
      runs++;
      if (runs === 1) yield specResult(SPEC);
      else if (runs === 2) yield planResult("node --test");
      else if (runs === 3) yield check;
      else yield result(0.02);
    }, "spec");
    let review: Promise<unknown> = statusIs("spec_review");
    runner.enqueue("t-1", "spec it");
    await review;
    review = statusIs("plan_review");
    runner.reviewSpec("t-1", true, "");
    await review;
    await new Promise((r) => setImmediate(r));
    assert.equal(runs, 3, "no build yet");
    assert.equal(store.listItems("t-1").findLast((i) => i.kind === "plan")!.meta.state, "pending");
    const done = statusIs("done");
    assert.ok(runner.reviewPlan("t-1", true, ""), "you can approve it");
    await done;
  }
});

test("cancelling a spec waiting for review", async () => {
  const { store, runner, statusIs } = setup(async function* () {
    yield specResult(SPEC);
  }, "spec");
  const review = statusIs("spec_review");
  runner.enqueue("t-1", "spec it");
  await review;
  assert.equal(runner.cancel("t-1"), true);
  assert.equal(store.getTicket("t-1")!.status, "cancelled");
  assert.equal(store.listItems("t-1").find((i) => i.kind === "spec")!.meta.state, "cancelled");
});

// ---- a ticket too big for one: the spec proposes a split ----

test("a proposed split stops the ticket for you, on auto-approve too; a split of fewer than two parts is no split", async () => {
  for (const autoApprove of [false, true]) {
    let runs = 0;
    const { store, runner, calls, statusIs } = setup(async function* () {
      runs++;
      yield specResult(SPEC, SPLIT);
    }, "spec", { autoApprove });
    const review = statusIs("split_review");
    runner.enqueue("t-1", "spec it");
    await review;
    await new Promise((r) => setImmediate(r));
    assert.equal(runs, 1, `nothing runs until you answer (autoApprove: ${autoApprove})`);
    assert.deepEqual(keys((calls[0].outputFormat as any).schema.properties), ["spec", "split"]);
    const spec = store.listItems("t-1").findLast((i) => i.kind === "spec")!;
    assert.deepEqual(spec.meta.split, SPLIT);
    assert.equal(spec.meta.state, "pending");
    assert.deepEqual(runner.view(store.getTicket("t-1")!).summary, { line: "it looks too big: the spec proposes 3 tickets", action: "Review split" });
    assert.equal(runner.reviewSpec("t-1", true, ""), false, "the spec can't be approved before the split is answered");
  }
  for (const split of [{ reason: "", keep: 0, parts: [] }, { reason: "x", keep: 0, parts: [SPLIT.parts[0]] }, undefined]) {
    const { store, runner, statusIs } = setup(async function* () { yield specResult(SPEC, split); }, "spec");
    const review = statusIs("spec_review");
    runner.enqueue("t-1", "spec it");
    await review;
    assert.equal(store.listItems("t-1").findLast((i) => i.kind === "spec")!.meta.split, undefined, "no split proposed: the spec waits as usual");
  }
});

test("Split with no GitHub issue: the other parts start as lab tickets, the ticket narrows to its part, and its spec waits for you", async () => {
  let runs = 0;
  const started: Record<string, unknown>[] = [];
  const start = async (body: Record<string, unknown>) => {
    started.push(body);
    return { id: `t-new-${started.length}` } as Ticket;
  };
  const { store, runner, calls, statusIs } = setup(async function* () {
    runs++;
    if (runs === 1) yield specResult(SPEC, SPLIT);
    else yield planResult("npm test");
  }, "spec", { start });
  let review: Promise<unknown> = statusIs("split_review");
  runner.enqueue("t-1", "spec it");
  await review;
  review = statusIs("spec_review");
  assert.equal(await runner.reviewSplit("t-1", true), true);
  await review;
  assert.equal(runs, 1, "no new spec run: the spec was written for the kept part");
  assert.deepEqual(started.map((b) => [b.repo, b.title, b.autoApprove]), [["/tmp/repo", "Bot --avoid-endings flag", false], ["/tmp/repo", "Store packing", false]]);
  assert.deepEqual(started.map((b) => b.plannerDecides), [true, true]);
  assert.match(String(started[0].prompt), /^The flag\.\n\nAC1: the bot avoids endings\.\n\n\(Split from ticket t-1: t\.\)$/);
  assert.match(String(started[1].prompt), /\(Split from ticket t-1: t\. It builds on that ticket's work, "Narration tool", which has to be merged first\.\)$/);
  const t = store.getTicket("t-1")!;
  assert.equal(t.title, "Narration tool");
  assert.match(t.prompt, /^The tool\.[\s\S]*- Bot --avoid-endings flag: ticket t-new-1\n- Store packing: ticket t-new-2[\s\S]*original request, for context only:\n\np$/);
  const spec = store.listItems("t-1").findLast((i) => i.kind === "spec")!;
  assert.equal(spec.meta.state, "pending");
  assert.equal((spec.meta.split as any).decision, "split");
  assert.equal(await runner.reviewSplit("t-1", true), false, "answered once");
  review = statusIs("plan_review");
  assert.ok(runner.reviewSpec("t-1", true, ""), "the ticket goes on");
  await review;
  assert.ok((calls[1].outputFormat as any).schema.properties.plan, "the plan ran next");
});

test("a split part keeps its parent's Planner decides off", async () => {
  let runs = 0;
  const started: Record<string, unknown>[] = [];
  const start = async (body: Record<string, unknown>) => {
    started.push(body);
    return { id: `t-new-${started.length}` } as Ticket;
  };
  const { runner, statusIs } = setup(async function* () {
    runs++;
    if (runs === 1) yield specResult(SPEC, SPLIT);
    else yield planResult("npm test");
  }, "spec", { start, plannerAsks: true });
  let review: Promise<unknown> = statusIs("split_review");
  runner.enqueue("t-1", "spec it");
  await review;
  review = statusIs("spec_review");
  assert.equal(await runner.reviewSplit("t-1", true), true);
  await review;
  assert.equal(started.length, 2);
  assert.ok(started.every((b) => b.plannerDecides === false));
});

test("Keep as one: the spec is written again for the whole request, and a split it proposes again is not asked twice", async () => {
  let runs = 0;
  const started: unknown[] = [];
  const { store, runner, prompts, calls, statusIs } = setup(async function* () {
    runs++;
    yield specResult(SPEC, SPLIT);
  }, "spec", { start: async (b) => (started.push(b), { id: "x" } as Ticket) });
  let review: Promise<unknown> = statusIs("split_review");
  runner.enqueue("t-1", "spec it");
  await review;
  review = statusIs("spec_review");
  assert.equal(await runner.reviewSplit("t-1", false), true);
  await review;
  assert.equal(runs, 2);
  assert.ok(prompts[1].includes(KEEP_AS_ONE));
  assert.equal(calls[1].resume, "s-1");
  const specs = store.listItems("t-1").filter((i) => i.kind === "spec");
  assert.deepEqual(specs.map((s) => s.meta.state), ["changes_requested", "pending"]);
  assert.equal((specs[0].meta.split as any).decision, "keep");
  assert.equal(specs[1].meta.split, undefined);
  assert.equal(store.getTicket("t-1")!.title, "t", "the ticket is unchanged");
  assert.deepEqual(started, [], "no tickets started");
});

// ---- review (step 04) ----

test("a plan you sent back comes back to you, not to the plan check", async () => {
  let runs = 0;
  const { store, runner, statusIs } = setup(async function* () {
    runs++;
    if (runs === 1) yield specResult(SPEC);
    else if (runs === 2 || runs === 4) yield planResult("node --test");
    else if (runs === 3) yield planCheck(false);
    else yield result(0.02);
  }, "spec");
  let review: Promise<unknown> = statusIs("spec_review");
  runner.enqueue("t-1", "spec it");
  await review;
  review = statusIs("plan_review");
  runner.reviewSpec("t-1", true, "");
  await review; // the check handed it to you
  review = statusIs("plan_review");
  assert.ok(runner.reviewPlan("t-1", false, "Test negatives."));
  await review;
  await new Promise((r) => setImmediate(r));
  assert.equal(runs, 4, "the revised plan was not checked");
  assert.deepEqual(store.listItems("t-1").filter((i) => i.kind === "plan").map((p) => p.meta.state), ["changes_requested", "pending"]);
});

test("a blocked plan skips the plan check and waits for you, on auto-approve too; it can't be approved, only sent back", async () => {
  const BLOCKER = "The Kotlin code isn't on this branch: it lives on claude/kotlin-dnd.";
  for (const autoApprove of [false, true]) {
    let runs = 0;
    const { store, runner, prompts, statusIs } = setup(async function* () {
      runs++;
      if (runs === 1) yield specResult(SPEC);
      else if (runs === 2) yield planResult("npm test", [], `  ${BLOCKER}  `);
      else yield planResult("npm test");
    }, "spec", { autoApprove });
    let review: Promise<unknown> = statusIs(autoApprove ? "plan_review" : "spec_review");
    runner.enqueue("t-1", "spec it");
    await review;
    if (!autoApprove) {
      review = statusIs("plan_review");
      runner.reviewSpec("t-1", true, "");
      await review;
    }
    await new Promise((r) => setImmediate(r));
    assert.equal(runs, 2, `no plan check and no build (autoApprove: ${autoApprove})`);
    const plan = store.listItems("t-1").findLast((i) => i.kind === "plan")!;
    assert.deepEqual([plan.meta.state, plan.meta.blocker], ["pending", BLOCKER]);
    assert.ok(plan.text.startsWith(`## Blocked\n\n${BLOCKER}\n\n${PLAN}`), "plan.md and the card say why first");
    assert.deepEqual(runner.view(store.getTicket("t-1")!).summary, { line: "the plan says it's blocked", action: "See why" });
    assert.equal(runner.reviewPlan("t-1", true, ""), false, "a blocked plan is never built");
    assert.equal(store.getTicket("t-1")!.status, "plan_review");
    if (autoApprove) continue; // what comes after sending back is the same with or without it
    review = statusIs("plan_review");
    assert.ok(runner.reviewPlan("t-1", false, "It's on claude/kotlin-dnd now."), "sending it back plans again");
    await review;
    assert.match(prompts.at(-1)!, /It's on claude\/kotlin-dnd now\./);
    assert.equal(store.listItems("t-1").findLast((i) => i.kind === "plan")!.meta.blocker, "", "the new plan isn't blocked");
  }
});

test("spec_review summary counts the spec's acceptance criteria", () => {
  const store = openStore(":memory:");
  const lab = makeLab({ store });
  const base = { repo: "/r", title: "t", prompt: "p", models: MODELS, phase: "spec", branch: "b", worktree: "w", sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 };
  createTicket(store, { ...base, id: "a", status: "spec_review" });
  const spec = "## Acceptance criteria\n" + Array.from({ length: 9 }, (_, i) => `- AC${i + 1}. Given x, then y.`).join("\n");
  store.saveItem({ id: "s", ticketId: "a", kind: "spec", text: spec, meta: {}, ts: 1 });
  assert.deepEqual(lab.view(store.getTicket("a")!).summary, { line: "the spec is ready: 9 acceptance criteria", action: "Approve spec" });
});

// ---- features add to the plan: the visual check's part ----

const VISUAL_OUT = { type: "object", properties: { skip: { type: "string" } }, required: ["skip"] };
const extraFeature = () => ({
  name: "x",
  planOutput: { key: "visual", schema: VISUAL_OUT, instructions: "VISUAL-INSTRUCTIONS", render: (v: unknown) => `## Visual check\n\nskip: ${(v as { skip: string }).skip}` },
});

test("plan schema and prompt include feature outputs", async () => {
  const store = openStore(":memory:");
  const calls: Options[] = [];
  const prompts: string[] = [];
  const lab = makeLab({ store, query: ({ prompt, options }) => { calls.push(options); prompts.push(prompt); return (async function* () {})(); }, more: [extraFeature] });
  assert.equal(lab.core.planOutputs().length, 2, "the checks feature's CI-only list, and this one");
  createTicket(store, { repo: "/r", phase: "plan", branch: "b", worktree: "/tmp/wt" });
  lab.enqueue("t-1", "plan it");
  await until(() => calls.length, "the plan run");
  const schema = (calls[0].outputFormat as any).schema;
  assert.deepEqual(keys(schema.properties), ["blocker", "checkCommand", "ciOnly", "plan", "tasks", "visual"]);
  assert.deepEqual([...schema.required].sort(), keys(schema.properties), "each one required");
  const { planPrompt } = await import("../../../src/features/gates/prompts.ts");
  assert.ok(planPrompt("task", lab.core.planOutputs()).includes("VISUAL-INSTRUCTIONS"));
  assert.ok(!planPrompt("task").includes("VISUAL-INSTRUCTIONS"));
});

test("the plan text includes the rendered visual check", async () => {
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const lab = makeLab({
    store, events, more: [extraFeature],
    query: () => (async function* () {
      yield msg({ type: "result", subtype: "success", result: "{json}", structured_output: { plan: PLAN, checkCommand: "", visual: { skip: "no UI" } }, total_cost_usd: 0.01, num_turns: 1, session_id: "s-1" });
    })(),
  });
  createTicket(store, { repo: "/r", phase: "plan", branch: "b", worktree: "/tmp/wt" });
  const review = new Promise<void>((resolve) => events.on("ticket", (t: Ticket) => t.status === "plan_review" && resolve()));
  lab.enqueue("t-1", "plan it");
  await review;
  const plan = store.listItems("t-1").find((i) => i.kind === "plan")!;
  assert.equal(plan.text, `${PLAN}\n\n## Visual check\n\nskip: no UI`);
  assert.deepEqual(plan.meta.visual, { skip: "no UI" });
});

test("parseTasks keeps each item's tests", async () => {
  const tasks = [
    { n: 1, title: "A", does: "d", criteria: [], checkCommand: "c", tests: [" a ", "", 5] },
    { n: 2, title: "B", does: "d", criteria: [], checkCommand: "c" },
  ];
  const { store, runner, statusIs } = setup(async function* () {
    yield planResult("full", tasks);
  }, "plan");
  const review = statusIs("plan_review");
  runner.enqueue("t-1", "plan it");
  await review;
  const plan = store.listItems("t-1").find((i) => i.kind === "plan")!;
  const kept = plan.meta.tasks as { tests: string[] }[];
  assert.deepEqual(kept[0].tests, ["a"]);
  assert.deepEqual(kept[1].tests, []);
  const md = renderDoc(store.getTicket("t-1")!, store.listItems("t-1"), "plan")!;
  assert.match(md, / Tests: a\./);
});

test("plan output stores the task list and plan.md shows it; the check prompt lists tasks from three items", async () => {
  const tasks = [1, 2, 3].map((n) => ({ n, title: `Step ${n}`, does: "does it", criteria: n === 3 ? [] : [`AC${n}`], checkCommand: n === 2 ? "" : `check ${n}`, tests: [] }));
  const { store, runner, prompts, statusIs } = setup(async function* () {
    yield planResult("full", tasks);
  }, "plan");
  const review = statusIs("plan_review");
  runner.enqueue("t-1", "plan it");
  await review;
  const plan = store.listItems("t-1").find((i) => i.kind === "plan")!;
  assert.equal((plan.meta.tasks as unknown[]).length, 3);
  const md = renderDoc(store.getTicket("t-1")!, store.listItems("t-1"), "plan")!;
  assert.match(md, /## Task list\n\n1\. \*\*Step 1\*\*: does it \(AC1\) Check: `check 1`/);
  assert.match(md, /Check: none/);
  const p = planCheckPrompt("spec", "", "plan", "full", tasks);
  assert.match(p, /<tasks>/);
  assert.match(p, /no item lists/);
  assert.match(p, /every step that acts outside the worktree: pushing a branch/, "a push or CI dispatch is held for the person before the build");
  assert.ok(!planCheckPrompt("spec", "", "plan", "full", tasks.slice(0, 2)).includes("<tasks>"), "fewer than three items: no list checks");
  assert.equal(prompts.length, 1);
});

test("approving over the cap runs the next phase", async () => {
  let runs = 0;
  const { runner, statusIs } = setup(async function* () {
    runs++;
    yield runs === 1 ? specResult(SPEC) : planResult("node --test");
  }, "spec", { costUsd: 50, maxTicketUsd: 10 });
  const review = statusIs("spec_review");
  runner.enqueue("t-1", "spec it", { byYou: true });
  await review;
  assert.ok(runner.reviewSpec("t-1", true, ""));
  await until(() => runs === 2, "the plan run");
});

// ---- the CI-only list ----

const CI_STEP = { step: "npm test", where: "test.yml / test (windows-latest)", triggers: ["nightly"], reason: "different OS", why: "Windows runner" };
const CI_OUT = { found: true, steps: [CI_STEP] };

test("planCheckPrompt appends each plan output's check instructions", () => {
  const p = planCheckPrompt(SPEC, "", "the plan", "npm test", [], [{ checkInstructions: "CI RULES" }, {}]);
  assert.equal(p.split("CI RULES").length - 1, 1);
  assert.ok(!planCheckPrompt(SPEC, "", "the plan", "npm test").includes("CI RULES"));
});

test("the plan's CI-only list is shown in the plan text, kept in meta, and passed to the plan check", async () => {
  let runs = 0;
  const { store, runner, prompts, statusIs } = setup(async function* () {
    runs++;
    if (runs === 1) yield specResult(SPEC);
    else if (runs === 2) yield msg({ type: "result", subtype: "success", result: "{json}", structured_output: { plan: PLAN, checkCommand: "npm test", tasks: [], ciOnly: CI_OUT }, total_cost_usd: 0.01, num_turns: 1, session_id: "s-1" });
    else if (runs === 3) yield planCheck(true);
    else yield result(0.02);
  }, "spec");
  const review = statusIs("spec_review");
  runner.enqueue("t-1", "spec it");
  await review;
  const done = statusIs("done");
  runner.reviewSpec("t-1", true, "");
  await done;
  const plan = store.listItems("t-1").findLast((i) => i.kind === "plan")!;
  assert.match(plan.text, /### CI only/);
  assert.match(plan.text, /windows-latest/);
  assert.deepEqual(plan.meta.ciOnly, CI_OUT);
  assert.match(prompts[2], /CI only/);
  assert.match(prompts[2], /neither/);
});

test("editing the check command at approval keeps the CI-only list", async () => {
  let runs = 0;
  const { store, runner, statusIs } = setup(async function* () {
    runs++;
    yield runs === 1
      ? msg({ type: "result", subtype: "success", result: "{json}", structured_output: { plan: PLAN, checkCommand: "npm test", tasks: [], ciOnly: CI_OUT }, total_cost_usd: 0.01, num_turns: 1, session_id: "s-1" })
      : result(0.02);
  }, "plan");
  const review = statusIs("plan_review");
  runner.enqueue("t-1", "plan it");
  await review;
  const done = statusIs("done");
  assert.ok(runner.reviewPlan("t-1", true, "", "npx tsc"));
  await done;
  const plan = store.listItems("t-1").findLast((i) => i.kind === "plan")!;
  assert.equal(plan.meta.state, "approved");
  assert.deepEqual(plan.meta.ciOnly, CI_OUT);
  assert.equal(plan.meta.checkCommand, "npx tsc");
});

test("ticket 1a22, a34c: the spec never makes closing the issue a criterion, a request listing several things is a split, and the plan check flags a step that closes an issue", () => {
  const spec = specPrompt("Fix it");
  assert.match(spec, /never closing the linked issue/);
  assert.match(spec, /several things[\s\S]*propose a split/);
  assert.doesNotMatch(spec, /When in doubt, keep it as one/);
  assert.match(planCheckPrompt("spec", "", "plan", "full", []), /closing an issue/);
});

test("who may ask: the spec always, the plan only with Planner decides off", async () => {
  for (const plannerAsks of [false, true]) {
    let runs = 0;
    const { runner, calls, statusIs } = setup(async function* () {
      runs++;
      if (runs === 1) yield specResult(SPEC);
      else if (runs === 2) yield planResult("node --test");
      else if (runs === 3) yield planCheck(true);
      else yield result(0.02);
    }, "spec", { plannerAsks });
    let review = statusIs("spec_review");
    runner.enqueue("t-1", "spec it");
    await review;
    const done = statusIs("done");
    runner.reviewSpec("t-1", true, "");
    await done;
    assert.ok((calls[0].tools as string[]).includes("AskUserQuestion"), "the spec asks whatever the setting says");
    assert.equal((calls[1].tools as string[]).includes("AskUserQuestion"), plannerAsks);
    assert.equal(String(calls[1].systemPrompt).includes(PLANNER_NOTE), !plannerAsks);
  }
});

test("the first plan without a spec decides unless Planner decides is off", () => {
  for (const plannerAsks of [false, true]) {
    const { store, runner } = setup(async function* () {}, "plan");
    const first = runner.begin({ ...store.getTicket("t-1")!, plannerAsks }, { prompt: "p", body: { specFirst: false } })!;
    assert.equal(first.phase, "plan");
    if (!plannerAsks) {
      assert.match(first.prompt, /Nobody will answer questions while you plan/);
      assert.match(first.prompt, /## Decided without you/);
      assert.doesNotMatch(first.prompt, /AskUserQuestion/);
    } else {
      assert.match(first.prompt, /ask with AskUserQuestion before planning/);
      assert.doesNotMatch(first.prompt, /## Decided without you/);
    }
  }
  assert.match(planPrompt("task"), /ask with AskUserQuestion before planning/);
});

test("a plan decision the check reports hands the plan to you, or back to the planner on auto-approve", async () => {
  for (const autoApprove of [false, true]) {
    let runs = 0;
    const { store, runner, prompts, statusIs } = setup(async function* (options) {
      runs++;
      const check = (options.outputFormat as any)?.schema?.properties?.criteria;
      if (runs === 1) yield specResult(SPEC);
      else if (check) yield planCheck(true, ["'add() returns a string' contradicts AC1"]);
      else if ((options.outputFormat as any)?.schema?.properties?.plan) yield planResult("node --test", [], "", `${PLAN}\n\n## Decided without you\n\n- add() returns a string.`);
      else yield result(0.02);
    }, "spec", { autoApprove });
    const specReview = statusIs("spec_review");
    const review = statusIs(autoApprove ? "done" : "plan_review");
    runner.enqueue("t-1", "spec it");
    if (!autoApprove) {
      await specReview;
      runner.reviewSpec("t-1", true, "");
    }
    await review;
    const items = store.listItems("t-1");
    const checkPrompt = prompts.find((p) => /You are checking an implementation plan/.test(p))!;
    assert.match(checkPrompt, /<plan>[\s\S]*- add\(\) returns a string\.[\s\S]*<\/plan>/);
    assert.match(checkPrompt, /Decided without you[\s\S]*contradicts the spec[\s\S]*note the human approved[\s\S]*should have settled/);
    if (autoApprove) assert.equal(items.find((i) => i.kind === "plancheck")!.meta.next, "revise");
    else {
      assert.equal(store.getTicket("t-1")!.status, "plan_review");
      assert.equal(items.findLast((i) => i.kind === "plan")!.meta.state, "pending");
      assert.ok(renderDoc(store.getTicket("t-1")!, items, "plan")!.includes("## Decided without you\n\n- add() returns a string."));
    }
  }
});

test("the step 09 note describes Planner decides", () => {
  const note = fs.readFileSync(new URL("../../../docs/design-notes/steps/09-autonomy.md", import.meta.url), "utf8");
  assert.doesNotMatch(note, /plan phase still has AskUserQuestion/);
  assert.match(note, /Planner decides/);
  assert.match(note, /on by default/);
  assert.match(note, /How this ticket runs/);
});

test("proof: the build and item prompts carry your post-spec decisions, as the review prompt does", () => {
  const h: Handoff = { spec: "AC1: add() adds.", request: "r", plan: "Change math.js.", tasks: [{ n: 1, title: "Fix add", does: "d", criteria: ["AC1"], checkCommand: "", tests: [] }], decisions: ["Use BigInt, not Number."] };
  assert.match(reviewPrompt(h, "+x", ""), /<decisions>[\s\S]*Use BigInt/, "the reviewer judges against it");
  assert.match(buildPrompt("", "npm test", h, "b"), /Use BigInt, not Number\./, "the build is never told");
  assert.match(itemPrompt(h, 1, "none", { continuing: false, note: "" }, "b"), /Use BigInt, not Number\./, "nor is an item run");
});

test("proof: EXPLAIN_NOTE goes only to phases that can edit or run commands, and doesn't claim every edit is approved", async () => {
  const { calls, runner, statusIs } = setup(async function* (o) {
    yield isReview(o) ? verdict([]) : result(0.01);
  }, "build", { checks: [PASS], review: { maxRounds: 1, diff: () => "+x" } });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  // Worktree edits never ask (core/permissions.ts decide): the note's "A person approves your file edits" is false for them.
  assert.equal(decide(toAction("Edit", { file_path: `${process.cwd()}/src/app.ts` }), process.cwd()), "allow");
  assert.doesNotMatch(EXPLAIN_NOTE, /approves your file edits/, "the note says a person approves every file edit");
  assert.deepEqual(calls[1].tools, claudeTools(REVIEW_ABILITIES), "the review is read-only");
  assert.ok(!String(calls[1].systemPrompt ?? "").includes(EXPLAIN_NOTE), "a read-only review is told to explain each Edit, Write or Bash it can't make");
});

test("the split route answers 400 to a non-boolean split and 502 when splitting fails", async () => {
  const core = { store: { getTicket: (id: string) => (id === "t-1" ? { id } : null) } } as never;
  const split = approvalRoutes(core, () => true, () => "", async () => { throw Object.assign(new Error("gh failed"), { stderr: "HTTP 502: Bad Gateway\n" }); })
    .find((r) => String(r.path).includes("split"))!;
  const call = async (body: unknown) => split.handle({ req: Readable.from([JSON.stringify(body)]), params: ["t-1"] } as never);
  await assert.rejects(call({ split: "yes" }), (e: unknown) => e instanceof HttpError && e.status === 400 && e.message === "split must be true or false");
  await assert.rejects(call({ split: true }), (e: unknown) => e instanceof HttpError && e.status === 502 && e.message === "Could not split the ticket: HTTP 502: Bad Gateway");
});

test("the plan prompt says a separate step writes the named tests first", () => {
  const p = planPrompt("x");
  assert.match(p, /separate test step writes the tests you name before the build/);
  assert.match(p, /its file, the case it covers and the acceptance criteria/);
});
