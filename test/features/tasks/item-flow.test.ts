import { test } from "node:test";
import { toAction } from "../../../src/agents/claude/index.ts";
import assert from "node:assert/strict";
import { writesAudit } from "../../../src/features/artifacts/index.ts";
import { renderVerification } from "../../../src/features/checks/index.ts";
import { FAIL, PASS } from "../../lab.ts";
import { git, limit, ok, scenario } from "./harness.ts";

const filesOf = (cwd: string, sha: string) => git(cwd, "show", "--name-only", "--format=", sha).split("\n").filter(Boolean);

test("AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card", async () => {
  const s = scenario(2);
  const seen: unknown[] = [];
  s.events.on("ticket", (t: { id: string }) => seen.push(s.view().taskProgress));
  s.lab.reviewPlan("t-1", true, "");
  await s.until(() => s.status() === "done", "done");
  assert.equal(s.prompts.length, 1, "one build run");
  assert.deepEqual(s.commands, ["full"]);
  assert.equal((s.store.db.prepare("SELECT COUNT(*) AS c FROM ticket_tasks").get() as { c: number }).c, 0, "no rows");
  assert.equal(s.tasksMd(), null, "no tasks.md in the audit trail");
  assert.ok(!s.log().some((m) => /item \d+\/\d+/.test(m)), "no item commits");
  assert.ok(seen.length > 0 && seen.every((p) => p === null), "no 'item N of M' at any point of the build");
});

test("AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder", async () => {
  const s = scenario(4, { review: true });
  s.lab.reviewPlan("t-1", true, "");
  await s.until(() => s.status() === "done", "done");
  assert.deepEqual(s.commands, ["check 1", "check 2", "check 3", "check 4", "full"]);
  assert.equal(s.diffs.length, 1);
  for (const n of [1, 2, 3, 4]) assert.match(s.diffs[0], new RegExp(`f${n}\\.txt`), `the review sees item ${n}`);
  assert.ok(!s.diffs[0].includes("docs/agentic"), "without the audit trail");
  const items = git(s.worktree, "log", "--format=%H %s", `${s.base}..HEAD`).split("\n").filter((l) => /: t-1 item \d\/4: /.test(l));
  assert.equal(items.length, 4);
  for (const l of items) assert.deepEqual(filesOf(s.worktree, l.split(" ")[0]).filter((f) => f.startsWith("docs/agentic")), [], `no audit file in: ${l}`);
  const audit = git(s.worktree, "log", "--format=%H %s", `${s.base}..HEAD`).split("\n").filter((l) => !/: t-1 item \d\/4: /.test(l) && l);
  assert.ok(audit.length >= 4, "audit commits exist");
  for (const l of audit) assert.ok(filesOf(s.worktree, l.split(" ")[0]).every((f) => f.startsWith("docs/agentic")), `an audit commit holds only the trail: ${l}`);
  // Each item in a fresh session, carrying the earlier items' notes; its own check, then the full one once.
  const builds = s.calls.filter((c) => !(c.outputFormat as any)?.schema);
  assert.equal(builds.length, 4);
  assert.ok(builds.every((c) => c.resume === undefined), "each item in a fresh session");
  assert.deepEqual(s.log().filter((m) => / item \d\/4: /.test(m)), [1, 2, 3, 4].map((n) => `sdlcopilot: t-1 item ${n}/4: Step ${n}`).reverse());
  assert.ok(s.prompts[1].includes("Do only item 2: Step 2") && s.prompts[1].includes("Did item 1."), "progress carries the earlier note");
  const scopes = s.store.listItems("t-1").filter((i) => i.kind === "check").map((i) => i.meta.scope);
  assert.deepEqual(scopes, ["item 1", "item 2", "item 3", "item 4", "full check"]);
  const md = renderVerification(s.store.getTicket("t-1")!, s.store.listItems("t-1"))!;
  assert.match(md, /\| item 2 \|/);
  assert.match(md, /\| full check \|/);
  assert.ok(s.recorded.includes("item 4 of 4 done"));
  assert.ok(Math.abs(s.store.getTicket("t-1")!.costUsd - 0.43) < 1e-9, "cost sums the four runs and the review");
});

test("item 3 check fails: a fix in its session, then item 4", async () => {
  const s = scenario(5, { checks: [PASS, PASS, FAIL, PASS] });
  s.lab.reviewPlan("t-1", true, "");
  await s.until(() => s.status() === "done", "done");
  const fix = s.calls.findIndex((c) => c.resume !== undefined);
  assert.ok(fix > 0, "a fix run resumed item 3's session");
  assert.match(s.prompts[fix], /expected 5, got -1/);
  assert.deepEqual(s.commands.slice(0, 5), ["check 1", "check 2", "check 3", "check 3", "check 4"]);
  assert.ok(s.log().includes("sdlcopilot: t-1 item 3/5: Step 3"));
});

test("MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4", async () => {
  const s = scenario(6, { run: (item, o) => (item === 4 && !o.resume ? limit() : undefined) });
  s.lab.reviewPlan("t-1", true, "");
  await s.until(() => s.status() === "failed" && s.view().taskProgress?.stopped, "failed at item 4");
  const fours = s.prompts.filter((p) => p.includes("Do only item 4"));
  assert.equal(fours.length, 2, "the run and one continuation");
  assert.match(fours[1], /Continue it\./);
  assert.ok(s.calls.every((c) => c.resume === undefined));
  assert.equal(s.view().taskProgress.n, 4);
  const before = s.log();
  // Your message resumes the same item; items 1 to 3 don't run again.
  s.lab.enqueue("t-1", "Try again, smaller.", { resume: true });
  await s.until(() => ["checks_failed", "done"].includes(s.status()), "the item 4 rerun");
  assert.ok(s.prompts.some((p) => p === "Try again, smaller."), "the message is item 4's next run");
  assert.equal(s.prompts.filter((p) => p.includes("Do only item 1")).length, 1);
  assert.deepEqual(s.log().slice(-before.length), before, "earlier commits are unchanged");
  assert.ok(s.commands.includes("check 4"));
});

test("AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again", async () => {
  const s = scenario(3, { hang: [2] });
  s.lab.reviewPlan("t-1", true, "");
  await s.until(() => s.prompts.some((p) => p.includes("Do only item 2")) && s.store.getTicket("t-1")!.sessionId === "s-hang-2", "item 2 running");
  // The restart: a new lab on the same database; the running ticket becomes interrupted.
  const lab2 = s.mkLab();
  s.store.markInterrupted(lab2.statuses);
  assert.equal(s.status(), "interrupted");
  assert.deepEqual(s.view(lab2).taskProgress, { n: 2, total: 3, title: "Step 2", stopped: true });
  const before = s.prompts.length;
  lab2.enqueue("t-1", "Carry on.", { resume: true });
  await s.until(() => s.status() === "done", "done");
  assert.equal(s.calls[before].resume, "s-hang-2", "item 2's session");
  assert.equal(s.prompts[before], "Carry on.");
  assert.equal(s.prompts.filter((p) => p.includes("Do only item 1")).length, 1);
  assert.deepEqual(s.commands.slice(0, 3), ["check 1", "check 2", "check 3"], "item 2's check comes right after the resume");
  assert.equal(s.log().filter((m) => /item 2\/3/.test(m)).length, 1, "item 2 is committed");
});

test("AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress", async () => {
  const s = scenario(7, { hang: [3] });
  s.lab.reviewPlan("t-1", true, "");
  await s.until(() => s.prompts.some((p) => p.includes("Do only item 3")) && s.status() === "running", "item 3 running");
  assert.deepEqual(s.view().taskProgress, { n: 3, total: 7, title: "Step 3", stopped: false });
  const md = s.tasksMd()!;
  assert.match(md, /Progress: 2 of 7 done/);
  assert.match(md, /\| 1 \| Step 1 \| done \| [0-9a-f]{7} \| passed \|/);
  assert.match(md, /\| 2 \| Step 2 \| done \| [0-9a-f]{7} \| passed \|/);
  assert.match(md, /\| 3 \| Step 3 \| in progress \| - \| - \|/);
});

test("AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks", async () => {
  const s = scenario(3, { noChange: [2] });
  s.lab.reviewPlan("t-1", true, "");
  await s.until(() => s.status() === "done", "done");
  const md = s.tasksMd()!;
  const sha = (subject: RegExp) => git(s.worktree, "log", "--format=%H %s", `${s.base}..HEAD`).split("\n").find((l) => subject.test(l))!.split(" ")[0].slice(0, 7);
  assert.match(md, /Progress: 3 of 3 done/);
  assert.ok(md.includes(`| 1 | Step 1 | done | ${sha(/item 1\/3/)} | passed |`));
  assert.match(md, /\| 2 \| Step 2 \| done \| no changes \| passed \|/);
  assert.ok(md.includes(`| 3 | Step 3 | done | ${sha(/item 3\/3/)} | passed |`));
  assert.match(md, /### Item 1: Step 1\n\nDid item 1\.\n\n## Decided without you\n- chose 1/);
  const subjects = s.log();
  for (const n of [1, 2, 3]) assert.ok(subjects.some((m) => m.includes(`item ${n} of 3 done`)), `an audit commit after item ${n}`);
  // The agent can read tasks.md but not write it: the audit trail's rule asks the human.
  const dir = s.tasksMd() && git(s.worktree, "ls-files", "docs/agentic").split("\n").find((f) => f.endsWith("tasks.md"))!;
  assert.ok(writesAudit(toAction("Write", { file_path: `${s.worktree}/${dir}` }), s.worktree));
  assert.ok(writesAudit(toAction("Edit", { file_path: `${s.worktree}/${dir}` }), s.worktree));
});

test("AC16: the cost is the sum of every run: a continuation and a fix round included", async () => {
  const s = scenario(3, {
    checks: [PASS, FAIL, PASS, PASS, PASS],
    run: (item, _o, nth) => (nth === 0 ? ok("Fixed.", 0.5) : item === 1 && nth === 1 ? limit(0.1) : item === 1 ? ok("Did 1.", 0.2) : item === 2 ? ok("Did 2.", 0.3) : ok("Did 3.", 0.1)),
  });
  s.lab.reviewPlan("t-1", true, "");
  await s.until(() => s.status() === "done", "done");
  assert.equal(s.prompts.filter((p) => p.includes("Do only item 1")).length, 2, "a continuation");
  assert.ok(s.calls.some((c) => c.resume), "a fix round");
  // 0.1 (item 1) + 0.2 (its continuation) + 0.3 (item 2) + 0.2 (its fix, 0.5 for the session) + 0.1 (item 3)
  assert.ok(Math.abs(s.store.getTicket("t-1")!.costUsd - 0.9) < 1e-9, `cost ${s.store.getTicket("t-1")!.costUsd}`);
});
