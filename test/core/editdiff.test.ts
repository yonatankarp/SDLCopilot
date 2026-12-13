import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error: the page's plain JS module, no types
import { editDiff } from "../../public/js/core/editdiff.js";

test("an Edit request reads as a diff: shared lines stay context, the rest is removed and added; the path is the worktree's", () => {
  // The request from ticket #69 that showed as JSON: a test appended after an existing assertion.
  const d = editDiff("Edit", {
    file_path: "/w/t-1/test/features/debug/model.test.ts",
    old_string: "  assert.deepEqual(a, b);\n",
    new_string: "  assert.deepEqual(a, b);\n  // Older Agent calls\n  assert.deepEqual(c, d);\n",
    replace_all: false,
  }, "/w/t-1");
  assert.deepEqual(d, [["@", "test/features/debug/model.test.ts"], [" ", "  assert.deepEqual(a, b);"], ["+", "  // Older Agent calls"], ["+", "  assert.deepEqual(c, d);"]]);
  assert.deepEqual(editDiff("Edit", { file_path: "/x/a.ts", old_string: "a\nb\nc", new_string: "a\nB\nc", replace_all: true }),
    [["@", "/x/a.ts (every occurrence)"], [" ", "a"], ["-", "b"], ["+", "B"], [" ", "c"]], "outside the worktree: the full path");
});

test("Write is the whole file added; MultiEdit is one hunk per edit", () => {
  assert.deepEqual(editDiff("Write", { file_path: "/w/new.test.ts", content: "one\ntwo\n" }, "/w"), [["@", "new.test.ts (whole file)"], ["+", "one"], ["+", "two"]]);
  assert.deepEqual(editDiff("MultiEdit", { file_path: "/w/a.ts", edits: [{ old_string: "x", new_string: "y" }, { old_string: "p", new_string: "q" }] }, "/w"),
    [["@", "a.ts"], ["-", "x"], ["+", "y"], ["@", "a.ts"], ["-", "p"], ["+", "q"]]);
});
