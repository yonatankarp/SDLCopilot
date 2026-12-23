import { test } from "node:test";
import assert from "node:assert/strict";
import { baseFailurePrompt, baseFailureTitle, beforeOf, commitChecks } from "../../../src/features/ship/watch.ts";

test("beforeOf", () => {
  const parent = commitChecks({ check_runs: [
    { name: "a", status: "completed", conclusion: "failure" },
    { name: "b", status: "completed", conclusion: "success" },
    { name: "c", status: "in_progress", conclusion: null },
  ] }, {});
  assert.equal(beforeOf("a", parent), "also failed before");
  assert.equal(beforeOf("b", parent), "passed before");
  assert.equal(beforeOf("c", parent), "unknown");
  assert.equal(beforeOf("zzz", parent), "unknown");
  assert.equal(beforeOf("a", null), "unknown");
});

test("baseFailureTitle names the base and the merged ticket, cut to 200", () => {
  assert.equal(baseFailureTitle("main", "Add x"), 'CI failed on main after merging "Add x"');
  assert.equal(baseFailureTitle("main", "y".repeat(500)).length, 200);
});

test("baseFailurePrompt has links, sha, checks, logs and no revert instruction", () => {
  const p = baseFailurePrompt({
    base: "main",
    merged: { id: "t-1", title: "Add x" },
    prUrl: "https://github.com/o/n/pull/7",
    sha: "abc123",
    commitUrl: "https://github.com/o/n/commit/abc123",
    failed: [{ name: "test (windows)", url: "https://github.com/o/n/runs/3", log: "boom", before: "passed before" }],
  });
  for (const s of ["t-1", "Add x", "https://github.com/o/n/pull/7", "abc123", "https://github.com/o/n/commit/abc123", "## Failed checks", "test (windows)", "https://github.com/o/n/runs/3", "Before the merge: passed before", "```text\nboom\n```", "The lab has not reverted anything."]) {
    assert.ok(p.includes(s), s);
  }
  const rest = p.replace("Reply to ask the agent to fix forward or to revert.", "");
  assert.ok(!/revert\b/i.test(rest.replace("The lab has not reverted anything.", "")));
});
