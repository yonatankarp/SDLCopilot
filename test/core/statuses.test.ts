import { test } from "node:test";
import assert from "node:assert/strict";
import { COLUMNS, CORE_STATUSES, coreSummary } from "../../src/core/statuses.ts";

test("the board has six columns in order", () => {
  assert.deepEqual([...COLUMNS], ["Queued", "Running", "Needs you", "In review", "Done", "Stopped"]);
});

test("core done stays in Done without ship", () => {
  assert.equal(CORE_STATUSES.done.column, "Done");
});

test("failed and interrupted are your turn, in red: Retry resumes them (a reply), Cancel closes them", () => {
  for (const s of ["failed", "interrupted"]) {
    const info = CORE_STATUSES[s];
    assert.equal(info.column, "Needs you", s);
    assert.equal(info.tone, "danger", s);
    assert.equal(info.followUp, true, s);
    assert.equal(info.resting, true, s);
    assert.equal(info.cancellable, true, s);
  }
  // Cancelled stays stopped, and a reply still picks it up.
  assert.equal(CORE_STATUSES.cancelled.column, "Stopped");
  assert.equal(CORE_STATUSES.cancelled.followUp, true);
});

test("failed and interrupted say what waits, with the button that opens it", () => {
  assert.deepEqual(coreSummary({ status: "failed", phase: "build" }), { line: "the run failed: Retry resumes it", action: "See what failed" });
  assert.deepEqual(coreSummary({ status: "interrupted", phase: "build" }), { line: "a restart stopped the run: Retry resumes it", action: "See what failed" });
});
