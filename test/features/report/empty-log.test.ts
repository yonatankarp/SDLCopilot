import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore: browser module, plain JS
import { renderReportMarkdown, ticketReport } from "../../../public/js/features/debug/report.js";

const STATUSES = { running: { column: "Running", label: "Running" }, done: { column: "Done", label: "Done" } };
const render = (timeline: { status: string; ts: number }[]) =>
  renderReportMarkdown(ticketReport({ ticket: { id: "t", title: "Old", repo: "/r", status: "done", createdAt: 0, costUsd: 0 }, items: [], timeline, statuses: STATUSES, now: 1000 }), (ms: number) => `T${ms}`);

test("AC5: an empty status log shows no zero time, in either time section", () => {
  const md = render([]);
  assert.match(md, /Timing data is incomplete/);
  assert.equal((md.match(/No status history recorded\./g) ?? []).length, 2);
  assert.doesNotMatch(md, /Total \| 0s/);
  assert.doesNotMatch(md, /Agent working/);
});

test("a log that exists still gets the split table", () => {
  assert.match(render([{ status: "running", ts: 0 }, { status: "done", ts: 60_000 }]), /Total \| 1m/);
});
