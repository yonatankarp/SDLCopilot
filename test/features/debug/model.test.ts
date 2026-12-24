import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore: browser module, plain JS
import { askGroups, buildTree, contextOf, costByPhase, filterCounts, matches, entryMatches, oneLine, outcome, timeSplit } from "../../../public/js/shared/runs.js";

const M = 60_000;
const STATUSES: Record<string, { column: string }> = {
  queued: { column: "Queued" }, running: { column: "Running" }, checking: { column: "Running" }, needs_input: { column: "Needs you" },
  pr_open: { column: "In review" }, merged: { column: "Done" },
};
let n = 0;
const item = (kind: string, ts: number, meta: Record<string, unknown> = {}, text = "") => ({ id: `i${++n}`, kind, ts, text, meta });
const run = (id: string, start: number, meta: Record<string, unknown> = {}) => ({ ...item("run", start + 100, { phase: "build", run: "build", tier: "balanced", effort: "high", model: "sonnet", startedAt: start, turns: 2, costUsd: 0.5, ...meta }), id });
const call = (id: string, ts: number, tool: string, input: Record<string, unknown> = {}, meta: Record<string, unknown> = {}) => item("tool", ts, { tool, input, toolUseId: id, ...meta }, tool);
const res = (id: string, ts: number, meta: Record<string, unknown> = {}, text = "ok") => item("tool_result", ts, { toolUseId: id, isError: false, ...meta }, text);

test("timeSplit: AC1 split", () => {
  const seq = [["running", 10], ["needs_input", 3], ["running", 5], ["checking", 2], ["pr_open", 20], ["merged", 0]] as const;
  let t = 0;
  const timeline = seq.map(([status, mins]) => { const e = { status, ts: t }; t += mins * M; return e; });
  const got = timeSplit(timeline, STATUSES, t + 99 * M);
  assert.equal(got.total, 40 * M);
  assert.deepEqual(got.rows.map((r: any) => [r.key, r.ms]), [["agent", 15 * M], ["lab", 2 * M], ["you", 3 * M], ["ci", 20 * M]]);
});

test("timeSplit: queued row shown when > 0, current status counts to now", () => {
  const got = timeSplit([{ status: "queued", ts: 0 }, { status: "running", ts: M }], STATUSES, 4 * M);
  assert.deepEqual(got.rows.map((r: any) => [r.key, r.ms]), [["agent", 3 * M], ["lab", 0], ["you", 0], ["ci", 0], ["queued", M]]);
});

test("costByPhase: AC2", () => {
  const got = costByPhase([run("a", 0, { phase: "spec", tier: "strong", model: "opus", costUsd: 0.4 }), run("b", 10, { costUsd: 0.5 }), run("c", 20, { costUsd: 0.6 })]);
  assert.deepEqual(got.rows.map((r: any) => [r.phase, r.models, r.runs]), [["spec", ["strong (high), opus"], 1], ["build", ["balanced (high), sonnet"], 2]]);
  assert.ok(Math.abs(got.total - 1.5) < 1e-9);
});

test("askGroups: AC3", () => {
  const flagged = (id: string, ts: number) => [call(id, ts, "Bash", { command: "sed" }, { runId: "r" }), res(id, ts + 1, { decision: "sandboxed (the SDK's check: sed edit)" })];
  const items = [run("r", 0), ...flagged("x", 5), ...flagged("y", 10), item("request", 15, { tool: "AskUserQuestion", state: "answered", input: {} }, "q?")];
  const tree = buildTree(items);
  assert.deepEqual(askGroups(tree.runs.flatMap((r: any) => r.calls)), [{ reason: "Sandboxed Bash the SDK flagged", count: 2 }, { reason: "The agent asked a question", count: 1 }]);
  assert.equal(filterCounts(tree).asks, 3);
});

test("filters: AC4", () => {
  const items: any[] = [];
  for (let r = 0; r < 5; r++) {
    items.push(run(`r${r}`, r * 1000, { endedAt: r * 1000 + 900 }));
    for (let c = 0; c < 3; c++) {
      const id = `c${r}${c}`;
      const bad = r < 2 && c < 2; // 4 errors in 2 runs
      items.push(call(id, r * 1000 + 10 + c, "Read", {}, { runId: `r${r}` }), res(id, r * 1000 + 20 + c, { isError: bad }, bad ? "boom\nmore" : "ok"));
    }
  }
  const tree = buildTree(items);
  assert.equal(filterCounts(tree).errors, 4);
  const hit = tree.entries.filter((e: any) => entryMatches("errors", e));
  assert.equal(hit.length, 2);
  assert.equal(hit.flatMap((e: any) => e.calls.filter((c: any) => matches("errors", c))).length, 4);
  assert.equal(tree.all.find((c: any) => c.error).error, "boom");
});

test("filters: AC5", () => {
  const tree = buildTree([run("r", 0), call("a", 5, "Read", {}, { runId: "r" }), res("a", 6)]);
  assert.equal(filterCounts(tree).skills, 0, "no Skill or Agent call: none");
  const used = buildTree([run("r", 0), call("a", 5, "Read", {}, { runId: "r" }), res("a", 6), call("s", 7, "Skill", { skill: "pdf" }, { runId: "r" }), res("s", 8), call("g", 9, "Agent", {}, { runId: "r" }), res("g", 10)]);
  assert.equal(filterCounts(used).skills, 2, "a Skill call and an Agent call count; the Read doesn't");
});

test("oneLine: AC6", () => {
  const cmd = ["cat > file <<'EOF'", ...Array.from({ length: 39 }, (_, i) => `line ${i}`)].join("\n");
  assert.equal(oneLine(cmd), "cat > file <<'EOF' … 39 lines");
  assert.equal(oneLine("x".repeat(500), 10), `${"x".repeat(10)}…`);
  assert.equal(oneLine("short"), "short");
});

test("outcome: AC7", () => {
  const items = [
    run("r", 0), item("review", 600, { blocking: 0 }),
    item("request", 6, { tool: "AskUserQuestion", state: "answered" }), item("request", 7, { tool: "AskUserQuestion", state: "answered" }),
    run("f", 1000, { subtype: "error_max_turns", errors: ["too long"] }),
    run("s", 2000), call("sk", 2005, "Skill", { skill: "pdf" }, { runId: "s" }),
    run("d", 3000),
  ];
  const outs = Object.fromEntries(buildTree(items).runs.map((r: any) => [r.id, r.outcome]));
  assert.deepEqual(outs, { r: "0 blocking · asked you 2×", f: "error_max_turns: too long", s: "pdf", d: "done" });
});

test("checkPasses: AC8", () => {
  const chk = (ts: number, exitCode: number) => item("check", ts, { command: "npm t", passed: exitCode === 0, exitCode, durationMs: 5 });
  const tree = buildTree([run("r", 0), chk(110, 0), chk(111, 1), chk(112, 0)]);
  assert.equal(tree.checkPasses.length, 1);
  assert.equal(tree.checkPasses[0].passed, false);
  assert.equal(filterCounts(tree).bash, 3);
});

test("contextOf: AC9", () => {
  const loaded = { files: [{ path: "CLAUDE.md", chars: 10 }], promptChars: 5, added: [] };
  const r = run("r", 0, { tools: ["Read", "Bash", "Grep"], skills: ["p:pdf", "p:other"], loaded, mcpServers: ["m"] });
  const tree = buildTree([r, call("a", 5, "Read", {}, { runId: "r" }), call("b", 6, "Bash", {}, { runId: "r" }), call("c", 7, "Bash", {}, { runId: "r" }), call("s", 8, "Skill", { skill: "p:pdf" }, { runId: "r" })]);
  const c = contextOf(tree.runs[0]);
  assert.deepEqual(c.usedTools, [{ name: "Read", count: 1 }, { name: "Bash", count: 2 }, { name: "Skill", count: 1 }]);
  assert.deepEqual(c.unusedTools, ["Grep"]);
  assert.deepEqual(c.usedSkills, [{ name: "p:pdf", count: 1 }]);
  assert.deepEqual(c.unusedSkills, ["p:other"]);
  assert.deepEqual(c.loaded, loaded);
  assert.equal(contextOf(buildTree([run("old", 0)]).runs[0]).loaded, null);
});

test("buildTree: AC10", () => {
  const items: any[] = [run("r", 0), call("ag", 5, "Agent", { description: "look around" }, { runId: "r", parentToolUseId: null })];
  for (let i = 0; i < 6; i++) items.push(call(`k${i}`, 6 + i, "Read", {}, { runId: "r", parentToolUseId: "ag" }), res(`k${i}`, 7 + i, { parentToolUseId: "ag" }));
  items.push(res("ag", 40, { agent: { durationMs: 900, tokens: 1234, toolCalls: 6 } }));
  const tree = buildTree(items);
  const agent = tree.runs[0].calls[0];
  assert.equal(tree.runs[0].calls.length, 1, "the subagent's calls are not the parent's");
  assert.equal(agent.children.length, 6);
  assert.deepEqual(agent.agent, { recorded: true, description: "look around", calls: 6, ms: 900, tokens: 1234 });
});

test("buildTree: AC12", () => {
  const items = [call("early", 1, "Read"), run("a", 100, { endedAt: 190 }), run("b", 200), call("x", 150, "Read"), res("x", 151), call("y", 250, "Bash")];
  const tree = buildTree(items);
  assert.deepEqual(tree.unattributed.map((c: any) => c.id), ["early"]);
  assert.deepEqual(tree.runs.map((r: any) => r.calls.map((c: any) => c.id)), [["x"], ["y"]]);
  // An Agent call from before subagent links were recorded has no parentToolUseId key at all.
  const old = buildTree([run("o", 0), call("ag", 5, "Agent", { description: "d" }), call("new", 6, "Agent", { description: "d" }, { parentToolUseId: null })]);
  assert.deepEqual(old.runs[0].calls.map((c: any) => c.agent.recorded), [false, true]);
});

test("costByPhase: counts failed runs per phase", () => {
  const got = costByPhase([run("a", 0, { subtype: "error_max_turns" }), run("b", 10, { subtype: "success" })]);
  assert.equal(got.rows[0].failed, 1);
  assert.equal(got.rows[0].runs, 2);
});

test("outcome names a stopped run's reason", () => {
  assert.equal(outcome({ meta: { subtype: "error_during_execution", stop: { reason: "ran `npm test` 3 times" } }, calls: [] }), "stopped: ran `npm test` 3 times");
});
