import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { claudeTools } from "../../../src/agents/claude/index.ts";
import { SECURITY_ABILITIES } from "../../../src/features/security/index.ts";
import { SECURITY_PATTERNS } from "../../../src/features/security/patterns.ts";
import { renderSecurityReviews } from "../../../src/features/security/index.ts";
import { PASS, setup, result, isReview, isSecurity, verdict, verdictFlag, secVerdict, SEC_BLOCKING } from "../../lab.ts";

const SHELL = "diff --git a/src/x.ts b/src/x.ts\n+++ b/src/x.ts\n+execSync(`git ${b}`)";
const DOCS = "diff --git a/README.md b/README.md\n+++ b/README.md\n+Some docs";

function wt() {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-sec-")));
  fs.writeFileSync(path.join(dir, "math.js"), "x\n");
  return dir;
}

type Script = { review?: () => unknown; sec?: () => unknown };
function lab(s: Script, o: { diff?: () => string; patterns?: RegExp[]; maxRounds?: number; autoApprove?: boolean } = {}) {
  const order: string[] = [];
  const h = setup(async function* (opts) {
    if (isSecurity(opts)) { order.push("security"); const v = s.sec ? s.sec() : secVerdict([]); if (v instanceof Error) throw v; return yield v as any; }
    if (isReview(opts)) { order.push("review"); return yield (s.review ? s.review() : verdict([])) as any; }
    order.push("build");
    yield result(0.01);
  }, "build", {
    checks: [PASS], worktree: wt(), autoApprove: o.autoApprove,
    review: { maxRounds: 2, diff: () => "+x" },
    security: { maxRounds: o.maxRounds ?? 2, diff: o.diff ?? (() => SHELL), patterns: o.patterns ?? SECURITY_PATTERNS },
  });
  return { ...h, order };
}
const kinds = (store: any, k: string) => store.listItems("t-1").filter((i: any) => i.kind === k);

test("README change, reviewer not flagging: skipped item, done, 2 calls", async () => {
  const { store, runner, calls, statusIs } = lab({ review: () => verdictFlag([], false, "docs only") }, { diff: () => DOCS });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  assert.equal(calls.length, 2);
  const t = kinds(store, "securitytrigger");
  assert.equal(t.length, 1);
  assert.match(t[0].text, /Security review skipped.*docs only/);
  assert.equal(t[0].meta.ran, false);
});

test("shell-pattern change: security runs before done; the trigger names the pattern and file", async () => {
  const { store, runner, order, statusIs } = lab({ review: () => verdictFlag([], false, "") });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  assert.deepEqual(order, ["build", "review", "security"]);
  const t = kinds(store, "securitytrigger")[0];
  assert.equal(t.meta.ran, true);
  assert.match(t.text, /patterns matched: .*src\/x\.ts/);
  assert.ok(t.meta.matches.length);
});

test("no pattern but the reviewer flags: runs, flag recorded", async () => {
  const { store, runner, order, statusIs } = lab({ review: () => verdictFlag([], true, "touches the token store") }, { diff: () => DOCS });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  assert.deepEqual(order, ["build", "review", "security"]);
  assert.equal(kinds(store, "securitytrigger")[0].meta.flag, "touches the token store");
});

test("patterns [] and no flag: skipped; patterns [] and a flag: runs", async () => {
  const a = lab({ review: () => verdictFlag([], false, "") }, { patterns: [] });
  const done = a.statusIs("done");
  a.runner.enqueue("t-1", "build");
  await done;
  assert.deepEqual(a.order, ["build", "review"]);
  const b = lab({ review: () => verdictFlag([], true, "risky") }, { patterns: [] });
  const done2 = b.statusIs("done");
  b.runner.enqueue("t-1", "build");
  await done2;
  assert.deepEqual(b.order, ["build", "review", "security"]);
});

test("review blocking: no security run in that round", async () => {
  const { runner, order, statusIs } = lab({ review: () => verdictFlag([{ severity: "blocking", file: "math.js", title: "Bug", detail: "d" }], true, "x") });
  const failed = statusIs("review_failed");
  runner.enqueue("t-1", "build");
  await failed;
  assert.ok(!order.includes("security"));
});

test("the security call is read-only, fresh, strong and high", async () => {
  const { runner, calls, statusIs } = lab({});
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  assert.deepEqual(calls[2].tools, claudeTools(SECURITY_ABILITIES));
  assert.equal(calls[2].resume, undefined);
  assert.deepEqual([calls[2].model, calls[2].effort], ["opus", "high"]);
});

test("blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings", async () => {
  let n = 0;
  const { store, runner, calls, prompts, order, statusIs } = lab({ sec: () => (++n === 1 ? secVerdict([SEC_BLOCKING]) : secVerdict([], [{ id: "F1", status: "fixed", severity: "blocking", reason: "execFile now" }])) });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  assert.deepEqual(order, ["build", "review", "security", "build", "review", "security"]);
  assert.equal(calls[3].resume, "s-1");
  assert.deepEqual(store.listItems("t-1").filter((i) => i.kind === "run" && i.meta.phase === "build").map((i) => i.meta.fixKind), [null, "security"]);
  assert.match(prompts[3], /Shell injection \(math\.js:3\)/);
  assert.match(prompts[3], /a branch name with ; runs a command/);
  assert.match(prompts[3], /use execFile/);
  assert.match(prompts[5], /<previous-findings>[\s\S]*Shell injection/);
  assert.deepEqual(kinds(store, "security").map((i: any) => i.meta.round), [1, 2], "the security count keeps going after a review rerun");
  assert.equal(kinds(store, "review").length, 2);
});

test("blocking without a line: a suggestion, ticket done", async () => {
  const { store, runner, statusIs } = lab({ sec: () => secVerdict([{ ...SEC_BLOCKING, line: 0 }]) });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  const s = kinds(store, "security")[0];
  assert.equal(s.meta.blocking, 0);
  assert.match(s.text, /downgraded: marked blocking without a line number/);
});

test("suggestions only: done; in the item and security.md", async () => {
  const sug = { ...SEC_BLOCKING, severity: "suggestion", title: "Tighten it" };
  const { store, runner, statusIs } = lab({ sec: () => secVerdict([sug]) });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  const items = store.listItems("t-1");
  assert.match(items.find((i) => i.kind === "security")!.text, /Tighten it/);
  assert.match(renderSecurityReviews(store.getTicket("t-1")!, items)!, /Tighten it/);
});

for (const autoApprove of [false, true]) {
  test(`maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove ${autoApprove})`, async () => {
    const { store, runner, order, statusIs } = lab({ sec: () => secVerdict([SEC_BLOCKING]) }, { autoApprove });
    const failed = statusIs("security_failed");
    runner.enqueue("t-1", "build");
    await failed;
    assert.equal(order.filter((o) => o === "security").length, 3);
    assert.equal(order.filter((o) => o === "build").length, 3);
    assert.notEqual(store.getTicket("t-1")!.status, "done");
  });
}

test("round 2 runs although the diff no longer matches", async () => {
  let d = 0;
  let n = 0;
  const { store, runner, statusIs } = lab({ sec: () => (++n === 1 ? secVerdict([SEC_BLOCKING]) : secVerdict([], [{ id: "F1", status: "fixed", severity: "blocking", reason: "gone" }])) }, { diff: () => (++d === 1 ? SHELL : DOCS) });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  assert.deepEqual(kinds(store, "security").map((i: any) => i.meta.round), [1, 2]);
  assert.match(kinds(store, "securitytrigger")[1].text, /earlier round/);
});

test("no findings list, or a throwing query: security_failed with an error, no done", async () => {
  const a = lab({ sec: () => secVerdict(undefined as any) });
  const f1 = a.statusIs("security_failed");
  a.runner.enqueue("t-1", "build");
  await f1;
  assert.ok(kinds(a.store, "error").length);
  const b = lab({ sec: () => ({ type: "result", subtype: "error_during_execution", total_cost_usd: 0.01, num_turns: 1, session_id: "s-sec", errors: ["boom"] }) });
  const f2 = b.statusIs("security_failed");
  b.runner.enqueue("t-1", "build");
  await f2;
  assert.notEqual(b.store.getTicket("t-1")!.status, "done");
  // A query that throws outright fails closed in the same state.
  const c = lab({ sec: () => new Error("boom") });
  const f3 = c.statusIs("security_failed");
  c.runner.enqueue("t-1", "build");
  await f3;
  assert.ok(kinds(c.store, "error").some((i: any) => /boom/.test(i.text)));
});

test("round 2: prompt has previous-findings; an unanswered blocking finding is carried and still blocks", async () => {
  let n = 0;
  const { store, runner, prompts, statusIs } = lab({ sec: () => (++n === 1 ? secVerdict([SEC_BLOCKING]) : secVerdict([])) }, { maxRounds: 1 });
  const failed = statusIs("security_failed");
  runner.enqueue("t-1", "build");
  await failed;
  assert.ok(prompts.some((p: string) => /<previous-findings>[\s\S]*Shell injection/.test(p)));
  const rounds = kinds(store, "security");
  assert.equal(rounds.length, 2);
  assert.equal(rounds[1].meta.blocking, 1);
  assert.equal(rounds[1].meta.findings[0].title, "Shell injection");
  assert.equal(rounds[1].meta.findings[0].severity, "blocking");
});

test("security.md has both rounds with trigger, file:line, exploit, fix and follow-ups", async () => {
  let n = 0;
  const { store, runner, statusIs } = lab({ sec: () => (++n === 1 ? secVerdict([SEC_BLOCKING]) : secVerdict([], [{ id: "F1", status: "fixed", severity: "blocking", reason: "execFile now" }])) });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  const md = renderSecurityReviews(store.getTicket("t-1")!, store.listItems("t-1"))!;
  assert.ok(md.indexOf("## Round 1") < md.indexOf("## Round 2"));
  for (const re of [/### Trigger/g, /math\.js:3/, /a branch name with ; runs a command/, /Fix: use execFile/, /### Previous round/]) assert.match(md, re);
});

test("status security_reviewing while running; cancel works; a restart marks it interrupted", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const { store, runner, statusIs } = setup(async function* (o) {
    if (isSecurity(o)) { await gate; if (o.abortController!.signal.aborted) return; return yield secVerdict([]); }
    yield isReview(o) ? verdict([]) : result(0.01);
  }, "build", { checks: [PASS], worktree: wt(), review: { maxRounds: 2, diff: () => "+x" }, security: { maxRounds: 2, diff: () => SHELL, patterns: SECURITY_PATTERNS } });
  const running = statusIs("security_reviewing");
  runner.enqueue("t-1", "build");
  await running;
  assert.equal(runner.statuses.security_reviewing.afterRestart, "interrupted");
  const cancelled = statusIs("cancelled");
  assert.ok(runner.cancel("t-1"));
  release();
  await cancelled;
  store.db.prepare("UPDATE tickets SET status = 'security_reviewing' WHERE id = 't-1'").run();
  assert.ok(store.markInterrupted(runner.statuses).includes("t-1"));
  assert.equal(store.getTicket("t-1")!.status, "interrupted");
});
