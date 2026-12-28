import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import { openStore, type Ticket } from "../../../src/core/store.ts";
import type { CheckResult } from "../../../src/core/sandbox.ts";
import { renderVerification } from "../../../src/features/checks/index.ts";
import { committedRepo, FAIL, makeLab, msg, PASS, PLAN, planCheck, planResult, postRoute, result, setup, SPEC, specResult, testsResult, until } from "../../lab.ts";

const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const commits = (cwd: string) => Number(git(cwd, "rev-list", "--count", "HEAD"));

type Written = { name: string; file: string; command: string; criteria: string[] };
const written = (name: string, file: string, command: string, criteria = ["AC1"]): Written => ({ name, file, command, criteria });
const A = written("adds", "test/a.test.js", "node --test test/a.test.js");
const B = written("subtracts", "test/b.test.js", "node --test test/b.test.js", ["AC2"]);
const put = (cwd: string, file: string, text = "test('x', () => {});\n") => {
  fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
  fs.writeFileSync(path.join(cwd, file), text);
};
const ERROR = msg({ type: "result", subtype: "error_during_execution", errors: ["boom"], total_cost_usd: 0.01, num_turns: 1, session_id: "s-t" });
const kindOf = (o: Options) => {
  const keys = Object.keys((o.outputFormat as any)?.schema?.properties ?? {});
  return keys.includes("spec") ? "spec" : keys.includes("checkCommand") ? "plan" : keys.includes("criteria") ? "plancheck" : keys.includes("written") ? "tests" : "build";
};
const out = (exitCode: number, output = ""): CheckResult => ({ exitCode, output, timedOut: false, durationMs: 1 });

interface Flow {
  checkCommand?: string;
  tasks?: unknown[];
  auto?: boolean;
  worktree?: string;
  agentSandbox?: NonNullable<Parameters<typeof makeLab>[0]["agentSandbox"]>;
  /** The test step's nth run: writes its files, answers with the list (or "error"). */
  tests: (n: number, cwd: string, o: Options) => Written[] | "error" | Promise<Written[] | "error">;
  /** A command's nth run, and how many build or fix runs came before: the test commands fail until the build ran. */
  check?: (command: string, nth: number, runs: number) => CheckResult;
  build?: (o: Options, cwd: string, runs: number) => void | Promise<void>;
}

/** A ticket from the spec on, with tests first installed: spec → plan → plan check → tests → build. */
function flow(f: Flow) {
  const worktree = f.worktree ?? fs.realpathSync.native(committedRepo());
  const st = { runs: 0, tests: 0 };
  const ran: { command: string; runs: number }[] = [];
  const base = commits(worktree);
  const e = setup(async function* (o) {
    const kind = kindOf(o);
    if (kind === "spec") yield specResult(SPEC);
    else if (kind === "plan") yield planResult(f.checkCommand ?? "npm test", f.tasks);
    else if (kind === "plancheck") yield planCheck(true);
    else if (kind === "tests") {
      const w = await f.tests(++st.tests, o.cwd!, o);
      yield w === "error" ? ERROR : testsResult(w);
    } else {
      st.runs++;
      await f.build?.(o, o.cwd!, st.runs);
      yield result(0.02);
    }
  }, "spec", {
    testsFirst: true, worktree, autoApprove: f.auto, agentSandbox: f.agentSandbox,
    runCheck: async (command) => {
      ran.push({ command, runs: st.runs });
      const nth = ran.filter((r) => r.command === command).length;
      return f.check ? f.check(command, nth, st.runs) : command === "npm test" || st.runs > 0 ? PASS : FAIL;
    },
  });
  if (f.agentSandbox) e.store.db.prepare("UPDATE tickets SET repo = ? WHERE id = 't-1'").run(worktree); // the sandbox reads the repo's .git
  const statuses: string[] = [];
  e.events.on("ticket", (t: Ticket) => statuses.push(t.status));
  /** Starts the ticket; with approval, the spec waits for you and is approved here. */
  const go = async () => {
    if (f.auto) return e.runner.enqueue("t-1", "spec it");
    const review = e.statusIs("spec_review");
    e.runner.enqueue("t-1", "spec it");
    await review;
    e.runner.reviewSpec("t-1", true, "");
  };
  const items = () => e.store.listItems("t-1");
  const record = () => e.runner.feature("testsfirst")!.record(items());
  const kinds = () => e.calls.map(kindOf);
  const skips = () => items().filter((i) => i.kind === "testsfirst" && i.meta.step === "skipped").map((i) => String(i.meta.reason));
  const rounds = () => items().filter((i) => i.meta.step === "round");
  return { ...e, worktree, st, ran, base, go, items, record, kinds, statuses, skips, rounds, prompt: (i: number) => e.prompts[i] };
}

/** What the build run saw of git: the last commit's subject and files. */
const headNow = (cwd: string) => ({ subject: git(cwd, "log", "-1", "--format=%s"), files: git(cwd, "show", "--name-only", "--format=", "HEAD").split("\n").filter(Boolean).sort() });

test("the test step runs in a fresh session between the plan and the build", async () => {
  const f = flow({ tests: (_n, cwd) => (put(cwd, A.file), [A]) });
  const done = f.statusIs("done");
  await f.go();
  await done;
  const k = f.kinds();
  assert.deepEqual(k.filter((x) => x !== "spec"), ["plan", "plancheck", "tests", "build"], "tests comes after the plan check and before any build");
  const i = k.indexOf("tests");
  assert.equal(f.calls[i].resume, undefined, "a new session");
  assert.ok(f.prompt(i).includes(SPEC) && f.prompt(i).includes(PLAN), "the approved spec and plan");
  assert.match(f.prompt(i), /TESTS FIRST/);
  const defaults = makeLab({ store: openStore(":memory:"), testsFirst: true }).core.models.defaults.tests;
  assert.equal(defaults.tier, "balanced");
  assert.equal(defaults.effort, "medium");
});

test("the test step writes tests only", async () => {
  let denied: any, allowed: any, tools: unknown;
  const f = flow({
    tests: async (_n, cwd, o) => {
      const ctx = { signal: o.abortController!.signal, toolUseID: "u" } as any;
      denied = await o.canUseTool!("Write", { file_path: path.join(cwd, "src/app.ts"), content: "x" }, ctx);
      allowed = await o.canUseTool!("Write", { file_path: path.join(cwd, "test/app.test.ts"), content: "x" }, ctx);
      tools = o.tools;
      return [];
    },
  });
  const done = f.statusIs("done");
  await f.go();
  await done;
  assert.equal(denied.behavior, "deny");
  assert.match(denied.message, /tests only/);
  assert.ok(!fs.existsSync(path.join(f.worktree, "src/app.ts")), "the file is unchanged");
  assert.equal(allowed.behavior, "allow");
  assert.ok(!f.items().some((i) => i.kind === "request"), "no request for either");
  assert.ok(!(tools as string[]).includes("Bash") && !(tools as string[]).includes("AskUserQuestion"));
});

test("skips: no check command", async () => {
  const f = flow({ checkCommand: "", tests: () => assert.fail("no test step") });
  const done = f.statusIs("done");
  await f.go();
  await done;
  assert.ok(!f.kinds().includes("tests"));
  assert.equal(f.ran.length, 0, "no test command");
  assert.equal(commits(f.worktree), f.base, "no commit");
  assert.match(f.skips().join(), /no check command/);
  assert.ok(f.kinds().includes("build"));
  // AC11: verification.md says it was skipped, and why.
  const md = renderVerification(f.store.getTicket("t-1")!, f.items(), f.record());
  assert.match(md ?? "", /## Tests first[\s\S]*Skipped: there is no check command\./);
});

test("skips: no tests to write", async () => {
  const f = flow({ tests: () => [] });
  const done = f.statusIs("done");
  await f.go();
  await done;
  assert.equal(f.ran.filter((r) => r.runs === 0).length, 0, "no command before the build");
  assert.equal(commits(f.worktree), f.base);
  assert.match(f.skips().join(), /no tests to write/);
  assert.ok(f.kinds().includes("build"));
});

test("skips: item by item", async () => {
  const tasks = [1, 2, 3].map((n) => ({ title: `Item ${n}`, does: "x", criteria: ["AC1"], checkCommand: "npm test" }));
  const f = flow({ tasks, tests: () => assert.fail("no test step") });
  await f.go();
  await until(() => f.kinds().includes("build"), "the first item's run");
  assert.ok(!f.kinds().includes("tests"));
  assert.match(f.skips().join(), /item by item/);
  assert.match(f.prompt(f.kinds().indexOf("build")), /item 1/i);
  assert.equal(f.ran.filter((r) => r.runs === 0).length, 0, "no command before the first item's run");
  assert.equal(commits(f.worktree), f.base);
});

test("every test fails: one run per command, one commit before the build", async () => {
  let built: ReturnType<typeof headNow> | undefined;
  const f = flow({
    tests: (_n, cwd) => (put(cwd, A.file), put(cwd, B.file), [A, B]),
    build: (_o, cwd) => void (built ??= headNow(cwd)),
  });
  const done = f.statusIs("done");
  await f.go();
  await done;
  const before = f.ran.filter((r) => r.runs === 0).map((r) => r.command);
  assert.deepEqual(before.toSorted(), [A.command, B.command].toSorted(), "each command once before the build");
  assert.deepEqual(built!.files, [A.file, B.file], "exactly the two test files");
  assert.match(built!.subject, /tests first/);
  assert.equal(commits(f.worktree), f.base + 1);
  assert.deepEqual((f.rounds().at(-1)!.meta.rows as { before: string }[]).map((r) => r.before), ["failed", "failed"]);
  // AC10 and AC11: the record has a row for each, with the result after the build.
  const t = f.store.getTicket("t-1")!;
  const md = renderVerification(t, f.items(), f.record())!;
  assert.match(md, /## Tests first/);
  assert.equal([...md.matchAll(/\| failed \| passed \|/g)].length, 2);
  for (const w of [A, B]) assert.ok(md.includes(`| ${w.name} | \`${w.file}\` | ${w.criteria[0]} | \`${w.command}\``));
  assert.deepEqual(f.items().filter((i) => i.kind === "check" && i.meta.scope === "tests first").map((c) => c.meta.command), [A.command, B.command], "each runs again after the checks pass");
});

test("a passing test goes back to the test step", async () => {
  let atSecond: { builds: number; commits: number } | undefined;
  const f = flow({
    tests: (n, cwd) => {
      if (n === 2) atSecond = { builds: f.st.runs, commits: commits(cwd) };
      return put(cwd, A.file), put(cwd, B.file), [A, B];
    },
    check: (command, nth, runs) => (runs > 0 || command === "npm test" ? PASS : command === A.command && nth === 1 ? out(0, "A ran fine, nothing failed") : FAIL),
  });
  const done = f.statusIs("done");
  await f.go();
  await done;
  const second = f.kinds().indexOf("tests", f.kinds().indexOf("tests") + 1);
  assert.equal(f.calls[second].resume, "s-t", "the test step's own session");
  assert.match(f.prompt(second), /`adds`[^\n]*: passed/);
  assert.match(f.prompt(second), /A ran fine, nothing failed/);
  assert.doesNotMatch(f.prompt(second), /`subtracts`/, "only the test that didn't fail");
  assert.deepEqual(atSecond, { builds: 0, commits: f.base }, "no commit and no build before the second answer");
  assert.equal(commits(f.worktree), f.base + 1);
  assert.equal(f.kinds().filter((x) => x === "tests").length, 2);
});

test("still passing after 2 send-backs: Needs you, reply, build anyway", async () => {
  const f = flow({
    tests: (_n, cwd) => (put(cwd, A.file), [A]),
    check: (command, _n, runs) => (runs > 0 || command === "npm test" ? PASS : out(0, "still passes")),
  });
  const testRuns = () => f.kinds().filter((x) => x === "tests").length;
  const needs = f.statusIs("tests_review");
  await f.go();
  await needs;
  assert.equal(testRuns(), 3, "the first run and 2 send-backs");
  assert.ok(!f.kinds().includes("build"));
  assert.equal(commits(f.worktree), f.base);
  const listed = f.items().findLast((i) => i.kind === "testsfirst" && i.meta.step === "round")!;
  assert.match(listed.text, /adds/);

  // A reply goes back to the test step, with 2 send-backs again.
  const again = f.statusIs("tests_review");
  f.runner.enqueue("t-1", "Make it fail", { resume: true });
  await again;
  assert.equal(testRuns(), 6);
  const reply = f.kinds().indexOf("tests", f.kinds().indexOf("tests") + 3);
  assert.equal(f.calls[reply].resume, "s-t");
  assert.match(f.prompt(reply), /Make it fail/);

  const done = f.statusIs("done");
  await postRoute(f.runner, "tests/build-anyway");
  await done;
  assert.equal(commits(f.worktree), f.base + 1, "the tests are committed as they are");
  assert.match(f.record()!, /passed before, built anyway/);
  await assert.rejects(async () => postRoute(f.runner, "tests/build-anyway"), (e: { status?: number }) => e.status === 409);
});

test("still passing on auto-approve builds anyway, without asking", async () => {
  const f = flow({
    auto: true,
    tests: (_n, cwd) => (put(cwd, A.file), [A]),
    check: (command, _n, runs) => (runs > 0 || command === "npm test" ? PASS : out(0, "still passes")),
  });
  const done = f.statusIs("done");
  await f.go();
  await done;
  assert.equal(f.kinds().filter((x) => x === "tests").length, 3);
  assert.ok(f.kinds().includes("build"));
  assert.ok(f.items().some((i) => i.kind === "auto" && /builds anyway/.test(i.text)), "the conversation says so");
  assert.ok(!f.statuses.includes("tests_review") && !f.statuses.includes("needs_input"), "never Needs you");
  assert.match(f.record()!, /passed before, built anyway/);
});

test("a shared command runs once; a failing run checks all together, a passing one sends all back", async () => {
  const three = [written("one", "test/one.test.js", "npm test"), written("two", "test/two.test.js", "npm test"), written("three", "test/three.test.js", "npm test")];
  const files = (cwd: string) => (three.forEach((t) => put(cwd, t.file)), three);
  const failing = flow({ tests: (_n, cwd) => files(cwd), check: (_c, _n, runs) => (runs > 0 ? PASS : FAIL) });
  const done = failing.statusIs("done");
  await failing.go();
  await done;
  assert.equal(failing.ran.filter((r) => r.runs === 0).length, 1, "ran once before the build");
  assert.equal([...failing.record()!.matchAll(/failed, checked together/g)].length, 3);
  assert.match(failing.record()!, /Checked together: `npm test` ran once for/);

  const passing = flow({ tests: (_n, cwd) => files(cwd), check: (_c, nth, runs) => (runs > 0 ? PASS : nth === 1 ? out(0, "everything passes") : FAIL) });
  const done2 = passing.statusIs("done");
  await passing.go();
  await done2;
  const second = passing.kinds().lastIndexOf("tests");
  assert.equal(passing.kinds().filter((x) => x === "tests").length, 2, "all three went back in one send-back");
  for (const t of three) assert.ok(passing.prompt(second).includes(`\`${t.name}\``), t.name);
});

test("couldn't run: a timeout goes back; a blocked host or a command that can't start doesn't", async () => {
  const timeout = flow({
    tests: (_n, cwd) => (put(cwd, A.file), [A]),
    check: (command, nth, runs) => (runs > 0 || command === "npm test" ? PASS : nth === 1 ? { ...FAIL, timedOut: true, exitCode: null } : FAIL),
  });
  const done = timeout.statusIs("done");
  await timeout.go();
  await done;
  const second = timeout.kinds().lastIndexOf("tests");
  assert.match(timeout.prompt(second), /couldn't run: timed out/);

  const cases = [
    { name: "blocked host", result: out(1, "fatal: unable to access 'https://github.com/o/r.git/': CONNECT tunnel failed, response 403\n<sandbox_violations>\ndeny network-outbound github.com:443 (host is not on the allow list)\n</sandbox_violations>"), note: /VERIFY_ALLOWED_DOMAINS/ },
    { name: "can't start", result: out(127, "sh: nope: command not found"), note: /command couldn't start/ },
  ];
  for (const c of cases) {
    const check = (command: string, _n: number, runs: number) => (runs > 0 || command === "npm test" ? PASS : c.result);
    const f = flow({ tests: (_n, cwd) => (put(cwd, A.file), [A]), check });
    const needs = f.statusIs("tests_review");
    await f.go();
    await needs;
    assert.equal(f.kinds().filter((x) => x === "tests").length, 1, `${c.name}: not sent back`);
    assert.ok(f.items().some((i) => i.kind === "error" && c.note.test(i.text)), c.name);
    assert.ok(!f.kinds().includes("build"));

    const auto = flow({ auto: true, tests: (_n, cwd) => (put(cwd, A.file), [A]), check });
    const done = auto.statusIs("done");
    await auto.go();
    await done;
    assert.equal(auto.kinds().filter((x) => x === "tests").length, 1);
    assert.ok(auto.kinds().includes("build"), `${c.name}: the build starts on auto-approve`);
    assert.match(auto.record()!, /couldn't run/);
    assert.ok(!auto.statuses.includes("tests_review"));
  }
});

test("committed tests are protected in the build; other test files are not", async () => {
  const worktree = fs.realpathSync.native(committedRepo());
  put(worktree, "test/other.test.js", "test('o', () => {});\ntest('p', () => {});\n");
  git(worktree, "add", "-A");
  git(worktree, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "other");
  const app = "test/app.test.js";
  const results: Record<string, any> = {};
  let sandbox: Options["sandbox"];
  const f = flow({
    worktree,
    agentSandbox: { allowedDomains: [], env: {}, home: path.dirname(worktree) },
    tests: (_n, cwd) => (put(cwd, app, "test('a', () => {});\ntest('b', () => {});\n"), [written("app", app, "node --test test/app.test.js")]),
    build: async (o, cwd) => {
      sandbox = o.sandbox;
      const ctx = { signal: o.abortController!.signal, toolUseID: "u" } as any;
      const file = path.join(cwd, app);
      const asked = f.nextRequest();
      const change = o.canUseTool!("Edit", { file_path: file, old_string: "test('a', () => {});", new_string: "test('a', () => { /* weaker */ });" }, ctx);
      const req = await asked;
      results.asked = req.text;
      f.runner.answer(req.id, { allow: false });
      results.changed = await change;
      results.append = await o.canUseTool!("Edit", { file_path: file, old_string: "test('b', () => {});\n", new_string: "test('b', () => {});\ntest('c', () => {});\n" }, ctx);
      results.other = await o.canUseTool!("Edit", { file_path: path.join(cwd, "test/other.test.js"), old_string: "test('o', () => {});", new_string: "test('o', () => { /* edited */ });" }, ctx);
    },
  });
  const done = f.statusIs("done");
  await f.go();
  await done;
  assert.match(results.asked, /A run wants to change a test written before the build/);
  assert.equal(results.changed.behavior, "deny");
  assert.equal(results.append.behavior, "allow");
  assert.equal(results.other.behavior, "allow", "a test file the test step didn't write keeps the build's rules");
  assert.ok(f.items().filter((i) => i.kind === "request").every((i) => /written before the build/.test(i.text)), "only the changing Edit asked");
  assert.ok(sandbox?.filesystem?.denyWrite?.includes(path.join(worktree, app)), "read-only to the sandboxed Bash");
  assert.ok(!sandbox?.filesystem?.denyWrite?.includes(path.join(worktree, "test/other.test.js")));

  // On auto-approve nobody is asked: the changing Edit is denied and kept on record.
  const auto = flow({
    auto: true,
    tests: (_n, cwd) => (put(cwd, app, "test('a', () => {});\n"), [written("app", app, "node --test test/app.test.js")]),
    build: async (o, cwd) => {
      results.auto = await o.canUseTool!("Edit", { file_path: path.join(cwd, app), old_string: "test('a', () => {});", new_string: "test('a', () => { /* weaker */ });" }, { signal: o.abortController!.signal, toolUseID: "u" } as any);
    },
  });
  const done2 = auto.statusIs("done");
  await auto.go();
  await done2;
  assert.equal(results.auto.behavior, "deny");
  const req = auto.items().find((i) => i.kind === "request")!;
  assert.equal(req.meta.state, "denied");
  assert.match(req.text, /written before the build/);

  // The run that resolves a merge conflict in that file may change it.
  const done3 = auto.statusIs("done");
  auto.runner.enqueue("t-1", "resolve conflicts", { resume: true, fix: true, conflicts: [app] });
  await done3;
  assert.equal(results.auto.behavior, "allow");
});

test("after the checks pass, each test-first command runs again; a failure is a fix round", async () => {
  const ok = flow({ tests: (_n, cwd) => (put(cwd, A.file), put(cwd, B.file), [A, B]) });
  const done = ok.statusIs("done");
  await ok.go();
  await done;
  const again = ok.items().filter((i) => i.kind === "check" && i.meta.scope === "tests first");
  assert.deepEqual(again.map((c) => [c.meta.command, c.meta.passed]), [[A.command, true], [B.command, true]]);
  assert.match(ok.record()!, /\| failed \| passed \|/);

  // The command fails after the build: a fix run with its output, then the next check is round 1.
  const bad = flow({
    tests: (_n, cwd) => (put(cwd, A.file), [A]),
    check: (command, _n, runs) => (command === "npm test" ? PASS : runs === 1 ? out(1, "A still fails after the build") : runs > 1 ? PASS : FAIL),
  });
  const done2 = bad.statusIs("done");
  await bad.go();
  await done2;
  const fix = bad.prompt(bad.calls.length - 1);
  assert.match(fix, /A still fails after the build/);
  assert.equal(bad.calls[bad.calls.length - 1].resume, "s-1", "a fix round in the build's session");
  const checks = bad.items().filter((i) => i.kind === "check");
  assert.deepEqual(checks.map((c) => [c.meta.scope, c.meta.passed, c.meta.fixRound]), [[null, true, 0], ["tests first", false, 0], [null, true, 1], ["tests first", true, 1]]);
});

test("a failed test-step run stops at Failed and a retry resumes the test step", async () => {
  const f = flow({ tests: (n) => (n === 1 ? "error" : []) });
  const failed = f.statusIs("failed");
  await f.go();
  await failed;
  assert.ok(!f.kinds().includes("build"));
  const done = f.statusIs("done");
  f.runner.enqueue("t-1", "go on", { resume: true });
  await done;
  const second = f.kinds().lastIndexOf("tests");
  assert.equal(f.calls[second].resume, "s-t");
  assert.ok("written" in (f.calls[second].outputFormat as any).schema.properties);
});
