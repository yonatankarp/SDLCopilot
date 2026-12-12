import { test } from "node:test";
import assert from "node:assert/strict";
import { COLUMNS, CORE_STATUSES } from "../../src/core/statuses.ts";

test("the board has six columns in order", () => {
  assert.deepEqual([...COLUMNS], ["Queued", "Running", "Needs you", "In review", "Done", "Stopped"]);
});

test("core done stays in Done without ship", () => {
  assert.equal(CORE_STATUSES.done.column, "Done");
});
