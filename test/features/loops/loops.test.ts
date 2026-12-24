import { test } from "node:test";
import assert from "node:assert/strict";
import { until, msg, result, setup } from "../../lab.ts";
import { loopLimit, loops } from "../../../src/features/loops/index.ts";
import { normalizeOutput } from "../../../src/features/loops/watch.ts";

// The fake agent: tool calls as the SDK sends them (a tool_use, then its tool_result).
type Step = unknown[];
const FILE = "/tmp/wt-t-1/src/app.ts";
const pair = (id: string, name: string, input: unknown, content: string, isError: boolean, parent?: string): Step => [
  msg({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input }] }, parent_tool_use_id: parent ?? null, session_id: "s-1" }),
  msg({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content, is_error: isError }] }, parent_tool_use_id: parent ?? null, session_id: "s-1" }),
];
const bash = (id: string, cmd: string, output: string, exit: number, parent?: string) =>
  exit === 0 ? pair(id, "Bash", { command: cmd }, output, false, parent) : pair(id, "Bash", { command: cmd }, `Exit code ${exit}\n${output}`, true, parent);
const edit = (id: string, file: string, from: string, to: string, isError = false) =>
  pair(id, "Edit", { file_path: file, old_string: from, new_string: to }, isError ? "String not found" : "Edited.", isError);
const write = (id: string, file: string, content: string) => pair(id, "Write", { file_path: file, content }, "Written.", false);
const read = (id: string) => pair(id, "Read", { file_path: FILE }, "text", false);
const fail = (id: string, output = "1 failed") => bash(id, "npm test", output, 1);
const ids = (n: number) => Array.from({ length: n }, (_, i) => `c${i + 1}`);

/** A query that plays each step, and stops when interrupted (after `lag` more steps). One list of steps per run. */
function looping(runs: Step[][], lag = 0) {
  let n = 0;
  return ((_options: unknown) => {
    const steps = runs[Math.min(n, runs.length - 1)];
    const spent = 0.02 * ++n; // a resumed session's total_cost_usd counts the whole session
    let interrupted = false;
    const gen = (async function* () {
      yield msg({ type: "system", subtype: "init", session_id: "s-1" });
      let extra = lag;
      for (const step of steps) {
        if (interrupted && extra-- <= 0) break;
        yield* step;
        await new Promise((r) => setImmediate(r));
      }
      yield interrupted
        ? msg({ type: "result", subtype: "error_during_execution", errors: ["interrupted"], total_cost_usd: spent, num_turns: 1, session_id: "s-1" })
        : result(spent);
    })();
    return Object.assign(gen, { interrupt: async () => void (interrupted = true) });
  }) as never;
}

const END = ["done", "needs_decision", "failed", "cancelled"];
async function play(steps: Step[], o: { limit?: number; lag?: number; autoApprove?: boolean; settings?: { limit: number } } = {}) {
  const settings = o.settings ?? { limit: o.limit ?? 3 };
  const lab = setup(looping([steps], o.lag), "build", { checkCommand: "npm test", autoApprove: o.autoApprove, more: [loops(settings)] });
  lab.runner.enqueue("t-1", "p");
  await until(() => END.includes(lab.store.getTicket("t-1")!.status), "an end status");
  return { ...lab, settings, ...view(lab.store) };
}
const view = (store: ReturnType<typeof setup>["store"]) => ({
  status: () => store.getTicket("t-1")!.status as string,
  stopped: () => store.listItems("t-1").filter((i) => i.kind === "stopped"),
  results: () => store.listItems("t-1").filter((i) => i.kind === "tool_result"),
});

const CARD = "Stopped: ran `npm test` 3 times with the same failure (exit code 1). Reply to send it back to work with new directions, or cancel.";

test("three identical failures stop the run, naming the command and the count", async () => {
  const r = await play(ids(5).map((id) => fail(id)));
  assert.equal(r.status(), "needs_decision");
  assert.deepEqual(r.stopped().map((i) => i.text), [CARD]);
  assert.equal(r.results().length, 3);
  assert.equal(r.checkCalls.length, 0, "nothing after a success runs");
});

test("failures that differ only in timings count as the same", async () => {
  const outs = ["Duration 3.2s\n(12 ms) at 2026-12-24T10:00:01Z", "Duration 4.1s\n(15 ms) at 2026-12-24T10:00:07Z", "Duration 9s\n(1 ms) at 2026-12-24T11:30:00Z"];
  const r = await play(outs.map((o, i) => fail(`c${i}`, `${o}\n1 failed`)));
  assert.equal(r.status(), "needs_decision");
  assert.equal(r.stopped().length, 1);
});

test("normalizeOutput ignores durations and timestamps, not counts", () => {
  assert.equal(normalizeOutput("Duration 3.2s\n(12 ms)\n2026-12-24T10:00:01Z\n10:15:03 PM"), normalizeOutput("Duration 4.1s\n(15 ms)\n2026-12-24T10:00:07Z\n9:01:00 AM"));
  assert.notEqual(normalizeOutput("3 failed"), normalizeOutput("2 failed"));
  assert.equal(normalizeOutput("Exit code 1\nboom  \n"), "boom");
});

test("a failing command whose output changes is not stopped", async () => {
  const r = await play(["4", "3", "2", "1"].map((n, i) => fail(`c${i}`, `${n} failed`)));
  assert.equal(r.status(), "done");
  assert.equal(r.stopped().length, 0);
});

test("different exit codes, or a success, don't count", async () => {
  let r = await play([bash("c1", "npm test", "x", 1), bash("c2", "npm test", "x", 2), bash("c3", "npm test", "x", 1)]);
  assert.equal(r.status(), "done", "exits 1, 2, 1");
  assert.equal(r.stopped().length, 0);
  r = await play([fail("c1"), fail("c2"), bash("c3", "npm test", "1 failed", 0)]);
  assert.equal(r.status(), "done", "fail, fail, success");
  assert.equal(r.stopped().length, 0);
  r = await play([bash("c1", "npm test", "ok", 0), bash("c2", "npm test", "ok", 0), bash("c3", "npm test", "ok", 0)]);
  assert.equal(r.status(), "done", "successes never count");
  assert.equal(r.stopped().length, 0);
});

test("identical failures count across other calls", async () => {
  const r = await play([fail("c1"), read("c2"), fail("c3"), bash("c4", "ls", "a", 0), fail("c5")]);
  assert.equal(r.status(), "needs_decision");
  assert.equal(r.stopped().length, 1);
});

test("a subagent's failing calls count", async () => {
  const r = await play(ids(3).map((id) => bash(id, "npm test", "1 failed", 1, "agent-1")));
  assert.equal(r.status(), "needs_decision");
  assert.equal(r.stopped().length, 1);
});

const EDIT_CARD = "Stopped: undid the same change to `src/app.ts` 3 times. Reply to send it back to work, or cancel.";

test("undoing the same edit three times stops the run", async () => {
  const flips = [["A", "B"], ["B", "A"], ["A", "B"], ["B", "A"], ["A", "B"]];
  let r = await play(flips.map(([a, b], i) => edit(`c${i}`, FILE, a, b)));
  assert.equal(r.status(), "needs_decision");
  assert.equal(r.results().length, 4, "stops on the fourth edit");
  assert.deepEqual(r.stopped().map((i) => i.text), [EDIT_CARD]);
  r = await play([edit("c1", FILE, "A", "B"), edit("c2", FILE, "B", "C"), edit("c3", FILE, "C", "D")]);
  assert.equal(r.status(), "done", "A→B, B→C, C→D is progress");
  assert.equal(r.stopped().length, 0);
  r = await play([edit("c1", FILE, "A", "B"), edit("c2", FILE, "B", "A", true), edit("c3", FILE, "A", "B"), edit("c4", FILE, "B", "A", true), edit("c5", FILE, "A", "B"), edit("c6", FILE, "B", "A", true)]);
  assert.equal(r.status(), "done", "an edit that failed counts for nothing");
});

test("writing back earlier content three times stops the run", async () => {
  const r = await play(["X", "Y", "X", "Y", "X", "Y"].map((c, i) => write(`c${i}`, FILE, c)));
  assert.equal(r.status(), "needs_decision");
  assert.equal(r.results().length, 5, "stops on the fifth Write");
  assert.deepEqual(r.stopped().map((i) => i.text), [EDIT_CARD]);
});

test("a reply after a trip starts counting from zero", async () => {
  const lab = setup(looping([ids(5).map((id) => fail(id)), [fail("d1"), fail("d2")]]), "build", { checkCommand: "npm test", more: [loops({ limit: 3 })] });
  lab.runner.enqueue("t-1", "p");
  await until(() => lab.store.getTicket("t-1")!.status === "needs_decision", "the trip");
  lab.runner.enqueue("t-1", "try again", { resume: true, byYou: true });
  await until(() => lab.store.getTicket("t-1")!.status === "done", "the second run to end");
  assert.equal(view(lab.store).stopped().length, 1);
  assert.equal(Number(lab.store.getTicket("t-1")!.costUsd.toFixed(2)), 0.04, "the stopped run's cost counts");
});

test("auto-approve tickets stop the same way", async () => {
  const r = await play(ids(3).map((id) => fail(id)), { autoApprove: true });
  assert.equal(r.status(), "needs_decision");
  assert.deepEqual(r.stopped().map((i) => i.text), [CARD]);
});

test("the run's Debug record names the loop", async () => {
  let r = await play(ids(4).map((id) => fail(id)));
  let stop = r.store.listItems("t-1").find((i) => i.kind === "run")!.meta.stop as Record<string, unknown>;
  assert.deepEqual({ ...stop, reason: undefined }, { by: "loop breaker", loop: "command", command: "npm test", exitCode: 1, count: 3, limit: 3, toolUseIds: ["c1", "c2", "c3"], reason: undefined });
  r = await play(["A", "B", "A", "B"].map((c, i) => write(`c${i}`, FILE, c)).concat([write("c4", FILE, "A")]), { limit: 2 });
  stop = r.store.listItems("t-1").find((i) => i.kind === "run")!.meta.stop as Record<string, unknown>;
  assert.equal(stop.loop, "edit");
  assert.equal(stop.file, FILE);
  assert.equal(stop.count, 2);
  assert.equal(stop.limit, 2);
  assert.equal(stop.reason, "undid the same change to `src/app.ts` 2 times");
});

test("LOOP_LIMIT 0 turns it off", async () => {
  const flips = ["A", "B", "A", "B", "A", "B"].map((c, i) => write(`w${i}`, FILE, c));
  const r = await play([...ids(6).map((id) => fail(id)), ...flips], { limit: 0 });
  assert.equal(r.status(), "done");
  assert.equal(r.stopped().length, 0);
});

test("a changed limit applies to the next run", async () => {
  const settings = { limit: 3 };
  const lab = setup(looping([[fail("c1"), fail("c2")]]), "build", { checkCommand: "npm test", more: [loops(settings)] });
  lab.runner.enqueue("t-1", "p");
  await until(() => lab.store.getTicket("t-1")!.status === "done", "run 1");
  settings.limit = 2;
  lab.runner.enqueue("t-1", "again", { resume: true, byYou: true });
  await until(() => lab.store.getTicket("t-1")!.status === "needs_decision", "run 2 to trip");
});

test("loopLimit accepts 0 or a whole number of 2 or more, and names the setting", () => {
  for (const bad of ["1", "-2", "2.5", "abc", ""]) assert.throws(() => loopLimit(bad), /LOOP_LIMIT must be 0 \(off\) or a whole number of 2 or more/, bad);
  assert.deepEqual(["0", "2", "5"].map((v) => loopLimit(v)), [0, 2, 5]);
  assert.equal(loopLimit(undefined), 3);
});

test("only one trip per run", async () => {
  const r = await play(ids(5).map((id) => fail(id)), { lag: 2 });
  assert.equal(r.status(), "needs_decision");
  assert.equal(r.stopped().length, 1);
});
