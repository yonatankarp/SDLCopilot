import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore: browser module, plain JS
import { askGroups, buildTree, costByPhase, timeSplit } from "../../../public/js/shared/runs.js";
// @ts-ignore: browser module, plain JS
import { aggregate, matchesFilter, phaseOutcomes, renderReportMarkdown, rowOf, statusRows, tierCells, tierTable, ticketReport } from "../../../public/js/shared/report.js";

const M = 60_000;
const STATUSES: Record<string, { column: string; label: string }> = {
  queued: { column: "Queued", label: "Queued" }, running: { column: "Running", label: "Running" },
  spec_review: { column: "Needs you", label: "Approve spec" }, plan_review: { column: "Needs you", label: "Approve plan" },
  needs_input: { column: "Needs you", label: "Answer needed" }, done: { column: "Done", label: "Done" },
  merged: { column: "Done", label: "Merged" },
};
let n = 0;
const item = (kind: string, ts: number, meta: Record<string, unknown> = {}, text = "") => ({ id: `i${++n}`, kind, ts, text, meta });
const run = (start: number, meta: Record<string, unknown> = {}) => item("run", start + 100, { phase: "build", run: "build", tier: "balanced", effort: "high", model: "sonnet", startedAt: start, turns: 2, costUsd: 0.4, ...meta });
const log = (seq: [string, number][], t0 = 0) => { let t = t0; return seq.map(([status, mins]) => { const e = { status, ts: t }; t += mins * M; return e; }); };
const ticket = (o: Record<string, unknown> = {}) => ({ id: "t-1", title: "Fix | add", repo: "/r/a", status: "done", createdAt: 0, costUsd: 0, ...o });
const AC2 = () => log([["queued", 1], ["running", 10], ["spec_review", 30], ["running", 5], ["done", 0]]);
const make = (o: { items?: any[]; timeline?: any[]; t?: Record<string, unknown>; now?: number } = {}) =>
  ticketReport({ ticket: ticket(o.t), items: o.items ?? [], timeline: o.timeline ?? AC2(), statuses: STATUSES, now: o.now ?? 200 * M });
const when = (ms: number) => `T${ms}`;

test("statusRows and split: AC2", () => {
  const rows = statusRows(AC2(), STATUSES, 200 * M);
  const by = Object.fromEntries(rows.map((r: any) => [r.status, r]));
  assert.deepEqual([by.running.ms, by.running.entries], [15 * M, 2]);
  assert.equal(by.spec_review.ms, 30 * M);
  assert.equal(by.queued.ms, M);
  assert.equal(by.done.counted, false);
  const split = make().split;
  assert.deepEqual(split.rows.map((r: any) => [r.key, r.ms]), [["agent", 15 * M], ["lab", 0], ["you", 30 * M], ["ci", 0], ["queued", M]]);
  assert.equal(split.total, 46 * M);
});

test("asks: AC3", () => {
  const asked = (id: string) => [item("tool", 5, { tool: "Bash", input: {}, toolUseId: id }, "Bash"), item("tool_result", 6, { toolUseId: id, decision: "asked you" })];
  const items = [run(0), ...asked("a"), ...asked("b"), item("request", 9, { tool: "AskUserQuestion", state: "answered", input: {} }, "q?")];
  const timeline = log([["spec_review", 1], ["needs_input", 1], ["spec_review", 1], ["needs_input", 1], ["plan_review", 1], ["needs_input", 1]]);
  const r = make({ items, timeline });
  assert.deepEqual(r.asks.tool, { total: 3, groups: [{ reason: "Not covered by SDLCopilot's rules", count: 2 }, { reason: "The agent asked a question", count: 1 }] });
  assert.deepEqual(r.asks.gates, { total: 3, groups: [{ reason: "Approve spec", count: 2 }, { reason: "Approve plan", count: 1 }] });
  assert.equal(r.asks.total, 6);
});

test("phases: AC4", () => {
  const items = [run(0, { phase: "spec", costUsd: 0.2 }), run(10, { phase: "spec", costUsd: 0.2 }), run(20, { phase: "plan", costUsd: 0.3 }),
    run(30), run(40), run(50, { subtype: "error_max_turns" })];
  const r = make({ items, t: { costUsd: 1.9 } });
  assert.deepEqual(r.phases.map((p: any) => p.phase), ["spec", "plan", "build"]);
  assert.equal(r.phases[2].failed, 1);
  assert.equal(r.phases[2].runs, 3);
  assert.ok(Math.abs(r.cost - 1.9) < 1e-9);
  assert.equal(r.failedRuns, 1);
  assert.equal(r.partial.runs, false);
});

test("partial timing: AC5", () => {
  const r = make({ timeline: log([["running", 5], ["done", 0]], 100), t: { createdAt: 0 } });
  assert.equal(r.partial.timing, true);
  const md = renderReportMarkdown(r, when);
  assert.match(md, /Timing data is incomplete/);
  assert.doesNotMatch(md, /Total \| 0s/);
  const empty = renderReportMarkdown(make({ timeline: [] }), when);
  assert.match(empty, /Timing data is incomplete/);
  assert.equal((empty.match(/No status history recorded\./g) ?? []).length, 2, "in both time sections");
  assert.doesNotMatch(empty, /Total \| 0s/);
  assert.doesNotMatch(empty, /Agent working/);
});

test("an incomplete status log never reads as 'never needed you' or 'No gates.'", () => {
  for (const timeline of [[], [{ status: "running", ts: 5 }, { status: "done", ts: M }]]) {
    const md = renderReportMarkdown(make({ timeline }), when);
    assert.doesNotMatch(md, /The ticket never needed you\./);
    assert.doesNotMatch(md, /No gates\./);
    assert.match(md, /Gate counts are incomplete/);
    assert.match(md, /No gates could be counted/);
  }
});

test("table cells escape backslashes before pipes", () => {
  const statuses = { running: { column: "Running", label: "Back\\slash | pipe \\|" } };
  const md = renderReportMarkdown(ticketReport({ ticket: ticket({ status: "running" }), items: [], timeline: [{ status: "running", ts: 0 }], statuses, now: 1000 }), when);
  // \ becomes \\, | becomes \|, and a \| in the input becomes \\\| (the backslash first, then the pipe).
  assert.ok(md.includes("| Back\\\\slash \\| pipe \\\\\\| | 1s | 1 |"), md);
});

test("a retro's cost on the ticket is not missing run data; cost nothing explains still is", () => {
  const retro = item("retro", 200, { costUsd: 0.07, proposed: 1, signals: 2 }, "friction");
  const merged = (items: unknown[], costUsd: number) => make({ items, t: { status: "merged", costUsd }, timeline: log([["running", 1], ["merged", 0]]) });
  const r = merged([run(0, { costUsd: 0.5 }), retro], 0.57);
  assert.equal(r.partial.runs, false);
  assert.equal(rowOf(r).partial, false);
  assert.ok(Math.abs(r.cost - 0.5) < 1e-9, "the run cost, as on the Debug tab");
  const md = renderReportMarkdown(r, when);
  assert.match(md, /Retro after the merge: \$0\.07/);
  assert.doesNotMatch(md, /Run records are incomplete/);
  assert.equal(merged([run(0, { costUsd: 0.5 }), retro], 1.5).partial.runs, true);
  assert.equal(merged([run(0, { costUsd: 0.5 })], 0.57).partial.runs, true);
});

test("partial runs", () => {
  const r = make({ items: [run(0, { costUsd: 0.2 })], t: { costUsd: 1 } });
  assert.equal(r.partial.runs, true);
  assert.match(renderReportMarkdown(r, when), /Run records are incomplete/);
});

test("no asks: AC6", () => {
  const md = renderReportMarkdown(make({ timeline: log([["queued", 1], ["running", 5], ["done", 0]]) }), when);
  assert.match(md, /The ticket never needed you\./);
  assert.doesNotMatch(md, /Gate counts are incomplete/);
});

test("markdown sections: AC1 content", () => {
  const md = renderReportMarkdown(make({ items: [run(0)] }), when);
  assert.match(md, /^# Report: Fix \| add\n\nAs of T/);
  const heads = [...md.matchAll(/^## (.*)$/gm)].map((m) => m[1]);
  assert.deepEqual(heads, ["Time in each status", "Where the time went", "Asks", "Runs and cost per phase"]);
  assert.doesNotMatch(md, /in progress/);
  assert.match(md, /not counted \(finished\)/);
  assert.match(renderReportMarkdown(make({ t: { status: "running" } }), when), /As of T\d+ \(in progress\)/);
});

test("same numbers as the Debug tab: AC8", () => {
  const items = [run(0, { costUsd: 0.5 }), item("tool", 5, { tool: "Bash", input: {}, toolUseId: "a" }, "Bash"), item("tool_result", 6, { toolUseId: "a", decision: "asked you" }), run(50, { costUsd: 0.25 })];
  const timeline = AC2();
  const r = make({ items, timeline, t: { costUsd: 0.75 } });
  const tree = buildTree(items);
  assert.deepEqual(r.split, timeSplit(timeline, STATUSES, 200 * M));
  const groups = askGroups([...tree.runs.flatMap((x: any) => x.calls), ...tree.unattributed]);
  assert.equal(r.asks.tool.total, groups.reduce((s: number, g: any) => s + g.count, 0));
  const cost = costByPhase(tree.runs);
  assert.equal(r.cost, cost.total);
  assert.equal(r.runs, tree.runs.length);
  const row = rowOf(r);
  assert.deepEqual([row.agent, row.you, row.queued, row.asks, row.runs, row.cost], [15 * M, 30 * M, M, r.asks.total, 2, cost.total]);
});

test("aggregate: AC10", () => {
  const a = make({ items: [run(0, { phase: "spec" })], timeline: [...AC2().slice(0, 3), { status: "needs_input", ts: 41 * M }] });
  const b = make({ items: [run(0), run(10, { phase: "plan" })], t: { id: "t-2", createdAt: 5 }, timeline: log([["running", 5], ["spec_review", 5], ["done", 0]]) });
  const s = aggregate([a, b]);
  const rows = [a, b].map(rowOf);
  assert.equal(s.count, 2);
  for (const k of ["agent", "lab", "you", "ci", "queued", "asks", "runs"]) assert.equal(s.totals[k], rows.reduce((t: number, r: any) => t + r[k], 0), k);
  assert.ok(Math.abs(s.totals.cost - 1.2) < 1e-9);
  assert.equal(s.asks.gates.find((g: any) => g.reason === "Approve spec").count, 2);
  assert.deepEqual(s.phases.map((p: any) => [p.phase, p.runs]), [["spec", 1], ["build", 1], ["plan", 1]]);
  assert.equal(s.split.total, s.split.rows.reduce((t: number, r: any) => t + r.ms, 0));
});

test("aggregate: empty: AC12", () => {
  assert.deepEqual(aggregate([]), { count: 0 });
});

test("matchesFilter: AC9", () => {
  const t = { repo: "/r/a", createdAt: Date.UTC(2026, 11, 1, 23, 59) };
  assert.equal(matchesFilter(t, { repo: "/r/a" }), true);
  assert.equal(matchesFilter(t, { repo: "/r/b" }), false);
  assert.equal(matchesFilter(t, { to: "2026-12-01" }), true);
  assert.equal(matchesFilter(t, { from: "2026-12-02" }), false);
  assert.equal(matchesFilter(t, { from: "2026-12-01" }), true);
  assert.equal(matchesFilter(t, { to: "2026-11-30" }), false);
});

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
const outcome = (r: any, phase: string, tier?: string) => r.outcomes.find((o: any) => o.phase === phase && (tier === undefined || o.tier === tier));
const trow = (reports: any[], phase: string, tier: string) => tierTable(reports).find((g: any) => g.phase === phase)?.rows.find((r: any) => r.tier === tier);

test("phase outcomes: spec approved first time, plan revised once (AC1)", () => {
  const items = [
    run(0, { phase: "spec", tier: "strong", effort: "high", model: "opus", costUsd: 0.2, fixKind: null }), item("spec", 150, { state: "approved" }),
    run(200, { phase: "plan", costUsd: 0.3, fixKind: null }), item("plan", 350, { state: "changes_requested" }),
    run(400, { phase: "plan", costUsd: 0.1, fixKind: "revision" }), item("plan", 550, { state: "approved" }),
  ];
  const r = make({ items });
  const spec = outcome(r, "spec");
  assert.deepEqual({ tier: spec.tier, effort: spec.effort, model: spec.model, runs: spec.runs, firstPass: spec.firstPass, fixRounds: spec.fixRounds, cost: spec.cost },
    { tier: "strong", effort: "high", model: "opus", runs: 1, firstPass: "yes", fixRounds: 0, cost: 0.2 });
  const plan = outcome(r, "plan");
  assert.equal(plan.firstPass, "no");
  assert.equal(plan.fixRounds, 1);
  near(plan.cost, 0.4);
});

test("build outcomes: check fix, clean pass, PR comments and conflicts, still running (AC2, AC3, AC4)", () => {
  const ac2 = make({ items: [run(0, { costUsd: 0.4, fixKind: null }), run(10, { costUsd: 0.1, fixKind: "checks" }), run(20, { phase: "review", costUsd: 0.05, fixKind: null })], t: { status: "merged" } });
  const b2 = outcome(ac2, "build");
  assert.deepEqual([b2.firstPass, b2.fixRounds], ["no", 1]);
  near(b2.cost, 0.5);
  const ac3 = make({ items: [run(0, { fixKind: null })], t: { status: "done" } });
  assert.deepEqual([outcome(ac3, "build").firstPass, outcome(ac3, "build").fixRounds], ["yes", 0]);
  const ac4 = make({ items: [run(0, { fixKind: null }), run(10, { fixKind: null, label: "PR comments" }), run(20, { fixKind: null, label: "resolve conflicts" })], t: { status: "merged" } });
  const b4 = outcome(ac4, "build");
  assert.deepEqual([b4.firstPass, b4.fixRounds], ["yes", 0]);
  near(b4.cost, 1.2);
  const open = make({ items: [run(0, { fixKind: null })], t: { status: "running" } });
  assert.equal(outcome(open, "build").firstPass, "undecided");
});

test("an escalated fix counts under strong; a CI fix is a fix round (AC5)", () => {
  const one = make({ items: [run(0, { fixKind: null }), run(10, { phase: "build", fixKind: "review" }), run(20, { tier: "strong", costUsd: 0.7, fixKind: "review" })], t: { status: "running" } });
  const bal = trow([one], "build", "balanced");
  assert.deepEqual([bal.runs, bal.failed, bal.fixRounds], [1, 1, 1]);
  const strong = trow([one], "build", "strong");
  assert.deepEqual([strong.runs, strong.fixRounds, strong.avgFixRounds], [0, 1, null]);
  near(strong.cost, 0.7);
  assert.equal(tierCells(strong).fixRounds, "— (1 in all)");
  const ci = make({ items: [run(0, { fixKind: null }), run(10, { fixKind: "ci" })], t: { status: "running" } });
  assert.equal(outcome(ci, "build").fixRounds, 1);
});

test("reviewer phases show runs and cost, not first pass (AC6)", () => {
  const items = [run(0, { phase: "review", tier: "strong", fixKind: null }), run(10, { phase: "review", tier: "strong", fixKind: null }), run(20, { phase: "security", tier: "strong", fixKind: null }), run(30, { phase: "plancheck", tier: "strong", fixKind: null })];
  const reports = [make({ items })];
  const review = trow(reports, "review", "strong");
  assert.deepEqual([review.tracked, review.runs], [false, 2]);
  near(review.cost, 0.8);
  assert.equal(trow(reports, "security", "strong").runs, 1);
  assert.equal(trow(reports, "plancheck", "strong").runs, 1);
  const c = tierCells(review);
  assert.equal(c.firstPass, "not applicable");
  assert.equal(c.fixRounds, "not applicable");
  assert.doesNotMatch(c.firstPass + c.fixRounds, /0/);
});

test("first-pass rate leaves out open runs (AC7)", () => {
  const reports = [
    make({ items: [run(0, { fixKind: null })], t: { status: "done" } }),
    make({ items: [run(0, { fixKind: null }), run(10, { fixKind: "checks", costUsd: 0.1 })], t: { status: "done" } }),
    make({ items: [run(0, { fixKind: null })], t: { status: "running" } }),
  ];
  const row = trow(reports, "build", "balanced");
  assert.deepEqual([row.runs, row.firstPassRate, row.open], [3, 0.5, 1]);
  const c = tierCells(row);
  assert.equal(c.firstPass, "50%");
  assert.ok(c.notes.includes("1 still open"));
  near(row.avgFixRounds, 1 / 3);
});

test("tickets from before outcomes load as unknown (AC9)", () => {
  const items = [run(0, { phase: "plan" }), run(10, { tier: undefined })];
  const r = make({ items, t: { status: "merged" } });
  assert.doesNotThrow(() => renderReportMarkdown(r, when));
  const none = trow([r], "build", "");
  assert.equal(none.tierLabel, "tier not recorded");
  assert.deepEqual([none.unknown, none.withData], [1, 0]);
  const c = tierCells(none);
  assert.deepEqual([c.firstPass, c.fixRounds], ["unknown", "unknown"]);
  const plan = trow([r], "plan", "balanced");
  assert.deepEqual([plan.unknown, plan.withData, plan.runs], [1, 0, 1]);
  assert.equal(tierCells(plan).firstPass, "unknown");
});

test("tier costs add up to the runs' cost (AC10)", () => {
  const reports = [
    make({ items: [run(0, { fixKind: null }), run(10, { tier: "strong", costUsd: 0.7, fixKind: "review" }), run(20, { phase: "review", fixKind: null })] }),
    make({ items: [run(0, { phase: "spec" }), run(10, { tier: undefined })] }),
  ];
  const total = tierTable(reports).reduce((s: number, g: any) => s + g.rows.reduce((t: number, r: any) => t + r.cost, 0), 0);
  near(total, aggregate(reports).totals.cost);
  near(total, aggregate(reports).tiers.reduce((s: number, g: any) => s + g.rows.reduce((t: number, r: any) => t + r.cost, 0), 0));
});

test("tier groups come in phase order", () => {
  const phases = ["build", "custom", "spec", "security", "plancheck", "plan", "review"];
  const items: any[] = [];
  phases.forEach((phase, i) => ["", "fast", "balanced", "strong"].forEach((tier, j) => items.push(run(i * 100 + j * 10, { phase, tier: tier || undefined, fixKind: null }))));
  const groups = tierTable([make({ items })]);
  assert.deepEqual(groups.map((g: any) => g.phase), ["spec", "plan", "plancheck", "build", "review", "security", "custom"]);
  assert.deepEqual(groups[0].rows.map((r: any) => r.tier), ["strong", "balanced", "fast", ""]);
  assert.equal(phaseOutcomes({ runs: [], items: [], ticket: ticket(), statuses: STATUSES }).length, 0);
});
