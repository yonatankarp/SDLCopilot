import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore: browser module, plain JS
import { renderReportMarkdown, ticketReport } from "../../../public/js/features/debug/report.js";

test("table cells escape backslashes before pipes", () => {
  const statuses = { running: { column: "Running", label: "Back\\slash | pipe \\|" } };
  const md = renderReportMarkdown(
    ticketReport({ ticket: { id: "t", title: "x", repo: "/r", status: "running", createdAt: 0, costUsd: 0 }, items: [], timeline: [{ status: "running", ts: 0 }], statuses, now: 1000 }),
    (ms: number) => `T${ms}`,
  );
  // \ becomes \\, | becomes \|, and a \| in the input becomes \\\| (the backslash first, then the pipe).
  assert.ok(md.includes("| Back\\\\slash \\| pipe \\\\\\| | 1s | 1 |"), md);
});
