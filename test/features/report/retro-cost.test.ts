import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore: browser module, plain JS
import { renderReportMarkdown, rowOf, ticketReport } from "../../../public/js/features/debug/report.js";

const STATUSES = { running: { column: "Running", label: "Running" }, merged: { column: "Done", label: "Merged" } };
const run = { id: "r1", kind: "run", ts: 100, text: "", meta: { phase: "build", run: "build", tier: "balanced", effort: "high", model: "sonnet", startedAt: 1, turns: 2, costUsd: 0.5 } };
const retro = { id: "x1", kind: "retro", ts: 200, text: "friction", meta: { costUsd: 0.07, proposed: 1, signals: 2 } };
const make = (items: unknown[], costUsd: number) =>
  ticketReport({ ticket: { id: "t", title: "T", repo: "/r", status: "merged", createdAt: 0, costUsd }, items, timeline: [{ status: "running", ts: 0 }, { status: "merged", ts: 1000 }], statuses: STATUSES, now: 2000 });

test("a retro's cost on the ticket is not missing run data", () => {
  const r = make([run, retro], 0.57);
  assert.equal(r.partial.runs, false);
  assert.equal(rowOf(r).partial, false);
  assert.ok(Math.abs(r.cost - 0.5) < 1e-9, "the run cost, as on the Debug tab");
  assert.match(renderReportMarkdown(r, (ms: number) => `T${ms}`), /Retro after the merge: \$0\.07/);
  assert.doesNotMatch(renderReportMarkdown(r, (ms: number) => `T${ms}`), /Run records are incomplete/);
});

test("cost no run or retro explains is still flagged", () => {
  assert.equal(make([run, retro], 1.5).partial.runs, true);
  assert.equal(make([run], 0.57).partial.runs, true);
});
