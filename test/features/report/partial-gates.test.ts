import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore: browser module, plain JS
import { renderReportMarkdown, ticketReport } from "../../../public/js/features/debug/report.js";

const STATUSES = { running: { column: "Running", label: "Running" }, done: { column: "Done", label: "Done" } };
const render = (timeline: { status: string; ts: number }[]) =>
  renderReportMarkdown(ticketReport({ ticket: { id: "t", title: "Old", repo: "/r", status: "done", createdAt: 0, costUsd: 0 }, items: [], timeline, statuses: STATUSES, now: 1000 }), (ms: number) => `T${ms}`);

test("an incomplete status log never reads as 'never needed you' or 'No gates.'", () => {
  for (const timeline of [[], [{ status: "running", ts: 5 }, { status: "done", ts: 60_000 }]]) {
    const md = render(timeline);
    assert.doesNotMatch(md, /The ticket never needed you\./);
    assert.doesNotMatch(md, /No gates\./);
    assert.match(md, /Gate counts are incomplete/);
    assert.match(md, /No gates could be counted/);
  }
});

test("a complete log with no asks still says the ticket never needed you", () => {
  const md = render([{ status: "running", ts: 0 }, { status: "done", ts: 60_000 }]);
  assert.match(md, /The ticket never needed you\./);
  assert.doesNotMatch(md, /Gate counts are incomplete/);
});
