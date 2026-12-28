import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { claudeTools } from "../../../src/agents/claude/index.ts";
import { REVIEW_ABILITIES } from "../../../src/features/review/index.ts";
import { followUp, judge, renderReview, REVIEW_SCHEMA, reviewFixPrompt, reviewPrompt, rowFindings, stuck, type Finding } from "../../../src/features/review/prompts.ts";
import { fixPrompt } from "../../../src/features/checks/prompts.ts";
import type { CheckResult } from "../../../src/core/sandbox.ts";
import { securityFixPrompt, type SecurityFinding } from "../../../src/features/security/prompts.ts";
import { PASS, setup, msg, result, isReview, isSecurity, verdict, verdictFlag, secVerdict, BLOCKING, SUGGESTION, MODELS } from "../../lab.ts";
import { SECURITY_PATTERNS } from "../../../src/features/security/patterns.ts";
import { issues } from "../../../src/features/issues/index.ts";
import type { Gh } from "../../../src/core/git.ts";
import { status } from "../../../src/core/statuses.ts";
import { handoff } from "../../../src/features/gates/prompts.ts";

test("a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done", async () => {
  const { store, runner, calls, prompts, statusIs } = setup(async function* (o) {
    yield isReview(o) ? verdict([SUGGESTION]) : result(0.01);
  }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 2, diff: () => "diff --git a/math.js b/math.js\n+fixed" } });
  const reviewing = statusIs("reviewing");
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await reviewing;
  await done;

  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1].tools, claudeTools(REVIEW_ABILITIES), "it reads; it can't edit, run commands or ask");
  assert.equal(calls[1].resume, undefined, "it never saw the build's conversation");
  assert.deepEqual([calls[1].model, calls[1].effort], ["opus", "high"]);
  assert.match(prompts[1], /<diff>\ndiff --git a\/math\.js b\/math\.js\n\+fixed\n<\/diff>/);
  assert.match(prompts[1], /<request>\np\n<\/request>/);
  assert.doesNotMatch(prompts[1], /previous-findings/);
  assert.match(prompts[1], /The agreed checks \(`npm test`\) pass\./);
  const t = store.getTicket("t-1")!;
  assert.equal(t.sessionId, "s-1", "the build's session stays the ticket's: fix runs resume it");
  assert.equal(t.costUsd, 0.04);
  const review = store.listItems("t-1").find((i) => i.kind === "review")!;
  assert.deepEqual([review.meta.round, review.meta.blocking, review.meta.model], [1, 0, "opus"]);
  assert.match(review.text, /### Suggestions\n\n- \*\*Name the constant\*\*/);
});

test("blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits", async () => {
  const worktree = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-rev-")));
  let builds = 0;
  let testEdit: unknown;
  let codeEdit: unknown;
  const { store, runner, calls, prompts, recorded, statusIs, nextRequest } = setup(async function* (o) {
    if (isReview(o)) return yield verdict([BLOCKING, SUGGESTION]);
    if (++builds === 2) {
      const ctx = { signal: o.abortController!.signal } as any;
      codeEdit = await o.canUseTool!("Edit", { file_path: path.join(worktree, "math.js") }, ctx);
      testEdit = await o.canUseTool!("Edit", { file_path: path.join(worktree, "test", "math.test.js") }, ctx);
    }
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [PASS], worktree, review: { maxRounds: 1, diff: () => "+change" } });
  const request = nextRequest();
  const waiting = statusIs("review_failed");
  runner.enqueue("t-1", "build");

  const req = await request;
  assert.match(req.text, /^A fix run wants to change a test\. Edit: .*math\.test\.js$/);
  runner.answer(req.id, { allow: true });
  await waiting;

  assert.deepEqual((codeEdit as any).behavior, "allow", "fixing the code itself doesn't ask");
  assert.deepEqual((testEdit as any).behavior, "allow", "you approved it");
  assert.equal(calls.length, 4, "build, review, fix, review again: then maxRounds is used up");
  assert.equal(calls[2].resume, "s-1", "the fix continues the build's session");
  assert.match(prompts[2], /found blocking problems:\n\n1\. Negatives not handled \(math\.js\)\n   AC2 says add\(-1, 1\) is 0\./);
  assert.doesNotMatch(prompts[2], /Name the constant/, "suggestions don't go back");
  const reviews = store.listItems("t-1").filter((i) => i.kind === "review");
  assert.deepEqual(reviews.map((r) => r.meta.round), [1, 2]);
  assert.equal(store.getTicket("t-1")!.costUsd.toFixed(6), "0.070000", "the build's session, 0.01 in all (a resumed session's total covers both runs), and two reviews at 0.03: the reviews don't double-count the build");
  await new Promise((r) => setImmediate(r)); // the run records its trail as it ends, just after the status
  assert.deepEqual(recorded, ["review failed"]);
});

const STUCK = { summary: "s", findings: [{ ...BLOCKING, id: "F1" }], followUps: [{ id: "F1", status: "still open", severity: "blocking", reason: "" }] };
const reviewMsg = (out: unknown) => msg({ type: "result", subtype: "success", result: "", total_cost_usd: 0.03, num_turns: 3, session_id: "s-r", structured_output: out });
const escalations = (store: ReturnType<typeof setup>["store"]) => store.listItems("t-1").filter((i) => i.kind === "setup" && i.meta.escalated);

test("a stuck review after a balanced fix tries one fix on the strong tier with the same findings; stuck again, it stops for you (ticket 1a22)", async () => {
  for (const autoApprove of [false, true]) {
    const { store, calls, prompts, runner, statusIs } = setup(async function* (o) {
      yield isReview(o) ? reviewMsg(STUCK) : result(0.01);
    }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 5, diff: () => "+change" }, autoApprove });
    const failed = statusIs("review_failed");
    runner.enqueue("t-1", "build");
    await failed;
    assert.equal(calls.length, 6, "build, review, fix, review, strong fix, review: then it stops, rounds left or not");
    assert.equal(calls[2].model, "sonnet");
    assert.equal(calls[4].model, "opus");
    assert.equal(calls[4].effort, MODELS.build.effort);
    assert.equal(calls[4].resume, "s-1");
    assert.equal(prompts[4], prompts[2], "the same findings");
    const buildRuns = store.listItems("t-1").filter((i) => i.kind === "run" && i.meta.phase === "build");
    assert.deepEqual(buildRuns.map((i) => i.meta.fixKind), [null, "review", "review"]);
    assert.deepEqual(buildRuns.map((i) => i.meta.tier), [MODELS.build.tier, MODELS.build.tier, "strong"]);
    const esc = escalations(store);
    assert.equal(esc.length, 1);
    assert.match(esc[0].text, /trying one round on the strong tier \(opus/);
    assert.equal(esc[0].meta.label, "fix after review 2, escalated to strong");
    const err = store.listItems("t-1").findLast((i) => i.kind === "error")!;
    assert.match(err.text, /same blocking problems as the last one[\s\S]*Negatives not handled/);
    assert.doesNotMatch(err.text, /didn't try the strong tier/);
    assert.equal(store.getTicket("t-1")!.status, "review_failed");
    const strong = store.listItems("t-1").filter((i) => i.kind === "result" && i.meta.tier === "strong");
    assert.ok(strong.some((i) => i.meta.model === "opus"), "the escalated run's result says strong");
    assert.deepEqual(store.getTicket("t-1")!.models.build, MODELS.build);
  }
});

test("a stuck review after a fix on a strong build stops for you, as today: no strong round", async () => {
  const { store, calls, runner, statusIs } = setup(async function* (o) {
    yield isReview(o) ? reviewMsg(STUCK) : result(0.01);
  }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 5, diff: () => "+change" }, models: { ...MODELS, build: { tier: "strong", effort: "medium", model: "opus" } } });
  const failed = statusIs("review_failed");
  runner.enqueue("t-1", "build");
  await failed;
  assert.equal(calls.length, 4, "no fix run queued");
  assert.equal(store.getTicket("t-1")!.status, "review_failed");
  assert.equal(escalations(store).length, 0);
  const err = store.listItems("t-1").findLast((i) => i.kind === "error")!;
  assert.match(err.text, /same blocking problems as the last one/);
  assert.doesNotMatch(err.text, /didn't try the strong tier/);
});

test("a stuck review with less budget left than one build run stops for you and says it didn't try strong", async () => {
  const { store, calls, runner, statusIs } = setup(async function* (o) {
    yield isReview(o) ? reviewMsg(STUCK) : result(0.01);
  }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 5, diff: () => "+change" }, maxTicketUsd: 1, maxBuildBudgetUsd: 0.95 });
  const failed = statusIs("review_failed");
  runner.enqueue("t-1", "build");
  await failed;
  assert.equal(calls.length, 4, "no fix run queued");
  assert.equal(store.getTicket("t-1")!.status, "review_failed");
  assert.equal(escalations(store).length, 0);
  const err = store.listItems("t-1").findLast((i) => i.kind === "error")!;
  assert.match(err.text, /same blocking problems[\s\S]*didn't try the strong tier first: what is left of the ticket's cost cap wouldn't cover another full run/);
});

test("a stuck review at the round limit fails as today: no strong round", async () => {
  const { store, calls, runner, statusIs } = setup(async function* (o) {
    yield isReview(o) ? reviewMsg(STUCK) : result(0.01);
  }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 1, diff: () => "+change" } });
  const failed = statusIs("review_failed");
  runner.enqueue("t-1", "build");
  await failed;
  assert.equal(calls.length, 4, "no fix run queued");
  assert.equal(store.getTicket("t-1")!.status, "review_failed");
  assert.equal(escalations(store).length, 0);
});

test("after a strong round that made progress, the next fix runs on the build tier again", async () => {
  let reviews = 0;
  const progress = { summary: "s", findings: [{ ...BLOCKING, title: "Zero not handled" }], followUps: [{ id: "F1", status: "fixed", severity: "blocking", reason: "" }] };
  const { store, calls, runner, statusIs } = setup(async function* (o) {
    yield isReview(o) ? reviewMsg(++reviews <= 2 ? STUCK : progress) : result(0.01);
  }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 3, diff: () => "+change" } });
  const failed = statusIs("review_failed");
  runner.enqueue("t-1", "build");
  await failed;
  assert.equal(calls.length, 8, "review 4 is at the round limit");
  assert.equal(calls[4].model, "opus");
  assert.equal(calls[6].model, "sonnet");
  assert.equal(calls[6].effort, MODELS.build.effort);
  assert.equal(calls[6].resume, "s-1");
  assert.equal(escalations(store).length, 1);
  assert.deepEqual(store.getTicket("t-1")!.models.build, MODELS.build);
});

test("a new cycle (a follow-up after the review) follows up on the last review and reads what changed since it", async () => {
  let head = "c1";
  const { store, runner, prompts, statusIs } = setup(async function* (o) {
    yield isReview(o) ? verdict([SUGGESTION]) : result(0.01);
  }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 2, diff: () => "+whole", head: () => head, diffSince: (_t, c) => `+since ${c}` } });
  let done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  assert.doesNotMatch(prompts[1], /changed-since-last-review|previous-findings/, "the first review reads it all");
  assert.equal(store.listItems("t-1").find((i) => i.kind === "review")!.meta.head, "c1");
  head = "c2";
  done = statusIs("done");
  runner.enqueue("t-1", "one more thing", { resume: true });
  await done;
  assert.match(prompts[3], /<previous-findings>[\s\S]*Name the constant/);
  assert.match(prompts[3], /<changed-since-last-review>\n\+since c1\n<\/changed-since-last-review>/);
  assert.match(prompts[3], /<diff>\n\+whole\n<\/diff>/, "the whole change is still there, for context");
});

test("on an open PR, a run that changed no code since the last passing review isn't reviewed or pushed: it goes back to watching (fbd2)", async () => {
  let since = "+fixed";
  let prUrl: string | null = null;
  // Ship as the review sees it: the PR's url as a field, and its api to go back to watching the PR.
  const { store, runner, prompts, statusIs } = setup(async function* (o) {
    yield isReview(o) ? verdict([SUGGESTION]) : result(0.01);
  }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 2, diff: () => "+whole", head: () => "c1", diffSince: () => since },
    more: [(core) => ({ name: "ship", statuses: { pr_open: status("In review", "PR open", "success") }, fields: () => ({ prUrl }), api: { watchAgain: (id: string) => core.setStatus(id, "pr_open") } })] });
  let done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  prUrl = "https://github.com/o/r/pull/1";
  const reviews = () => store.listItems("t-1").filter((i) => i.kind === "review").length;
  done = statusIs("done");
  runner.enqueue("t-1", "fix CI", { resume: true });
  await done;
  assert.equal(reviews(), 2, "code changed since: reviewed");
  since = "";
  const before = prompts.length;
  const watching = statusIs("pr_open");
  runner.enqueue("t-1", "fix CI", { resume: true });
  await watching;
  assert.equal(reviews(), 2, "no review run");
  assert.equal(prompts.length, before + 1, "only the fix run itself");
  assert.match(store.listItems("t-1").at(-1)!.text, /changed no code since the last review passed, so nothing was reviewed or pushed/);
  assert.notEqual(store.getTicket("t-1")!.status, "done", "never done: done ships (commit and push)");
});

test("a build that changed nothing isn't reviewed and waits for you, on auto-approve too; a reviewer without a findings list stops the ticket for you", async () => {
  for (const autoApprove of [false, true]) {
    const empty = setup(async function* () {
      yield result(0.01);
    }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 2, diff: () => "" }, autoApprove });
    const waiting = empty.statusIs("needs_decision");
    empty.runner.enqueue("t-1", "build");
    await waiting;
    assert.equal(empty.calls.length, 1, "no review");
    assert.match(empty.store.listItems("t-1").at(-1)!.text, /changed no code, so there is nothing to review or ship/);
    assert.ok(empty.runner.cancel("t-1"), "it rests: you can cancel it");
  }

  const broken = setup(async function* (o) {
    yield isReview(o) ? msg({ type: "result", subtype: "success", result: "LGTM", total_cost_usd: 0.01, num_turns: 1, session_id: "s-r" }) : result(0.01);
  }, "build", { review: { maxRounds: 2, diff: () => "+x" } });
  const failed = broken.statusIs("review_failed");
  broken.runner.enqueue("t-1", "build");
  await failed;
  assert.match(broken.store.listItems("t-1").at(-1)!.text, /no findings list/);
  assert.ok(broken.runner.cancel("t-1"), "review_failed rests: it can be cancelled");
});

test("rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped", () => {
  const spec = "## Acceptance criteria\nAC1: add(2, 3) is 5.\nAC2: add(-1, 1) is 0.\nAC3: docs/upgrading.md explains the rename (see AC1).";
  const out = rowFindings(spec, {
    summary: "Fine.", findings: [],
    criteria: [{ id: "AC1", status: "met", evidence: "math.js add" }, { id: "AC3", status: "missing", evidence: "no docs/upgrading.md" }],
    tests: [{ id: "test/upgrading.test.ts", status: "changed", evidence: "its assertion on the page was removed" }],
  });
  assert.deepEqual(out.map((f) => [f.severity, f.title, f.row]), [
    ["blocking", "AC2 wasn't checked", "AC2"], ["blocking", "AC3 is missing", "AC3"], ["blocking", "test/upgrading.test.ts is changed", "test/upgrading.test.ts"],
  ]);
  assert.deepEqual(rowFindings(undefined, { summary: "", findings: [] }), [], "no spec, no rows: nothing to hold it to");
});

test("a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix", async () => {
  let reviews = 0;
  const { store, runner, prompts, statusIs } = setup(async function* (o) {
    if (!isReview(o)) return yield result(0.01);
    // Ticket #27: the summary passed it; the row says what's missing.
    yield msg({ type: "result", subtype: "success", result: "", total_cost_usd: 0.03, num_turns: 3, session_id: "s-review",
      structured_output: { summary: "Nothing blocking.", findings: [], criteria: [{ id: "AC1", status: ++reviews === 1 ? "missing" : "met", evidence: "docs/upgrading.md" }], tests: [] } });
  }, "build", { review: { maxRounds: 2, diff: () => "+x" } });
  store.saveItem({ id: "spec-1", ticketId: "t-1", kind: "spec", text: "AC1: docs/upgrading.md explains the rename.", meta: { state: "approved" }, ts: 0 });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  assert.match(prompts[2], /1\. AC1 is missing\n   docs\/upgrading\.md/, "the fix run is told");
  const rs = store.listItems("t-1").filter((i) => i.kind === "review");
  assert.deepEqual(rs.map((r) => r.meta.blocking), [1, 0]);
  assert.match(rs[0].text, /### Acceptance criteria\n\n- ✗ \*\*AC1\*\*: docs\/upgrading\.md/);
});

test("a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67)", async () => {
  let builds = 0;
  const { store, runner, prompts, checkCalls, statusIs } = setup(async function* (o) {
    if (isReview(o)) return yield verdict([BLOCKING]);
    yield ++builds === 1 ? result(0.01)
      : msg({ type: "result", subtype: "success", result: "Fixed nothing yet.\n\n## Needs you\n\n- AC7 needs CI state ship doesn't poll: build the polling?", total_cost_usd: 0.01, num_turns: 2, session_id: "s-1" });
  }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 3, diff: () => "+x" } });
  const stopped = statusIs("needs_decision");
  runner.enqueue("t-1", "build");
  await stopped;
  assert.match(prompts[2], /You can't ask the person during this run[\s\S]*Add a missing test to the feature's existing test file[\s\S]*## Needs you/, "the fix prompt says how");
  assert.equal(prompts.length, 3, "no second review");
  assert.equal(checkCalls.length, 1, "no second check");
  assert.match(store.listItems("t-1").findLast((i) => i.kind === "error")!.text, /left something for you/);
});

test("visual text and blocking rule in prompt", () => {
  const h = { request: "r", plan: "p" };
  const p = reviewPrompt(h, "diff", "npm test", undefined, "- web · Inbox · dark: before and after");
  assert.match(p, /Inbox · dark/);
  assert.doesNotMatch(reviewPrompt(h, "diff", "npm test"), /screenshots/i);
});

const F = (title: string, severity: Finding["severity"] = "blocking", row?: string): Finding => ({ severity, file: "a.ts", title, detail: `d ${title}`, ...(row ? { row } : {}) });

test("rowFindings: a planned test the previous round had and this one left out blocks", () => {
  const out = rowFindings(undefined, { summary: "", findings: [], tests: [] }, [
    { id: "e2e: keyboard", status: "missing", evidence: "" }, { id: "unit: x", status: "met", evidence: "" },
  ]);
  assert.deepEqual(out.map((f) => [f.severity, f.title, f.row]), [["blocking", "e2e: keyboard wasn't checked", "e2e: keyboard"], ["blocking", "unit: x wasn't checked", "unit: x"]]);
  const rows = rowFindings("AC1: x", { summary: "", findings: [], criteria: [{ id: "AC1", status: "missing", evidence: "e" }] });
  assert.deepEqual(rows.map((f) => f.row), ["AC1"]);
});

test("followUp: severity keeps unless a reason is given; silence keeps it open", () => {
  const prev = [F("A"), F("B"), F("C", "suggestion"), F("D"), F("E"), F("F", "blocking", "AC1")];
  const ups = [
    { id: "F1", status: "still open" as const, severity: "suggestion" as const, reason: "" },
    { id: "F2", status: "still open" as const, severity: "suggestion" as const, reason: "minor" },
    { id: "F3", status: "still open" as const, severity: "blocking" as const, reason: "bug" },
    { id: "F4", status: "fixed" as const, severity: "blocking" as const, reason: "" },
    { id: "F5", status: "no longer applies" as const, severity: "blocking" as const, reason: "removed" },
    { id: "F9", status: "fixed" as const, severity: "blocking" as const, reason: "" },
  ];
  const met = followUp(prev, ups, [{ id: "AC1", status: "met", evidence: "" }]);
  assert.deepEqual(met.carried.map((f) => [f.title, f.severity]), [["A", "blocking"], ["B", "suggestion"], ["C", "blocking"]]);
  assert.equal(met.previous.find((p) => p.title === "A")!.kept, true);
  assert.equal(met.previous.find((p) => p.title === "F")!.status, "fixed");
  assert.equal(met.previous.some((p) => p.title === "Z"), false);
  const none = followUp(prev, ups, []);
  assert.deepEqual(none.carried.map((f) => f.title), ["A", "B", "C", "F"]);
  assert.equal(none.previous.find((p) => p.title === "F")!.status, "not followed up");
  const silent = followUp(prev, undefined, []);
  assert.deepEqual(silent.carried.map((f) => [f.title, f.severity]), prev.map((f) => [f.title, f.severity]));
  assert.ok(silent.previous.every((p) => p.status === "not followed up"));
});

test("followUp: a follow-up matches its finding by id, whatever the title", () => {
  const out = followUp([F("A")], [{ id: "F1", status: "fixed", severity: "blocking", reason: "" }], []);
  assert.deepEqual(out.carried, []);
  assert.equal(out.previous[0].status, "fixed");
});

test("judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once", () => {
  const tests = [{ id: "T1", status: "missing" as const, evidence: "none" }];
  const a = judge(undefined, { summary: "s", findings: [F("T1 is missing", "suggestion")], tests });
  assert.deepEqual(a.findings.filter((f) => f.title === "T1 is missing").map((f) => f.severity), ["blocking"]);
  const b = judge(undefined, { summary: "s", findings: [], tests, followUps: [{ id: "F1", status: "still open", severity: "suggestion", reason: "nice to have" }] },
    { findings: [F("T1 is missing", "blocking", "T1")], tests });
  assert.deepEqual(b.findings.map((f) => [f.title, f.severity]), [["T1 is missing", "blocking"]]);
  assert.equal(b.previous![0].severity, "blocking");
  const c = judge(undefined, { summary: "s", findings: [{ ...F("Q"), id: "F1" }] }, { findings: [F("Q")], tests: [] });
  assert.equal(c.findings.filter((f) => f.title === "Q").length, 1);
});

test("renderReview: the previous round's follow-ups are shown with reasons and kept severities", () => {
  const base = { id: "", title: "", was: "blocking" as const, severity: "blocking" as const, reason: "", kept: false };
  const previous = [
    { ...base, title: "F1", status: "fixed" as const },
    { ...base, title: "N1", status: "no longer applies" as const, reason: "code removed" },
    { ...base, title: "S1", status: "still open" as const, was: "suggestion" as const, reason: "it breaks" },
    { ...base, title: "K1", status: "still open" as const, kept: true },
    { ...base, title: "U1", status: "not followed up" as const },
  ];
  const text = renderReview({ summary: "s", findings: [], previous });
  for (const l of [
    "- ✓ fixed: **F1**", "- – no longer applies: **N1**: code removed", "- ● still open (blocking): **S1** (was suggestion): it breaks",
    "- ● still open (blocking): **K1** (marked suggestion without a reason: kept blocking)", "- ? not followed up, still open (blocking): **U1**",
  ]) assert.ok(text.includes(l), l);
  assert.match(text, /### Previous round[\s\S]*No findings\./);
});

test("ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round", async () => {
  const KB = "e2e: keyboard Tab/Enter on .row-title and the button";
  const T1 = "The keyboard e2e test for AC16 is missing";
  const out = (n: number, structured: unknown) => msg({ type: "result", subtype: "success", result: "", total_cost_usd: 0.03, num_turns: 3, session_id: `s-review-${n}`, structured_output: structured });
  let reviews = 0;
  const { store, runner, calls, prompts, statusIs } = setup(async function* (o) {
    if (!isReview(o)) return yield result(0.01);
    const n = ++reviews;
    if (n === 1) yield out(1, { summary: "s", criteria: [{ id: "AC16", status: "missing", evidence: "e" }], tests: [{ id: KB, status: "missing", evidence: "none" }], findings: [{ severity: "blocking", file: "", title: T1, detail: "d" }] });
    else if (n === 2) yield out(2, { summary: "s", criteria: [{ id: "AC16", status: "met", evidence: "e" }], tests: [], findings: [{ severity: "suggestion", file: "", title: "No keyboard e2e test for AC16", detail: "d" }] });
    else {
      const prevTitles = [T1, `${KB} wasn't checked`, `${KB} is missing`, "AC16 is missing", "No keyboard e2e test for AC16"];
      yield out(3, { summary: "s", criteria: [{ id: "AC16", status: "met", evidence: "e" }], tests: [{ id: KB, status: "met", evidence: "e" }], findings: [],
        followUps: prevTitles.map((_, i) => ({ id: `F${i + 1}`, status: "fixed", severity: "blocking", reason: "" })) });
    }
  }, "build", { review: { maxRounds: 2, diff: () => "+x" } });
  store.saveItem({ id: "spec-1", ticketId: "t-1", kind: "spec", text: "AC16: keyboard.", meta: { state: "approved" }, ts: 0 });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  assert.equal(calls[3].resume, undefined);
  assert.match(prompts[3], /<previous-findings>[\s\S]*The keyboard e2e test for AC16 is missing/);
  assert.match(prompts[3], new RegExp(`<previous-tests>[\\s\\S]*${KB.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  assert.ok(!prompts[3].includes("s-review-1"));
  const rs = store.listItems("t-1").filter((i) => i.kind === "review");
  assert.deepEqual(rs.map((r) => r.meta.round), [1, 2, 3]);
  assert.ok(Number(rs[1].meta.blocking) >= 2);
  const f2 = rs[1].meta.findings as Finding[];
  assert.ok(f2.some((f) => f.title === `${KB} wasn't checked` && f.severity === "blocking"));
  assert.ok(f2.some((f) => f.title === T1 && f.severity === "blocking"));
  assert.ok(rs[1].text.includes(`? not followed up, still open (blocking): **${T1}**`));
  assert.match(prompts[4], /wasn't checked/);
});

test("rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are", () => {
  const spec = [
    "## Problem", "On ticket #67 the keyboard test the plan named for AC16 was blocking.", "",
    "## Acceptance criteria", "AC1. add(2, 3) is 5.", "- AC2: add(-1, 1) is 0.", "- **AC3**: docs explain the rename.", "**AC4.** Replaying #67 blocks, as AC16 did.", "AC5) the page exists.",
    "1. AC6: numbered.", "### AC7 a heading", "| AC8 | a table row |", "AC9 — a dash", "AC10 given a plain line",
  ].join("\n");
  const met = (id: string) => ({ id, status: "met" as const, evidence: "e" });
  const out = rowFindings(spec, { summary: "", findings: [], criteria: ["AC1", "AC2", "AC3", "AC4"].map(met) });
  assert.deepEqual(out.map((f) => f.title), ["AC5", "AC6", "AC7", "AC8", "AC9", "AC10"].map((id) => `${id} wasn't checked`),
    "AC16 is only mentioned; every format that defines a criterion still needs a row");
});

test("the reviewer's security flag is stored in meta.security", async () => {
  const flagged = (security: unknown) => msg({ type: "result", subtype: "success", result: "", structured_output: { summary: "ok", findings: [], security }, total_cost_usd: 0.03, num_turns: 3, session_id: "s-review" });
  for (const [security, want] of [
    [{ relevant: true, reason: "builds a shell command" }, { relevant: true, reason: "builds a shell command" }],
    [undefined, { relevant: false, reason: "" }],
  ] as const) {
    const { store, runner, statusIs } = setup(async function* (o) {
      yield isReview(o) ? flagged(security) : result(0.01);
    }, "build", { review: { maxRounds: 1, diff: () => "+x" } }) as any;
    const done = statusIs("done");
    runner.enqueue("t-1", "build");
    await done;
    const item = store.listItems("t-1").find((i: any) => i.kind === "review");
    assert.deepEqual(item.meta.security, want);
  }
});

test("the review's schema asks for security relevance with a reason", () => {
  assert.deepEqual((REVIEW_SCHEMA.properties.security as any).required, ["relevant", "reason"]);
  assert.ok(REVIEW_SCHEMA.required.includes("security"));
});

test("every fix prompt has the run check a blocker again before listing it under Needs you", () => {
  const prompts = {
    review: reviewFixPrompt([{ severity: "blocking", title: "t", file: "f", detail: "d" }]),
    checks: fixPrompt("npm test", { exitCode: 1, timedOut: false, output: "x" } as CheckResult),
    security: securityFixPrompt([{ title: "t", file: "f", line: 1, exploit: "e", fix: "x" } as SecurityFinding]),
  };
  for (const [name, p] of Object.entries(prompts)) assert.match(p, /Check each item again in this run before you list it/, name);
});

test("ticket 7629: a decision you send after the spec reaches the next code review and the security review, and wins over the spec", async () => {
  const save = (id: string, kind: string, text: string, meta: Record<string, unknown> = {}) => store.saveItem({ id, ticketId: "t-1", kind, text, meta, ts: 0 });
  const DECISION = "Keep R9 and reword AC4. Don't delete the TypeScript .mp3 clips.";
  const settled = msg({ type: "result", subtype: "success", result: "", total_cost_usd: 0.03, num_turns: 3, session_id: "s-review", structured_output: {
    summary: "Done as decided.", findings: [], criteria: [{ id: "AC4", status: "met", evidence: "clips kept, as decided" }], tests: [],
    followUps: [{ id: "F1", status: "no longer applies", severity: "blocking", reason: "the decision settles it" }], security: { relevant: true, reason: "deletes files" },
  } });
  let reviews = 0;
  let builds = 0;
  const { store, runner, prompts, calls, statusIs } = setup(async function* (o) {
    if (isSecurity(o)) return yield secVerdict([]);
    if (isReview(o)) return yield ++reviews === 1 ? verdict([BLOCKING]) : settled;
    if (++builds === 2) save("msg-2", "user", DECISION, { message: true }); // sent to the agent while the fix ran
    yield result(0.01);
  }, "build", { review: { maxRounds: 2, diff: () => "+x" }, security: { maxRounds: 1, diff: () => "+x", patterns: SECURITY_PATTERNS } });
  save("msg-1", "user", "An answer to the spec's questions, before it was written again.", { message: true });
  save("spec-1", "spec", "AC4: delete the .mp3 clips.", { state: "approved" });
  save("note-1", "user", "Approved the plan."); // the lab's own note, not a message: no decision
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;

  const at = (pred: (o: any) => boolean) => calls.flatMap((o, i) => (pred(o) ? [prompts[i]] : []));
  const [first, second] = at(isReview);
  const [sec] = at(isSecurity);
  assert.doesNotMatch(first, /<decisions>/, "round 1 ran before the decision");
  for (const p of [second, sec]) {
    assert.match(p, /<decisions>\n1\. Keep R9 and reword AC4\. Don't delete the TypeScript \.mp3 clips\.\n<\/decisions>/);
    assert.match(p, /it wins: judge the change against the decision, not the older text/);
    assert.doesNotMatch(p, /before it was written again/, "a message the spec already took in isn't a decision");
    assert.doesNotMatch(p, /Approved the plan/, "the lab's notes aren't decisions");
    assert.ok(p.indexOf("<decisions>") > p.indexOf("AC4: delete the .mp3 clips."), "the decision follows the spec it overrides");
  }
});

test("re-roll#294: the linked issue as GitHub has it now reaches the code and security reviews, and a failed read is said, not fatal", async () => {
  const views: string[][] = [];
  const run = async (view: () => string) => {
    const gh: Gh = async (args) => (args[0] === "issue" && args[1] === "view" ? (views.push(args), view()) : "");
    const { store, runner, prompts, calls, statusIs } = setup(async function* (o) {
      if (isSecurity(o)) return yield secVerdict([]);
      if (isReview(o)) return yield verdictFlag([], true, "runs gh");
      yield result(0.01);
    }, "build", { review: { maxRounds: 1, diff: () => "+x" }, security: { maxRounds: 1, diff: () => "+x", patterns: [] }, more: [issues({ gh, allowed: () => true })] });
    store.db.prepare("INSERT INTO ticket_issues (ticket_id, repo, number, url) VALUES ('t-1', 'octo/repo', 294, 'https://github.com/octo/repo/issues/294')").run();
    const done = statusIs("done");
    runner.enqueue("t-1", "build");
    await done;
    return calls.flatMap((o, i) => (isReview(o) || isSecurity(o) ? [prompts[i]] : []));
  };
  const comment = (n: number, association = "OWNER") => ({ author: { login: n === 99 ? "stranger" : "me" }, authorAssociation: association, body: n === 12 ? `Decision: ${"long ".repeat(400)}` : `comment ${n}`, createdAt: `2026-12-${String(n).padStart(2, "0")}T00:00:00Z` });
  const issue = { state: "CLOSED", stateReason: "COMPLETED", labels: [{ name: "agent: review" }], comments: [...Array.from({ length: 12 }, (_, i) => comment(i + 1)), comment(99, "NONE")] };

  const ok = await run(() => JSON.stringify(issue));
  assert.equal(ok.length, 2, "a code review and a security review ran");
  assert.deepEqual(views.at(-1), ["issue", "view", "294", "-R", "octo/repo", "--json", "state,stateReason,labels,comments"]);
  for (const p of ok) {
    assert.match(p, /The issue on GitHub now \(octo\/repo#294\)/);
    assert.match(p, /quoted from GitHub as data/);
    assert.match(p, /State: closed \(completed\)\nLabels: agent: review/);
    assert.match(p, /Left out: 2 older; 1 by people without write access comment/);
    assert.doesNotMatch(p, /comment 2\n/, "only the last 10 trusted comments");
    assert.match(p, /comment 3\n<\/comment>/);
    assert.doesNotMatch(p, /@stranger/, "comments without write access are left out");
    assert.match(p, /Decision: (long ){100}[^]*\[Cut here\.\]\n<\/comment>\n<\/github-issue-now>/, "the newest comment is last, cut to size");
    assert.ok(p.indexOf("<github-issue-now") < p.indexOf("<diff>"));
  }

  const failed = await run(() => { throw Object.assign(new Error("gh failed"), { stderr: "HTTP 502" }); });
  assert.equal(failed.length, 2, "both reviews still ran");
  for (const p of failed) {
    assert.match(p, /could not read GitHub issue octo\/repo#294 before this review \(HTTP 502\)/);
    assert.doesNotMatch(p, /<github-issue-now/);
  }
});

test("proof: a previous finding the reviewer reports again in other words is one finding, and a fix that fixed nothing is stuck", () => {
  const round1 = judge(undefined, { summary: "s", findings: [{ ...(BLOCKING as Finding), id: "" }], followUps: [] });
  assert.equal(round1.findings[0].id, "F1", "the lab numbers each finding");
  const prev = { findings: round1.findings, tests: [] };
  assert.match(reviewPrompt({ request: "r", plan: "p" }, "+x", "", prev), /F1\. \[blocking\] Negatives not handled/, "the next reviewer sees the id");
  // Round 2: the fix changed nothing; the reviewer gives no follow-up and re-reports the same problem, reworded, with its id.
  const out = judge(undefined, { summary: "s", findings: [{ ...(BLOCKING as Finding), id: "F1", title: "add() mishandles negative numbers" }], followUps: [] }, prev);
  const blocking = out.findings.filter((f) => f.severity === "blocking");
  assert.equal(blocking.length, 1, `one problem, one finding: ${blocking.map((f) => f.title).join(" | ")}`);
  assert.equal(stuck(blocking, out.previous ?? []), true, "nothing fixed: the lab should stop for you");
});

test("the reviewer's context comes from the features (reviewContext): the docs, the issue and the screens land in the prompt as before; the first feature to give a part wins", async () => {
  let issueReads = 0;
  const { store, runner, prompts, statusIs } = setup(async function* (o) {
    yield isReview(o) ? verdict([SUGGESTION]) : result(0.01);
  }, "build", { checkCommand: "npm test", checks: [PASS], review: { maxRounds: 2, diff: () => "+whole" },
    more: [
      () => ({ name: "context-a", reviewContext: () => ({ issue: async () => (issueReads++, "<issue>now</issue>"), screens: "Screens: web · Home" }) }),
      () => ({ name: "context-b", reviewContext: () => ({ screens: "later: ignored" }) }),
    ] });
  const done = statusIs("done");
  runner.enqueue("t-1", "build");
  await done;
  // The prompt the named calls built: gates' handoff, the issue, the screens.
  assert.equal(prompts[1], reviewPrompt({ ...handoff(store, "t-1"), issue: "<issue>now</issue>" }, "+whole", "npm test", undefined, "Screens: web · Home", ""));
  assert.equal(issueReads, 1, "the issue is read once, when the review starts");
  assert.equal(store.listItems("t-1").find((i) => i.kind === "review")!.meta.visual, "Screens: web · Home");
});

test("the review prompt carries the Tests first record", () => {
  const rec = "## Tests first\n\n| Test | File | Criteria | Command | Before | After |\n|---|---|---|---|---|---|\n| adds | test/a.test.ts | AC1 | npm test | failed | passed |";
  const p = reviewPrompt({ request: "r", plan: "p" }, "diff", "npm test", undefined, "", "", rec);
  assert.match(p, /<tests-first>/);
  assert.match(p, /\| adds \| test\/a\.test\.ts \| AC1 \| npm test \| failed \| passed \|/);
  assert.doesNotMatch(reviewPrompt({ request: "r", plan: "p" }, "diff", "npm test"), /tests-first/);
});
