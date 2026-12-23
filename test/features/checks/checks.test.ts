import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { renderVerification, treeOf } from "../../../src/features/checks/index.ts";
import { ciCheckInstructions, ciInstructions, ciPlanOutput, parseCiOnly, renderCiOnly, type CiOnlyStep } from "../../../src/features/checks/ci.ts";
import type { Item, Ticket } from "../../../src/core/store.ts";
import { blockedHosts, cantStart, type RunCheck } from "../../../src/features/checks/sandbox.ts";
import { openStore } from "../../../src/core/store.ts";
import { mergeBaseInto } from "../../../src/core/worktree.ts";
import { createTicket, makeLab, MODELS, PASS, FAIL, setup, result } from "../../lab.ts";

test("no agreed command: the build finishes without checks", async () => {
  const { runner, checkCalls, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "" });
  const done = statusIs("done");
  runner.enqueue("t-1", "build", { resume: true });
  await done;
  assert.equal(checkCalls.length, 0);
});

test("failing checks go back to the agent, which fixes them in the same session", async () => {
  const { store, runner, calls, prompts, checkCalls, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL, FAIL, PASS] });
  const done = statusIs("done");
  runner.enqueue("t-1", "build", { resume: true });
  await done;

  assert.equal(checkCalls.length, 3);
  assert.equal(calls.length, 3, "the build, then two fix runs");
  assert.equal(calls[1].resume, "s-1");
  assert.match(prompts[1], /exit code 1/);
  assert.match(prompts[1], /expected 5, got -1/, "the agent sees the failure output");
  const checks = store.listItems("t-1").filter((i) => i.kind === "check");
  assert.deepEqual(checks.map((c) => [c.meta.passed, c.meta.fixRound]), [[false, 0], [false, 1], [true, 2]]);
});

test("only the last fix round escalates to the plan model", async () => {
  const { calls, runner, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL], maxFixRounds: 2 });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build");
  await waiting;
  assert.deepEqual(calls.map((c) => c.model), ["sonnet", "sonnet", "opus"], "build, fix 1, fix 2 (the last)");
  assert.deepEqual(calls.map((c) => c.resume), [undefined, "s-1", "s-1"], "fixes stay in the build's session");
});

test("after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round", async () => {
  const { runner, calls, checkCalls, statusIs, store } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL], maxFixRounds: 2 });
  let waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(checkCalls.length, 3, "the first check, then one after each of 2 fixes");
  assert.equal(calls.length, 3);

  waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "The fixture path is wrong, look at test/setup.ts", { resume: true }); // what a follow-up message does
  await waiting;
  assert.equal(checkCalls.length, 6, "your message gets its own maxFixRounds");

  assert.ok(runner.cancel("t-1"), "cancel from checks_failed");
  assert.equal(store.getTicket("t-1")!.status, "cancelled");
});

test("a timed-out check counts as failed", async () => {
  const { runner, prompts, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [{ ...FAIL, exitCode: null, timedOut: true }], maxFixRounds: 1 });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.match(prompts[1], /timed out/);
});

test("cancelling while checks run stops them and cancels the ticket", async () => {
  let started!: () => void;
  const running = new Promise<void>((r) => (started = r));
  const slowCheck: RunCheck = (_c, _w, _r, signal) =>
    new Promise((resolve) => {
      started();
      signal.addEventListener("abort", () => resolve({ ...FAIL, exitCode: null }));
    });
  const { store, runner, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", runCheck: slowCheck });
  const cancelled = statusIs("cancelled");
  runner.enqueue("t-1", "build", { resume: true });
  await running;
  assert.equal(store.getTicket("t-1")!.status, "checking");
  assert.ok(runner.cancel("t-1"));
  await cancelled;
  assert.ok(!store.listItems("t-1").some((i) => i.kind === "check"), "a killed check is not a result");
});

/** A git repo with one commit: a worktree the fingerprint can read. */
function repo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-checks-"));
  const git = (...a: string[]) => execFileSync("git", a, { cwd: dir, stdio: "ignore" });
  git("init", "-q");
  fs.writeFileSync(path.join(dir, "math.js"), "export const add = (a, b) => a - b;\n");
  fs.writeFileSync(path.join(dir, ".gitignore"), "node_modules/\n");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init");
  return dir;
}

test("treeOf: changes with tracked and new files, not with ignored ones or the agent's index", async () => {
  const dir = repo();
  const t0 = (await treeOf(dir))!;
  assert.match(t0, /^[0-9a-f]{40,64}$/);
  fs.mkdirSync(path.join(dir, "node_modules"));
  fs.writeFileSync(path.join(dir, "node_modules", "x.js"), "");
  assert.equal(await treeOf(dir), t0, "ignored files don't count");
  fs.writeFileSync(path.join(dir, "new.test.js"), "");
  const realIndex = path.join(dir, ".git", "index");
  const before = { bytes: fs.readFileSync(realIndex), mtimeMs: fs.statSync(realIndex).mtimeMs };
  const t1 = (await treeOf(dir))!;
  assert.deepEqual(fs.readFileSync(realIndex), before.bytes, "the agent's index content is untouched");
  assert.equal(fs.statSync(realIndex).mtimeMs, before.mtimeMs, "the agent's index time is untouched");
  assert.notEqual(t1, t0, "a new file counts");
  assert.equal(execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" }), "?? new.test.js\n", "the agent's index is untouched");
  fs.writeFileSync(path.join(dir, "math.js"), "export const add = (a, b) => a + b;\n");
  assert.notEqual(await treeOf(dir), t1, "an edit counts");
  assert.equal(await treeOf(path.join(os.tmpdir(), "not-a-repo-" + Date.now())), undefined);
});

test("treeOf: a same-size edit in the index's own second still counts (racy git)", async () => {
  const dir = repo();
  const git = (...a: string[]) => execFileSync("git", a, { cwd: dir, stdio: "ignore" });
  // Compare only whole-second mtime and size, so the racy check is the only thing that can catch the edit.
  git("config", "core.trustctime", "false");
  git("config", "core.checkStat", "minimal");
  const X = Math.floor(Date.now() / 1000) - 10; // a whole second in the past: it can be set again exactly
  const file = path.join(dir, "math.js");
  fs.utimesSync(file, X, X);
  git("update-index", "-q", "--refresh"); // the index records math.js at X
  const index = path.join(dir, ".git", "index");
  fs.utimesSync(index, X, X); // the index looks written in the same second as math.js: racy
  const before = (await treeOf(dir))!;
  const old = fs.statSync(file).size;
  fs.writeFileSync(file, "export const add = (a, b) => a + b;\n");
  fs.utimesSync(file, X, X);
  assert.equal(fs.statSync(file).size, old, "same size");
  assert.equal(fs.statSync(file).mtimeMs, X * 1000, "same mtime as the index entry");
  assert.notEqual(await treeOf(dir), before, "a same-size edit in the index's second counts");
});

function git(dir: string, ...a: string[]): string {
  return execFileSync("git", a, { cwd: dir, encoding: "utf8" });
}

test("treeOf: a same-size edit in the index's own second counts (racily clean)", async () => {
  const dir = repo();
  const file = path.join(dir, "math.js");
  const index = path.join(dir, ".git", "index");
  const T = 1_600_000_000;
  git(dir, "config", "core.trustctime", "false"); // only the mtime/size path is under test
  fs.utimesSync(file, T, T);
  git(dir, "add", "math.js");
  assert.match(git(dir, "ls-files", "--debug", "math.js"), new RegExp(`mtime: ${T}:`), "the index cached math.js at T");
  fs.utimesSync(index, T, T);
  const before = (await treeOf(dir))!;
  fs.writeFileSync(file, "export const add = (a, b) => a + b;\n");
  fs.utimesSync(file, T, T);
  assert.notEqual(await treeOf(dir), before, "a same-size edit at the index's time counts");
});

test("treeOf: leaves the agent's index alone", async () => {
  const dir = repo();
  fs.writeFileSync(path.join(dir, "new.test.js"), "");
  const status = git(dir, "status", "--porcelain"); // first: status may rewrite the index itself
  const index = path.join(dir, ".git", "index");
  const mtime = fs.statSync(index).mtimeMs;
  const bytes = fs.readFileSync(index);
  assert.match((await treeOf(dir))!, /^[0-9a-f]{40,64}$/);
  assert.equal(fs.statSync(index).mtimeMs, mtime);
  assert.deepEqual(fs.readFileSync(index), bytes);
  assert.equal(git(dir, "status", "--porcelain"), status);
});

test("treeOf: works without an index and always cleans up", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-checks-"));
  git(dir, "init", "-q");
  fs.writeFileSync(path.join(dir, "a.js"), "x\n");
  assert.ok(!fs.existsSync(path.join(dir, ".git", "index")));
  const notRepo = path.join(os.tmpdir(), "not-a-repo-" + Date.now());
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "lab-scratch-"));
  const prev = process.env.TMPDIR;
  process.env.TMPDIR = scratch; // private, so parallel test files can't add to it
  let id: string | undefined, missing: string | undefined;
  try {
    id = await treeOf(dir);
    missing = await treeOf(notRepo);
  } finally {
    if (prev === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = prev;
  }
  assert.match(id!, /^[0-9a-f]{40,64}$/);
  assert.equal(missing, undefined);
  assert.deepEqual(fs.readdirSync(scratch), [], "no temporary index left behind");
});

test("a fix round that changes no files stops the rounds: it would fail the same way", async () => {
  const worktree = repo();
  const { store, runner, calls, checkCalls, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL], maxFixRounds: 3, worktree });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(checkCalls.length, 2, "the build's check, then the one after fix 1; no fix 2 or 3");
  assert.equal(calls.length, 2);
  assert.match(store.listItems("t-1").findLast((i) => i.kind === "error")!.text, /No file changed/);
});

test("a fix round that changes no files merges the base branch's newer commits and checks again (2096, d57d)", async () => {
  const worktree = repo();
  const merges: string[] = [];
  const { store, checkCalls, calls, runner, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL, FAIL, PASS], maxFixRounds: 3, worktree, mergeBase: async (t) => (merges.push(t.id), "merged") });
  const passed = statusIs("done");
  runner.enqueue("t-1", "build", { resume: true });
  await passed;
  assert.deepEqual(merges, ["t-1"]);
  assert.equal(checkCalls.length, 3, "build's check, fix 1's, then the one after the merge");
  assert.equal(calls.length, 2, "the merge started no agent run");
  assert.match(store.listItems("t-1").find((i) => i.kind === "auto")!.text, /merged them into the branch/);
});

test("the base merge runs once per chain: still failing on the same files after it, the rounds stop", async () => {
  const worktree = repo();
  let merges = 0;
  const { store, checkCalls, runner, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL], maxFixRounds: 3, worktree, mergeBase: async () => (merges++, "merged") });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(merges, 1);
  assert.equal(checkCalls.length, 3);
  assert.match(store.listItems("t-1").findLast((i) => i.kind === "error")!.text, /No file changed/);
});

test("a base merge that conflicts stops the rounds and says the lab undid it", async () => {
  const worktree = repo();
  const { store, checkCalls, runner, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL], maxFixRounds: 3, worktree, mergeBase: async () => "conflict" });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(checkCalls.length, 2, "no check after a merge that didn't happen");
  assert.match(store.listItems("t-1").findLast((i) => i.kind === "error")!.text, /conflicted, so the lab undid it/);
});

test("mergeBaseInto: merges the base's newer commits, reports nothing new, and undoes a conflict", async () => {
  const dir = repo();
  const git = (cwd: string, ...a: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd, encoding: "utf8" }).trim();
  const base = git(dir, "symbolic-ref", "--short", "HEAD");
  const wt = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "lab-wt-")), "wt");
  git(dir, "worktree", "add", "-q", "-b", "agent/x", wt);
  assert.equal(await mergeBaseInto(dir, wt, base), "current");

  fs.writeFileSync(path.join(dir, "fixed.test.js"), "ok\n");
  git(dir, "add", "-A"); git(dir, "commit", "-qm", "fix the test on the base");
  assert.equal(await mergeBaseInto(dir, wt, base), "merged");
  assert.ok(fs.existsSync(path.join(wt, "fixed.test.js")));
  assert.equal(await mergeBaseInto(dir, wt, base), "current");

  fs.writeFileSync(path.join(wt, "math.js"), "branch\n");
  git(wt, "commit", "-qam", "branch edit");
  fs.writeFileSync(path.join(dir, "math.js"), "base\n");
  git(dir, "commit", "-qam", "base edit");
  const head = git(wt, "rev-parse", "HEAD");
  assert.equal(await mergeBaseInto(dir, wt, base), "conflict");
  assert.equal(git(wt, "rev-parse", "HEAD"), head, "the branch is as it was");
  assert.equal(git(wt, "status", "--porcelain"), "", "no merge left in progress");
});

test("a fix round that changes a file gets another round", async () => {
  const worktree = repo();
  let runs = 0;
  const { checkCalls, runner, statusIs } = setup(async function* () {
    fs.writeFileSync(path.join(worktree, "math.js"), `// try ${++runs}\n`);
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL], maxFixRounds: 2, worktree });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(checkCalls.length, 3, "all rounds ran");
});

test("an unknown fingerprint (not a repo) never stops the rounds", async () => {
  const worktree = path.join(os.tmpdir(), "not-a-repo-" + Date.now());
  const { store, checkCalls, runner, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL], maxFixRounds: 2, worktree });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(checkCalls.length, 3, "all rounds ran");
  assert.ok(!store.listItems("t-1").some((i) => i.kind === "error" && /No file changed/.test(i.text)));
});

test("after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment", async () => {
  const worktree = repo();
  const NEW = { ...FAIL, output: "a real failure, now that the dependencies are there" };
  const { prompts, checkCalls, runner, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL, FAIL, NEW], maxFixRounds: 3, worktree });
  let waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(checkCalls.length, 2, "stopped early");

  waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "Dependencies are installed now, try again", { resume: true });
  await waiting;
  assert.equal(checkCalls.length, 4, "your run's check, then fix 1's");
  assert.match(prompts[3], /a real failure, now that the dependencies are there/, "the agent saw the new output");
});

/** The retry route, called as the server would. */
const retryRoute = (runner: ReturnType<typeof setup>["runner"], id = "t-1") => {
  const route = runner.routes().find((r) => new RegExp(r.path).test(`/api/tickets/${id}/checks/retry`))!;
  return route.handle({ params: [id] } as never);
};

test("retry runs the agreed checks again without an agent run: a pass moves on", async () => {
  const { store, runner, calls, checkCalls, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL, PASS], maxFixRounds: 0 });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(calls.length, 1);

  const done = statusIs("done");
  await retryRoute(runner);
  await done;
  assert.equal(calls.length, 1, "no agent run");
  assert.equal(checkCalls.length, 2);
  assert.deepEqual(store.listItems("t-1").filter((i) => i.kind === "check").map((c) => c.meta.passed), [false, true]);
});

test("a retry after the fix rounds are used up gets exactly one more fix round; its failure stops again", async () => {
  const worktree = repo(); // nothing changes between checks: the "no file changed" guard must not block the retry's round
  const NEW = { ...FAIL, output: "still failing: new output" };
  const { store, runner, calls, prompts, checkCalls, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL, FAIL, NEW], maxFixRounds: 1, worktree });
  let waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(calls.length, 2, "the build, then fix 1 (the last)");
  assert.equal(checkCalls.length, 2);

  waiting = statusIs("checks_failed");
  await retryRoute(runner);
  await waiting;
  assert.equal(checkCalls.length, 4, "the retry's check, then the extra round's");
  assert.equal(calls.length, 3, "exactly one extra fix run");
  assert.equal(calls[2].resume, "s-1", "in the build's session, as a fix round");
  assert.match(prompts[2], /still failing: new output/, "the agent saw the retry's output");
  assert.deepEqual(store.listItems("t-1").filter((i) => i.kind === "check").map((c) => c.meta.fixRound), [0, 1, 1, 2]);
  assert.ok(!store.listItems("t-1").some((i) => i.kind === "error" && /No file changed/.test(i.text)), "the retry is not blocked by the unchanged tree");

  waiting = statusIs("checks_failed");
  await retryRoute(runner);
  await waiting;
  assert.equal(calls.length, 4, "each click buys one round, no more");
  assert.equal(checkCalls.length, 6);
});

test("retry is refused unless the checks failed", async () => {
  const { runner } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", maxFixRounds: 0 });
  await assert.rejects(async () => retryRoute(runner), (e: { status?: number }) => e.status === 409);
});

test("cancelling a retry ends the ticket as cancelled", async () => {
  let calls = 0;
  let started!: () => void;
  const running = new Promise<void>((r) => (started = r));
  const check: RunCheck = (_c, _w, _r, signal) => {
    if (++calls === 1) return Promise.resolve(FAIL);
    return new Promise((resolve) => {
      started();
      signal.addEventListener("abort", () => resolve({ ...FAIL, exitCode: null }));
    });
  };
  const { store, runner, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", runCheck: check, maxFixRounds: 0 });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  await retryRoute(runner);
  await running;
  assert.equal(store.getTicket("t-1")!.status, "checking");
  const cancelled = statusIs("cancelled");
  assert.ok(runner.cancel("t-1"));
  await cancelled;
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(store.getTicket("t-1")!.status, "cancelled");
});

test("checks_failed summary counts consecutive failures and detects the same error", async () => {
  const store = openStore(":memory:");
  const lab = makeLab({ store });
  createTicket(store, { id: "a", repo: "/r", title: "t", prompt: "p", models: MODELS, status: "checks_failed", phase: "build", branch: "b", worktree: "w", sessionId: null, checkCommand: "x", costUsd: 0, priorCostUsd: 0, createdAt: 0 });
  const check = (id: string, text: string, passed: boolean) => store.saveItem({ id, ticketId: "a", kind: "check", text, meta: { passed }, ts: 1 });
  check("1", "boom", false);
  assert.equal((lab.view(store.getTicket("a")!).summary as { line: string }).line, "checks failed");
  check("2", "boom", false);
  check("3", "boom", false);
  assert.deepEqual(lab.view(store.getTicket("a")!).summary, { line: "checks failed 3 times on the same error", action: "See what failed" });
  check("4", "other", false);
  assert.equal((lab.view(store.getTicket("a")!).summary as { line: string }).line, "checks failed 4 times");
});

// Ticket #274 spent four fix rounds on these: each was the sandbox's proxy refusing a host, not the code.
const GRADLE_403 = `      > Could not resolve org.jetbrains.kotlin:kotlin-stdlib:2.5.0.
         > Could not get resource 'https://repo.maven.apache.org/maven2/org/jetbrains/kotlin/kotlin-stdlib/2.5.0/kotlin-stdlib-2.5.0.pom'.
            > Could not GET 'https://repo.maven.apache.org/maven2/org/jetbrains/kotlin/kotlin-stdlib/2.5.0/kotlin-stdlib-2.5.0.pom'.
               > Received status code 403 from server: host is not on the allow list
BUILD FAILED in 4s
<sandbox_violations>
java(69814) deny(1) network-outbound
</sandbox_violations>`;

test("blockedHosts: the hosts a tool says the proxy refused; null when nothing was refused", async () => {
  assert.deepEqual(blockedHosts(GRADLE_403), ["repo.maven.apache.org"]);
  assert.deepEqual(blockedHosts(`Downloading https://services.gradle.org/distributions/gradle-9.8.0-bin.zip\n\nAttempt 1/1 failed. Reason: Unable to tunnel through proxy. Proxy returns "HTTP/1.1 403 host is not on the allow list"`), ["services.gradle.org"]);
  assert.deepEqual(blockedHosts("fatal: unable to access 'https://github.com/o/r.git/': CONNECT tunnel failed, response 403\n<sandbox_violations>\ndeny network-outbound github.com:443 (host is not on the allow list)\n</sandbox_violations>"), ["github.com"]);
  assert.deepEqual(blockedHosts("Proxy returns 403 host is not on the allow list"), [], "refused, host unknown");
  // A real failure whose only denial is in the sandbox's notes (npm's update check) is the code's to fix.
  assert.equal(blockedHosts("AssertionError: expected 5, got -1\n<sandbox_violations>\ndeny network-outbound registry.npmjs.org:443 (host is not on the allow list)\n</sandbox_violations>"), null);
  assert.equal(blockedHosts("BUILD FAILED"), null);
});

test("a check the sandbox's proxy refused stops for you: no fix run, and the error names the host", async () => {
  const blocked = { exitCode: 1, output: GRADLE_403, timedOut: false, durationMs: 1 };
  const { store, runner, calls, checkCalls, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "./gradlew check", checks: [blocked], maxFixRounds: 3 });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(checkCalls.length, 1);
  assert.equal(calls.length, 1, "the build only: no fix run");
  const error = store.listItems("t-1").findLast((i) => i.kind === "error")!;
  assert.match(error.text, /blocked repo\.maven\.apache\.org, which isn't in VERIFY_ALLOWED_DOMAINS/);
  assert.deepEqual(error.meta.hosts, ["repo.maven.apache.org"]);
});

test("a check command that couldn't start stops for you: no fix run, and the error quotes the line (ticket a34c)", async () => {
  const output = "Picked up JDK_JAVA_OPTIONS: x\n\nFAILURE: Build failed with an exception.\n\n* What went wrong:\nDirectory '/w/kotlin' does not contain a Gradle build.\n\nBUILD FAILED in 754ms";
  const { store, runner, calls, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "cd kotlin && ./gradlew check", checks: [{ exitCode: 1, output, timedOut: false, durationMs: 754 }], maxFixRounds: 3 });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(calls.length, 1, "the build only: no fix run");
  const error = store.listItems("t-1").findLast((i) => i.kind === "error")!;
  assert.match(error.text, /couldn't start[\s\S]*"Directory '\/w\/kotlin' does not contain a Gradle build\."/);
  for (const ok of ["sh: gradlew: command not found", "npm error Missing script: \"typecheck\"", "cd: kotlin: No such file or directory"]) assert.ok(cantStart(ok), ok);
  assert.equal(cantStart("FAIL tests/a.test.ts > adds\nexpected 5, got -1"), null, "a test that ran and failed is the code's");
  assert.equal(cantStart("<sandbox_violations>\nzsh: command not found\n</sandbox_violations>\nFAIL x"), null, "the sandbox's notes don't count");
  // Any language: the shell's exit codes for a program not found (127) or not runnable (126), whatever the tool printed.
  assert.equal(cantStart("error: no such command: `nextest`", 127), "error: no such command: `nextest`");
  assert.equal(cantStart("", 126), "exit code 126: a program can't be run");
  assert.equal(cantStart("error[E0308]: mismatched types", 101), null, "a compiler error is the code's");
});

test("a check that exits 127 (a program not found) stops for you in any language: no fix run", async () => {
  const { store, runner, calls, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "cargo nextest run", checks: [{ exitCode: 127, output: "error: no such command: `nextest`", timedOut: false, durationMs: 40 }], maxFixRounds: 3 });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(calls.length, 1, "the build only: no fix run");
  assert.match(store.listItems("t-1").findLast((i) => i.kind === "error")!.text, /couldn't start[\s\S]*"error: no such command: `nextest`"/);
});

// ---- CI: what the planner and plan check are told, and what verification.md lists ----

const T = { id: "t-1", title: "T" } as unknown as Ticket;
const item = (kind: string, meta: Record<string, unknown>, text = ""): Item => ({ id: `${kind}${Math.random()}`, ticketId: "t-1", kind, text, meta, ts: 0 }) as unknown as Item;
const STEPS: CiOnlyStep[] = [
  { step: "npm test", where: "test.yml / test (windows-latest)", triggers: ["nightly", "manual"], reason: "different OS", why: "Windows runner" },
  { step: "npm run deploy-test", where: "test.yml / api", triggers: ["pull request"], reason: "needs secrets", why: "uses secrets.API_KEY" },
];
const checkItem = () => item("check", { command: "npm test", passed: true, exitCode: 0, timedOut: false, durationMs: 1000, fixRound: 0, scope: null }, "ok");
const plan = (ciOnly: unknown, state = "approved") => item("plan", { state, ciOnly });

test("ciInstructions: tells the planner the lab's OS, that it has no network, every trigger, and to skip setup and secrets", async () => {
  const s = ciInstructions("linux", []);
  for (const w of ["Linux", "no network", "schedule", "secrets", "npm ci", "different OS", "&&"]) assert.ok(s.includes(w), w);
});

test("ciInstructions: macOS and allowed hosts", async () => {
  const s = ciInstructions("darwin", ["registry.npmjs.org"]);
  assert.ok(s.includes("macOS"));
  assert.match(s, /Checks may reach: registry\.npmjs\.org\./);
  assert.ok(!s.includes("no network"));
});

test("ciCheckInstructions: flags missed steps, wrong reasons and secrets in the check command", async () => {
  const s = ciCheckInstructions("linux", []);
  for (const w of ["Linux", "neither", "reason", "secrets"]) assert.ok(s.includes(w), w);
});

test("renderCiOnly: no CI config, none, and listed steps", async () => {
  assert.match(renderCiOnly({ found: false, steps: [] }), /^### CI only\n\nNo CI config found/);
  assert.match(renderCiOnly({ found: true, steps: [] }), /None/);
  const md = renderCiOnly({ found: true, steps: STEPS });
  assert.match(md, /different OS/);
  assert.match(md, /nightly, manual/);
  assert.match(md, /test\.yml \/ test \(windows-latest\)/);
});

test("parseCiOnly: tolerates junk", async () => {
  assert.deepEqual(parseCiOnly(null), { found: false, steps: [] });
  const c = parseCiOnly({ found: true, steps: [{ step: "x", reason: "bogus" }, { where: "no step" }] });
  assert.equal(c.steps.length, 1);
  assert.equal(c.steps[0].reason, "other");
  assert.deepEqual(c.steps[0].triggers, []);
});

test("ciPlanOutput: key ciOnly, schema requires found and steps, render matches renderCiOnly", async () => {
  const o = ciPlanOutput("linux", []);
  assert.equal(o.key, "ciOnly");
  assert.deepEqual(o.schema.required, ["found", "steps"]);
  const v = { found: true, steps: STEPS };
  assert.equal(o.render(v), renderCiOnly(v));
});

test("verification.md lists CI-only steps after the check runs", async () => {
  const md = renderVerification(T, [checkItem(), plan({ found: true, steps: STEPS })])!;
  assert.match(md, /\| # \| Time/);
  assert.match(md, /## CI only/);
  for (const s of STEPS) assert.ok(md.includes(s.step));
  assert.match(md, /nightly, manual/);
});

test("verification.md exists with only the CI-only list when no check ran", async () => {
  const md = renderVerification(T, [plan({ found: true, steps: STEPS })])!;
  assert.match(md, /No check ran/);
  assert.match(md, /## CI only/);
  assert.ok(!md.includes("| # |"));
});

test("verification.md is absent with no checks and no CI-only steps", async () => {
  assert.equal(renderVerification(T, [plan({ found: false, steps: [] })]), null);
  assert.equal(renderVerification(T, []), null);
});

test("verification.md uses the approved plan's CI-only list, not a pending revision's", async () => {
  const md = renderVerification(T, [plan({ found: true, steps: [STEPS[0]] }), plan({ found: true, steps: [STEPS[1]] }, "pending")])!;
  assert.ok(md.includes("windows-latest"));
  assert.ok(!md.includes("deploy-test"));
});
