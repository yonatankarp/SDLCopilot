import { test } from "node:test";
import assert from "node:assert/strict";
import type { Ticket } from "../../../src/core/store.ts";
import { AUTO_DENIED, AUTO_FIX_NOTE } from "../../../src/core/runner.ts";
import { AUTO_NOTE, AUTO_PLAN_REVISIONS, EXPLAIN_NOTE, renderDoc } from "../../../src/features/gates/index.ts";
import { msg, PASS, planCheck, planResult, result, setup, SPEC, specResult } from "../../lab.ts";

/** Every status the ticket passed through, in order. */
function statuses(events: import("node:events").EventEmitter): string[] {
  const seen: string[] = [];
  events.on("ticket", (t: Ticket) => seen.at(-1) !== t.status && seen.push(t.status));
  return seen;
}
const NEEDS_YOU = ["spec_review", "plan_review", "needs_input", "needs_decision", "cost_cap"];

test("auto-approve: spec → plan → plan check → build without ever waiting for you; the spec and plan can't ask", async () => {
  let runs = 0;
  const { store, events, runner, calls, recorded, statusIs } = setup(async function* () {
    runs++;
    if (runs === 1) yield specResult(SPEC);
    else if (runs === 2) yield planResult("node --test");
    else if (runs === 3) yield planCheck(true);
    else yield result(0.02);
  }, "spec", { autoApprove: true });
  const seen = statuses(events);
  const done = statusIs("done");
  runner.enqueue("t-1", "spec it");
  await done;

  assert.equal(runs, 4);
  assert.deepEqual(seen.filter((s) => NEEDS_YOU.includes(s)), [], "never Needs you: no notification, no issue label");
  for (const i of [0, 1]) {
    assert.ok(!(calls[i].tools as string[]).includes("AskUserQuestion"), "nobody answers: no questions");
    assert.ok(String(calls[i].systemPrompt).includes(AUTO_NOTE), "told to decide and list what it decided");
  }
  assert.ok(!String(calls[3].systemPrompt ?? "").includes(AUTO_NOTE), "the build already decides: no note");
  assert.ok(calls.every((c) => !String(c.systemPrompt ?? "").includes(EXPLAIN_NOTE)), "nobody approves its calls: no reasons asked for");
  const items = store.listItems("t-1");
  assert.equal(items.find((i) => i.kind === "spec")!.meta.state, "approved");
  assert.match(items.find((i) => i.kind === "auto")!.text, /Auto-approved the spec/);
  assert.ok(!items.some((i) => i.kind === "user" && /Approved the/.test(i.text)), "not shown as yours");
  await new Promise((r) => setImmediate(r)); // the milestone is recorded after the status
  assert.deepEqual(recorded, ["spec approved", "plan approved", "done"]);
});

test("auto-approve: a plan the check flags goes back to the planner, then is built anyway", async () => {
  let runs = 0;
  const { store, events, runner, calls, prompts, statusIs } = setup(async function* (options) {
    runs++;
    const check = (options.outputFormat as any)?.schema?.properties?.criteria;
    if (runs === 1) yield specResult(SPEC);
    else if (check) yield planCheck(false);
    else if ((options.outputFormat as any)?.schema?.properties?.plan) yield planResult("node --test");
    else yield result(0.02);
  }, "spec", { autoApprove: true });
  const seen = statuses(events);
  const done = statusIs("done");
  runner.enqueue("t-1", "spec it");
  await done;

  const items = store.listItems("t-1");
  const checks = items.filter((i) => i.kind === "plancheck" && !i.meta.approved);
  assert.equal(checks.length, AUTO_PLAN_REVISIONS + 1, "checked after each revision too");
  assert.deepEqual(checks.map((c) => c.meta.next), [...Array(AUTO_PLAN_REVISIONS).fill("revise"), "approve"]);
  const revisions = prompts.filter((p) => /A fresh reader checked the plan/.test(p));
  assert.equal(revisions.length, AUTO_PLAN_REVISIONS);
  assert.match(revisions[0], /changes to the plan[\s\S]*AC1/, "the planner hears what the check found");
  assert.equal(calls[prompts.indexOf(revisions[0])].resume, "s-1", "in the planner's session");
  assert.ok(!(calls[prompts.indexOf(revisions[0])].tools as string[]).includes("AskUserQuestion"), "a revision can't ask");
  const plans = items.filter((i) => i.kind === "plan");
  assert.deepEqual(plans.map((p) => p.meta.state), ["changes_requested", "changes_requested", "approved"]);
  assert.match(items.findLast((i) => i.kind === "auto")!.text, /after 2 revisions/);
  assert.deepEqual(seen.filter((s) => NEEDS_YOU.includes(s)), []);
  assert.match(renderDoc(store.getTicket("t-1")!, items, "plan")!, /## Plan check: problems remain, built anyway \(auto-approve\)/);
});

test("auto-approve: a plan check with no verdict, or no spec to check against, builds the plan", async () => {
  for (const [phase, check] of [["spec", result(0.02)], ["plan", null]] as const) {
    let runs = 0;
    const { store, events, runner, statusIs } = setup(async function* (options) {
      runs++;
      const props = (options.outputFormat as any)?.schema?.properties ?? {};
      if (props.spec) yield specResult(SPEC);
      else if (props.criteria) yield check!;
      else if (props.plan) yield planResult("node --test");
      else yield result(0.02);
    }, phase, { autoApprove: true });
    const seen = statuses(events);
    const done = statusIs("done");
    runner.enqueue("t-1", "go");
    await done;
    assert.deepEqual(seen.filter((s) => NEEDS_YOU.includes(s)), [], phase);
    assert.equal(store.listItems("t-1").findLast((i) => i.kind === "plan")!.meta.state, "approved");
  }
});

test("auto-approve: a call that would ask you is denied at once and kept on record; without it, it waits", async () => {
  for (const autoApprove of [true, false]) {
    let decision: any;
    const { store, events, runner, statusIs, nextRequest } = setup(async function* (options) {
      decision = await options.canUseTool!("Bash", { command: "curl example.com", dangerouslyDisableSandbox: true }, { signal: options.abortController!.signal } as any);
      yield result(0.02);
    }, "build", { autoApprove });
    const seen = statuses(events);
    const done = statusIs("done");
    if (!autoApprove) void nextRequest().then((r) => runner.answer(r.id, { allow: false }));
    runner.enqueue("t-1", "build");
    await done;
    const req = store.listItems("t-1").find((i) => i.kind === "request")!;
    if (autoApprove) {
      assert.equal(decision.behavior, "deny");
      assert.equal(decision.message, AUTO_DENIED);
      assert.deepEqual([req.meta.state, req.meta.auto], ["denied", true]);
      assert.ok(!seen.includes("needs_input"));
    } else {
      assert.ok(seen.includes("needs_input"), "an ordinary ticket asks you");
      assert.equal(req.meta.auto, undefined);
    }
  }
});

test("auto-approve is off unless the ticket was made with it", async () => {
  const { store, runner, statusIs } = setup(async function* () {
    yield specResult(SPEC);
  }, "spec");
  const review = statusIs("spec_review");
  runner.enqueue("t-1", "spec it");
  await review;
  assert.equal(store.getTicket("t-1")!.autoApprove, false);
});

test("auto-approve: a fix run that leaves something for you doesn't stop the ticket; the checks run again", async () => {
  let builds = 0;
  const FAIL = { exitCode: 1, output: "1 test failed", timedOut: false, durationMs: 5 };
  const { store, events, runner, prompts, checkCalls, statusIs } = setup(async function* () {
    yield ++builds === 1 ? result(0.01)
      : msg({ type: "result", subtype: "success", result: "Fixed it.\n\n## Needs you\n\n- Should negatives wrap?", total_cost_usd: 0.01, num_turns: 2, session_id: "s-1" });
  }, "build", { checkCommand: "npm test", checks: [FAIL, PASS], autoApprove: true });
  const seen = statuses(events);
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  assert.ok(prompts[1].endsWith(AUTO_FIX_NOTE), "the fix run is told nobody reads a Needs you section");
  assert.ok(!prompts[0].endsWith(AUTO_FIX_NOTE), "only fix runs");
  assert.ok(!seen.includes("needs_decision"));
  assert.equal(checkCalls.length, 2, "checked again after the fix");
  assert.match(store.listItems("t-1").findLast((i) => i.kind === "auto")!.text, /Auto-approve goes on/);
});

test("auto-approve with Planner decides off: neither the spec nor the plan can ask", async () => {
  let runs = 0;
  const { runner, calls, statusIs } = setup(async function* () {
    runs++;
    if (runs === 1) yield specResult(SPEC);
    else if (runs === 2) yield planResult("node --test");
    else if (runs === 3) yield planCheck(true);
    else yield result(0.02);
  }, "spec", { autoApprove: true, plannerAsks: true });
  const done = statusIs("done");
  runner.enqueue("t-1", "spec it");
  await done;
  for (const i of [0, 1]) assert.ok(!(calls[i].tools as string[]).includes("AskUserQuestion"));
});
