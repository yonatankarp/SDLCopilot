import { test } from "node:test";
import assert from "node:assert/strict";
import { FAIL, PASS } from "../../lab.ts";
import { git, scenario } from "./harness2.ts";

test("R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's", async () => {
  const s = scenario(3, { parallel: 1 });
  s.lab.reviewPlan("t-1", true, "");
  s.blocker(); // takes the only slot as soon as item 1's run ends
  await s.until(() => s.commands.includes("check 1") && s.status() === "queued" && s.store.getTicket("t-1")!.sessionId === null, "item 2 queued");
  assert.ok(!s.prompts.some((p) => p.includes("Do only item 2")), "item 2 never ran");
  const lab2 = s.mkLab(1);
  s.store.markInterrupted(lab2.statuses);
  assert.equal(s.status(), "interrupted");
  const before = s.prompts.length;
  lab2.enqueue("t-1", "Go on, please.", { resume: true });
  await s.until(() => s.status() === "done", "done");
  assert.equal(s.calls[before].resume, undefined, "a fresh session");
  assert.match(s.prompts[before], /Do only item 2: Step 2/);
  assert.match(s.prompts[before], /Go on, please\./, "your message is in it");
  assert.deepEqual(s.commands.slice(0, 3), ["check 1", "check 2", "check 3"]);
  const files = (n: number) => git(s.worktree, "show", "--name-only", "--format=", git(s.worktree, "log", "--format=%H", `--grep=item ${n}/3`, "-1"));
  assert.equal(files(2), "f2.txt", "item 2's commit holds item 2's change only");
  assert.equal(files(1), "f1.txt");
});

test("AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed", async () => {
  const s = scenario(5, { checks: [PASS, PASS, FAIL, FAIL, FAIL, FAIL], maxFixRounds: 3 });
  s.lab.reviewPlan("t-1", true, "");
  await s.until(() => s.status() === "checks_failed", "checks_failed");
  assert.equal(s.calls.filter((c) => c.resume).length, 3, "three fix runs (each writes a file, so the 'no file changed' stop doesn't apply)");
  assert.equal(s.commands.filter((c) => c === "check 3").length, 4, "the check ran after the build and after each fix");
  assert.ok(!s.commands.includes("check 4"), "item 4 didn't start");
  assert.deepEqual(s.view().taskProgress, { n: 3, total: 5, title: "Step 3", stopped: true });
  assert.equal(s.log().filter((m) => /item \d\/5/.test(m)).length, 2, "items 1 and 2 are committed");
});
