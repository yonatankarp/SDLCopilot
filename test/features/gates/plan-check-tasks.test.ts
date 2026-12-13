import { test } from "node:test";
import assert from "node:assert/strict";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import { msg, planResult, setup, SPEC } from "../../lab.ts";

const isCheck = (o: Options) => Boolean((o.outputFormat as any)?.schema?.properties?.criteria);
const verdictOf = (criteria: { id: string; covered: boolean }[], problems: string[]) =>
  msg({ type: "result", subtype: "success", result: "", structured_output: { summary: "Checked.", criteria: criteria.map((c) => ({ ...c, how: c.covered ? "item" : "no item" })), problems }, total_cost_usd: 0.02, num_turns: 1, session_id: "s-check" });

const five = (empty = 0) => [1, 2, 3, 4, 5].map((n) => ({ n, title: `Step ${n}`, does: "does", criteria: n <= 2 ? ["AC1"] : ["AC2"], checkCommand: n === empty ? "" : `check ${n}` }));

/** A ticket with an approved spec (AC1 to AC3) whose planner returns `tasks`; the plan checker answers `check`. */
async function planWith(tasks: unknown[], check: ReturnType<typeof verdictOf>) {
  const s = setup(async function* (o) {
    yield isCheck(o) ? check : planResult("full", tasks);
  }, "plan");
  s.store.saveItem({ id: "spec", ticketId: "t-1", kind: "spec", text: `${SPEC}\nAC2: b.\nAC3: c.`, meta: { state: "approved", feedback: "" }, ts: 1 });
  const rested = s.statusIs("plan_review");
  s.runner.enqueue("t-1", "plan it");
  await rested;
  await new Promise((r) => setTimeout(r, 30));
  return s;
}

test("AC3: a five-item plan where no item lists AC3: the check reports it uncovered and the plan waits for you", async () => {
  const s = await planWith(five(), verdictOf([{ id: "AC1", covered: true }, { id: "AC2", covered: true }, { id: "AC3", covered: false }], []));
  assert.equal(s.store.getTicket("t-1")!.status, "plan_review");
  const checked = s.store.listItems("t-1").find((i) => i.kind === "plancheck")!;
  assert.equal(checked.meta.passed, false);
  assert.match(checked.text, /✗ \*\*AC3\*\*/);
  assert.match(s.prompts[1], /<tasks>[\s\S]*Step 5[\s\S]*<\/tasks>/, "the checker was given the list");
  assert.match(s.prompts[1], /every acceptance criterion that no item lists/);
  assert.equal(s.calls.length, 2, "no build started");
  assert.equal(s.store.listItems("t-1").find((i) => i.kind === "plan")!.meta.state, "pending");
});

test("AC4: a five-item plan where item 2 has no check command: the problem names item 2 and the plan waits for you", async () => {
  const s = await planWith(five(2), verdictOf([{ id: "AC1", covered: true }, { id: "AC2", covered: true }, { id: "AC3", covered: true }], ["Item 2 (Step 2) has no check command."]));
  assert.equal(s.store.getTicket("t-1")!.status, "plan_review");
  const checked = s.store.listItems("t-1").find((i) => i.kind === "plancheck")!;
  assert.equal(checked.meta.passed, false);
  assert.match(checked.text, /Item 2 \(Step 2\) has no check command/);
  assert.match(s.prompts[1], /2\. \*\*Step 2\*\*: does \(AC1\) Check: none/, "the checker sees item 2 without a check");
  assert.equal(s.calls.length, 2, "no build started");
});
