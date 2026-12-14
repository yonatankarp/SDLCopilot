import { test } from "node:test";
import assert from "node:assert/strict";
import { git, scenario } from "./harness.ts";

test("AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened", async () => {
  const s = scenario(3, { ship: true });
  s.lab.reviewPlan("t-1", true, "");
  await s.until(() => s.status() === "pr_open", "pr_open");
  const shas = git(s.worktree, "rev-list", `${s.base}..HEAD`).split("\n").filter(Boolean);
  const subjects = s.log();
  for (const n of [1, 2, 3]) assert.equal(subjects.filter((m) => m.includes(`item ${n}/3`)).length, 1, `item ${n}'s commit stays`);
  assert.ok(!subjects.includes("Big"), "ship added no commit of its own");
  for (const sha of shas) assert.notEqual(git(s.worktree, "show", "--name-only", "--format=", sha), "", `commit ${sha} is not empty`);
  assert.ok(s.prCalls.some((a) => a[0] === "pr" && a[1] === "create"), "the pull request is opened");
  assert.equal(git(s.worktree, "status", "--porcelain"), "");
});
