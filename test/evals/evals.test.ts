import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { type QueryFn } from "../../src/agents/claude/index.ts";
import type { RunCheck } from "../../src/features/checks/sandbox.ts";
import type { Gh } from "../../src/core/git.ts";
import { evalMain, parseCli } from "../../evals/cli.ts";
import {
  type ComparisonDeps, type EvalRecord, compare, fetchStored, renderComment, renderTrendPage, resultName, runComparison, statusFor, toRecord,
} from "../../evals/compare.ts";
import { type RunResult, baselineRun, buildDefault, evalQuery, loadTasks, parseChoice, runEvals, summarize } from "../../evals/evals.ts";

// commit-tree (the results PR) needs an identity, and the test machine may have none.
Object.assign(process.env, { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid" });

const TASKS = path.join(import.meta.dirname, "..", "..", "evals", "tasks");
const result = (cost: number) =>
  ({ type: "result", subtype: "success", result: "ok", total_cost_usd: cost, num_turns: 3, session_id: "s" }) as unknown as SDKMessage;

/** A fake agent: `fix` decides whether it repairs add(); each build costs `cost`. */
const agent = (fix: boolean, cost = 0.1): QueryFn => ({ options }) => (async function* () {
  if (fix) fs.writeFileSync(path.join(options.cwd!, "src", "math.js"), "export const add = (a, b) => a + b;\nexport const mul = (a, b) => a * b;\n");
  yield result(cost);
})();

// Without NODE_TEST_CONTEXT: a `node --test` started inside a test run would report to this one and exit 0.
const { NODE_TEST_CONTEXT: _, ...CHILD_ENV } = process.env;
// The hidden tests, run without the sandbox: the real runner's sandbox has its own tests (checks).
const node: RunCheck = async (command, worktree) => {
  try {
    return { exitCode: 0, output: execFileSync("node", ["--test", ".eval-hidden/*.test.js"], { cwd: worktree, encoding: "utf8", stdio: "pipe", env: CHILD_ENV }), timedOut: false, durationMs: 1 };
  } catch (err) {
    return { exitCode: 1, output: String((err as { stdout?: string }).stdout ?? err), timedOut: false, durationMs: 1 };
  }
};

const settings = (query: QueryFn, extra: object = {}) => ({
  tasks: loadTasks(TASKS, ["fix-add"]), choices: [parseChoice("fast/low")], repeat: 1, budgetUsd: 5, runBudgetUsd: 1, maxTurns: 5,
  query, runCheck: node, root: fs.mkdtempSync(path.join(os.tmpdir(), "lab-eval-test-")), ...extra,
});

test("the tasks load, each with a request, a plan, its code and hidden tests", () => {
  const tasks = loadTasks(TASKS);
  assert.ok(tasks.length >= 5);
  for (const t of tasks) assert.ok(t.request && t.plan && fs.existsSync(path.join(t.dir, "hidden")), t.name);
});

test("parseChoice: tier/effort, checked", () => {
  assert.deepEqual(parseChoice("fast/low"), { tier: "fast", effort: "low" });
  assert.deepEqual(parseChoice("strong"), { tier: "strong", effort: "medium" });
  assert.throws(() => parseChoice("huge/low"), /tier/);
  assert.throws(() => parseChoice("fast/extreme"), /effort/);
});

test("a build passes only if the hidden tests pass; the agent never saw them", async () => {
  let saw = true;
  const peek: QueryFn = (args) => ((saw = fs.existsSync(path.join(args.options.cwd!, ".eval-hidden"))), agent(true)(args));
  const [good] = await runEvals(settings(peek));
  assert.equal(saw, false, "no hidden tests in the worktree while the agent works");
  assert.deepEqual([good.passed, good.status, good.costUsd, good.turns, good.task], [true, "done", 0.1, 3, "fix-add"]);
  const [bad] = await runEvals(settings(agent(false)));
  assert.equal(bad.passed, false);
  assert.match(bad.output!, /add sums/);
});

test("the budget: no new build starts once it is spent", async () => {
  const results = await runEvals(settings(agent(true, 1), { repeat: 3, budgetUsd: 1.5 }));
  assert.deepEqual(results.map((r) => r.status), ["done", "done", "skipped"]);
  assert.match(summarize(results), /\| fast\/low \(.+\) \| 2\/2 \| \$1\.000 \| 3\.0 \| \d+s \| 1 \|/);
});

test("evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied", async () => {
  let seen: Options | undefined;
  const wrapped = evalQuery(({ options }) => ((seen = options), (async function* () {})()), { PATH: "/usr/bin" }, "/home/me");
  for await (const _ of wrapped({ prompt: "p", options: { cwd: "/w", tools: ["Bash"], canUseTool: async () => ({ behavior: "allow" }) } })) void _;
  assert.deepEqual(seen!.tools, ["Bash"], "the lab's other options pass through");
  const sandbox = seen!.sandbox!;
  assert.equal(sandbox.enabled, true);
  assert.equal(sandbox.failIfUnavailable, true);
  assert.equal(sandbox.allowUnsandboxedCommands, false);
  assert.deepEqual(sandbox.network?.allowedDomains, []);
  assert.deepEqual(sandbox.filesystem?.denyRead, ["/home/me"]);
  const ask = (tool: string, input: Record<string, unknown>) => seen!.canUseTool!(tool, input, { signal: new AbortController().signal, toolUseID: "t" } as never);
  assert.equal((await ask("Edit", { file_path: "/w/a.js" }))?.behavior, "allow");
  assert.equal((await ask("Edit", { file_path: "/etc/hosts" }))?.behavior, "deny");
  assert.equal((await ask("AskUserQuestion", { questions: [] }))?.behavior, "deny");
});

// ---- Comparison mode ----

const g = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8", stdio: "pipe" }).trim();
const NAMES = ["fix-add", "lru-cache", "paginate", "parse-duration", "slugify"];
const all = (n: number) => Object.fromEntries(NAMES.map((t) => [t, n]));
const tmpDir = (p: string) => fs.mkdtempSync(path.join(os.tmpdir(), p));

/** A bare origin and a clone with one commit, pushed to main. */
function remoteRepo() {
  const dir = tmpDir("lab-eval-remote-");
  const origin = path.join(dir, "origin.git");
  const cwd = path.join(dir, "clone");
  g(dir, "init", "-q", "--bare", "-b", "main", origin);
  g(dir, "clone", "-q", origin, cwd);
  g(cwd, "checkout", "-q", "-B", "main");
  fs.writeFileSync(path.join(cwd, "README.md"), "hello\n");
  g(cwd, "add", "-A");
  g(cwd, "commit", "-qm", "first");
  g(cwd, "push", "-q", "-u", "origin", "main");
  return { dir, cwd, origin, head: g(cwd, "rev-parse", "HEAD") };
}
type Remote = ReturnType<typeof remoteRepo>;
const headOf = (r: Remote) => g(r.cwd, "rev-parse", "HEAD");

/** Stores records as main's results, as merged results PRs would. Returns the new head. */
function seedMain(r: Remote, records: EvalRecord[]): string {
  for (const rec of records) {
    const file = path.join(r.cwd, resultName(rec));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(rec));
  }
  g(r.cwd, "add", "-A");
  g(r.cwd, "commit", "-qm", "results");
  g(r.cwd, "push", "-q", "origin", "main");
  return headOf(r);
}

/** Runs of every task in `passes`: that many of each task's `repeat` runs pass; the last `skipped` runs never started. */
function fakeRuns(passes: Record<string, number>, repeat = 2, skipped = 0): RunResult[] {
  const runs = Object.entries(passes).flatMap(([task, ok]) => Array.from({ length: repeat }, (_, i): RunResult => {
    const passed = i < ok;
    return { task, tier: "balanced", effort: "medium", model: "sonnet", status: "done", passed, costUsd: 0.07, turns: 6, seconds: 14, ...(!passed && { output: "not ok 1 - add sums" }) };
  }));
  for (let i = 0; i < skipped; i++) {
    const r = runs[runs.length - 1 - i];
    Object.assign(r, { status: "skipped", passed: false, costUsd: 0, turns: 0, seconds: 0 });
    delete r.output;
  }
  return runs;
}
const rec = (runs: RunResult[], over: Partial<EvalRecord> = {}) =>
  toRecord(runs, { sha: "a".repeat(40), date: "2026-12-20T10:00:00.000Z", branch: "main", tier: "balanced", effort: "medium", model: "sonnet", repeat: 2, budgetUsd: 2, ...over });

/** A fake gh: the PR, the comments, the statuses and `pr create`, all in memory. */
function fakeGh(opts: { auth?: boolean; pr?: object; prCreateFails?: boolean } = {}) {
  const calls: string[][] = [];
  const comments = new Map<number, string>();
  const statuses: { sha: string; state: string; context: string; description: string }[] = [];
  const prCreates: string[][] = [];
  let next = 100;
  const fields = (args: string[]) => Object.fromEntries(args.flatMap((a, i) => (args[i - 1] === "-f" ? [[a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)]] : [])));
  const gh: Gh = async (args) => {
    calls.push(args);
    if (args[0] === "auth") {
      if (opts.auth === false) throw new Error("You are not logged into any GitHub hosts");
      return "";
    }
    if (args[0] === "pr" && args[1] === "view") return JSON.stringify(opts.pr);
    if (args[0] === "pr" && args[1] === "create") {
      prCreates.push(args);
      if (opts.prCreateFails) throw new Error("GraphQL: boom");
      return "https://github.com/o/r/pull/99\n";
    }
    if (args[0] === "api") {
      const p = args[1] === "-X" ? args[3] : args[1];
      const f = fields(args);
      if (args.includes("--paginate")) return [...comments].filter(([, b]) => b.startsWith("<!-- sdlcopilot-evals -->")).map(([id]) => id).join("\n");
      if (args[2] === "PATCH") comments.set(Number(p.split("/").pop()), f.body);
      else if (/\/issues\/\d+\/comments$/.test(p)) comments.set(next++, f.body);
      else if (/\/statuses\/\w+$/.test(p)) statuses.push({ sha: p.split("/").pop()!, state: f.state, context: f.context, description: f.description });
      return "";
    }
    throw new Error(`unexpected gh ${args.join(" ")}`);
  };
  return { gh, calls, comments, statuses, prCreates, apiCalls: () => calls.filter((c) => c[0] === "api") };
}
const prInfo = (r: Remote, over: object = {}) => ({ state: "OPEN", isCrossRepository: false, headRefOid: headOf(r), headRefName: "feature", ...over });

function harness(r: Remote, fg: ReturnType<typeof fakeGh>, results: RunResult[], mode: ComparisonDeps["mode"], now = "2026-12-22T10:00:00.000Z") {
  const logs: string[] = [];
  const written: EvalRecord[] = [];
  const paths: string[] = [];
  const out = tmpDir("lab-eval-out-");
  let ran = 0;
  const d: ComparisonDeps = {
    cwd: r.cwd, mode, budgetUsd: 2, gh: fg.gh, log: (l) => logs.push(l), now: () => new Date(now),
    run: async () => (ran++, { choice: buildDefault(), results }),
    writeLocal: (record) => {
      written.push(record);
      const p = path.join(out, `${written.length}.json`);
      fs.writeFileSync(p, JSON.stringify(record));
      paths.push(p);
      return p;
    },
  };
  return { d, logs, written, paths, ran: () => ran, text: () => logs.join("\n") };
}
const pr7 = { kind: "pr", pr: 7 } as const;
const nine = { ...all(2), slugify: 1 };

test("baselineRun: every task twice at the code's build default, whatever TIER_BUILD and MODEL_BALANCED say", async () => {
  const saved = { TIER_BUILD: process.env.TIER_BUILD, MODEL_BALANCED: process.env.MODEL_BALANCED, MODEL_FAST: process.env.MODEL_FAST };
  Object.assign(process.env, { TIER_BUILD: "fast:low", MODEL_BALANCED: "other", MODEL_FAST: "x" });
  try {
    const tasks = loadTasks(TASKS);
    const { choice, results } = await baselineRun({ tasks, budgetUsd: 5, runBudgetUsd: 1, maxTurns: 5, query: agent(false, 0.01), runCheck: node, root: tmpDir("lab-eval-test-") });
    assert.equal(results.length, tasks.length * 2);
    assert.ok(tasks.length >= 5);
    for (const r of results) assert.deepEqual([r.tier, r.effort, r.model], ["balanced", "medium", "sonnet"]);
    assert.deepEqual(choice, buildDefault());
    assert.deepEqual(choice, { tier: "balanced", effort: "medium", model: "sonnet" });
  } finally {
    for (const [k, v] of Object.entries(saved)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
});

test("the comparison budget: builds past the cap are skipped and the record is incomplete", async () => {
  const tasks = loadTasks(TASKS, ["fix-add", "slugify"]);
  const { choice, results } = await baselineRun({ tasks, budgetUsd: 0.1, runBudgetUsd: 1, maxTurns: 5, query: agent(false, 0.08), runCheck: node, root: tmpDir("lab-eval-test-") });
  assert.deepEqual(results.map((r) => r.status), ["done", "done", "skipped", "skipped"]);
  const record = toRecord(results, { sha: "a".repeat(40), date: "2026-12-20T10:00:00.000Z", branch: "main", ...choice, repeat: 2, budgetUsd: 0.1 });
  assert.equal(record.complete, false);
  assert.equal(record.skipped, 2);
  const status = statusFor(compare(record, null), record);
  assert.equal(status.state, "error");
  assert.match(status.description, /^\d+\/\d+.*incomplete: 2 builds skipped/);
});

test("parseCli: plain mode keeps today's options; comparison mode runs a fixed set", () => {
  const plain = parseCli(["--models", "fast/low", "--repeat", "1"]);
  assert.equal(plain.mode, "plain");
  assert.deepEqual([plain.models, plain.repeat, plain.budgetUsd, plain.runBudgetUsd, plain.maxTurns], [["fast/low"], 1, 2, 0.5, 30]);
  assert.deepEqual(parseCli([]).models, ["balanced/medium"]);
  assert.deepEqual(parseCli(["--pr", "12"]).mode, { kind: "pr", pr: 12 });
  assert.deepEqual(parseCli(["--main", "--budget", "3"]).mode, { kind: "main" });
  assert.throws(() => parseCli(["--pr", "12", "--main"]), /can't be used together/);
  assert.throws(() => parseCli(["--pr", "12", "--repeat", "3"]), /fixed set/);
  assert.throws(() => parseCli(["--main", "--models", "fast/low"]), /fixed set/);
  assert.throws(() => parseCli(["--pr", "abc"]), /must be a PR number/);
  assert.throws(() => parseCli(["--budget", "0"]), /--budget must be a positive number/);
});

test("compare: only tasks on both sides count; new ones are listed", () => {
  const base = rec(fakeRuns(Object.fromEntries(["A", "B", "C", "D", "E"].map((t) => [t, 2]))));
  const pr = rec(fakeRuns({ ...Object.fromEntries(["A", "B", "C", "D", "E"].map((t) => [t, 2])), A: 1, F: 0 }));
  const cmp = compare(pr, base);
  assert.deepEqual(cmp.tasks.map((t) => t.task), ["A", "B", "C", "D", "E"]);
  assert.deepEqual([cmp.pr.passed, cmp.pr.runs, cmp.base!.passed, cmp.base!.runs], [9, 10, 10, 10]);
  assert.deepEqual(cmp.newTasks, ["F"]);
  assert.deepEqual(cmp.goneTasks, []);
  assert.ok(cmp.drop);
  assert.ok(renderComment(cmp, pr, base, [base]).includes("New in this PR: `F`"));
});

test("the committed docs/evals/README.md is the page for the stored results", () => {
  const root = path.join(import.meta.dirname, "..", "..");
  const dir = path.join(root, "docs", "evals", "results");
  const records: EvalRecord[] = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))).sort((a, b) => b.date.localeCompare(a.date))
    : [];
  assert.equal(fs.readFileSync(path.join(root, "docs", "evals", "README.md"), "utf8").replace(/\r\n/g, "\n"), renderTrendPage(records));
});

test("plain mode writes evals/results as today and makes no GitHub or git change", async () => {
  const r = remoteRepo();
  const resultsDir = path.join(tmpDir("lab-eval-res-"), "results");
  const calls: string[][] = [];
  const logs: string[] = [];
  const before = g(r.cwd, "ls-remote", "origin");
  const code = await evalMain(["--models", "fast/low", "--repeat", "1", "--tasks", "fix-add"], {
    root: r.cwd, tasksDir: TASKS, resultsDir, query: agent(true), makeRunCheck: async () => node,
    gh: async (a) => (calls.push(a), Promise.reject(new Error("no GitHub in plain mode"))), env: {}, log: (l) => logs.push(l),
  });
  assert.equal(code, 0);
  const files = fs.readdirSync(resultsDir);
  assert.equal(files.length, 1);
  const data = JSON.parse(fs.readFileSync(path.join(resultsDir, files[0]), "utf8"));
  assert.equal(data.length, 1);
  assert.deepEqual([data[0].tier, data[0].effort], ["fast", "low"]);
  assert.deepEqual(calls, []);
  assert.equal(g(r.cwd, "ls-remote", "origin"), before);
  assert.equal(g(r.cwd, "status", "--porcelain"), "");
  assert.ok(logs.some((l) => l.startsWith("Results: ")));
});

test("PR mode stops before any build when gh, the PR or the checkout isn't right", async () => {
  const cases: [string, (r: Remote) => ReturnType<typeof fakeGh>, RegExp][] = [
    ["gh is not logged in", (r) => fakeGh({ auth: false, pr: prInfo(r) }), /gh is not logged in/],
    ["the PR is closed", (r) => fakeGh({ pr: prInfo(r, { state: "CLOSED" }) }), /not open/],
    ["the PR is from a fork", (r) => fakeGh({ pr: prInfo(r, { isCrossRepository: true }) }), /fork/],
    ["HEAD is not the PR's head", (r) => fakeGh({ pr: prInfo(r, { headRefOid: "f".repeat(40) }) }), /not PR #7's head commit/],
    ["uncommitted changes", (r) => (fs.appendFileSync(path.join(r.cwd, "README.md"), "edit\n"), fakeGh({ pr: prInfo(r) })), /uncommitted changes/],
  ];
  for (const [name, make, cause] of cases) {
    const r = remoteRepo();
    const fg = make(r);
    const h = harness(r, fg, fakeRuns(all(2)), pr7);
    assert.equal(await runComparison(h.d), 1, name);
    assert.equal(h.ran(), 0, `${name}: no build starts`);
    assert.match(h.text(), cause, name);
    assert.match(h.text(), /Not run: /, name);
    assert.deepEqual(fg.apiCalls(), [], `${name}: nothing posted`);
    assert.equal(fg.statuses.length + fg.comments.size, 0, name);
  }
});

test("the record holds the commit, date, model and every run", async () => {
  const r = remoteRepo();
  const fg = fakeGh({ pr: prInfo(r) });
  const results = fakeRuns(nine);
  const h = harness(r, fg, results, pr7);
  assert.equal(await runComparison(h.d), 0);
  const [record] = h.written;
  assert.equal(record.version, 1);
  assert.equal(record.sha, r.head);
  assert.equal(record.date, "2026-12-22T10:00:00.000Z");
  assert.deepEqual([record.tier, record.effort, record.model], ["balanced", "medium", "sonnet"]);
  assert.deepEqual([record.repeat, record.budgetUsd, record.pr, record.branch, record.complete], [2, 2, 7, "feature", true]);
  assert.deepEqual(record.runs, results);
});

test("PR mode: a drop posts the comparison and a failure status", async () => {
  const r = remoteRepo();
  const baseRec = rec(fakeRuns(all(2)), { sha: "b".repeat(40), date: "2026-12-19T09:00:00.000Z" });
  seedMain(r, [baseRec]);
  const fg = fakeGh({ pr: prInfo(r) });
  const h = harness(r, fg, fakeRuns(nine), pr7);
  assert.equal(await runComparison(h.d), 0);
  assert.equal(fg.comments.size, 1);
  const body = [...fg.comments.values()][0];
  for (const s of ["<!-- sdlcopilot-evals -->", "Pass-rate drop", "| Passed | 9/10 | 10/10 | -1 |", "Mean cost", "Mean turns", "Mean time", "### Per task", "bbbbbbb", "2026-12-19"]) {
    assert.ok(body.includes(s), s);
  }
  assert.deepEqual(fg.statuses, [{ sha: headOf(r), state: "failure", context: "evals", description: "9/10 vs main 10/10" }]);
});

test("PR mode: as many passes as main, or more, is success", async () => {
  for (const pass of [all(2), nine]) {
    const r = remoteRepo();
    seedMain(r, [rec(fakeRuns(nine))]);
    const fg = fakeGh({ pr: prInfo(r) });
    const h = harness(r, fg, fakeRuns(pass), pr7);
    assert.equal(await runComparison(h.d), 0);
    assert.equal(fg.statuses[0].state, "success");
    assert.ok(!([...fg.comments.values()][0]).includes("Pass-rate drop"));
  }
});

test("PR mode twice: one comment, holding the second run's numbers", async () => {
  const r = remoteRepo();
  seedMain(r, [rec(fakeRuns(all(2)))]);
  const fg = fakeGh({ pr: prInfo(r) });
  await runComparison(harness(r, fg, fakeRuns(nine), pr7).d);
  await runComparison(harness(r, fg, fakeRuns(all(2)), pr7).d);
  assert.equal(fg.comments.size, 1);
  const body = [...fg.comments.values()][0];
  assert.ok(body.includes("## Evals: 10/10 vs main 10/10"));
  assert.ok(!body.includes("9/10"));
  assert.equal(fg.statuses.length, 2);
});

test("no baseline is success; an incomplete run is an error", async () => {
  const r = remoteRepo();
  const fg = fakeGh({ pr: prInfo(r) });
  assert.equal(await runComparison(harness(r, fg, fakeRuns(all(2)), pr7).d), 0);
  assert.equal(fg.statuses[0].state, "success");
  assert.match(fg.statuses[0].description, /no main baseline/);
  assert.match([...fg.comments.values()][0], /No main baseline yet/);

  const fg2 = fakeGh({ pr: prInfo(r) });
  assert.equal(await runComparison(harness(r, fg2, fakeRuns(all(2), 2, 3), pr7).d), 0);
  assert.equal(fg2.statuses[0].state, "error");
  assert.match(fg2.statuses[0].description, /incomplete: 3 builds skipped/);
  assert.match([...fg2.comments.values()][0], /3 builds skipped/);
});

test("the trend: the last 5 of 6 stored main results, newest first", async () => {
  const r = remoteRepo();
  const records = Array.from({ length: 6 }, (_, i) => rec(fakeRuns(all(2)), { sha: i.toString(16).repeat(40), date: `2026-12-1${i}T10:00:00.000Z` }));
  seedMain(r, records);
  const stored = fetchStored(r.cwd, () => {});
  assert.deepEqual(stored.map((s) => s.sha[0]), ["5", "4", "3", "2", "1", "0"]);
  const fg = fakeGh({ pr: prInfo(r) });
  await runComparison(harness(r, fg, fakeRuns(all(2)), pr7).d);
  const body = [...fg.comments.values()][0];
  const lines = body.split("\n").filter((l) => /^- \d{4}-\d{2}-\d{2} `[0-9a-f]{7}`: /.test(l));
  assert.equal(lines.length, 5);
  assert.deepEqual(lines.map((l) => l.slice(14, 15)), ["5", "4", "3", "2", "1"]);
  assert.ok(lines[0].includes("2026-12-15"));
  assert.ok(!body.includes("0000000"), "the oldest is left out");
});

const evalBranches = (r: Remote) => g(r.origin, "for-each-ref", "--format=%(refname:short)", "refs/heads/evals/").split("\n").filter(Boolean);

test("main mode opens a results PR that adds one result; once merged, PR runs compare with it", async () => {
  const r = remoteRepo();
  const old = r.head;
  const results = fakeRuns(all(2));
  results[0].output = "/Users/me/secret/path";
  const fg = fakeGh({});
  const h = harness(r, fg, results, { kind: "main" });
  assert.equal(await runComparison(h.d), 0);
  assert.match(h.text(), /Opened https:\/\/github\.com\/o\/r\/pull\/99/);

  const [branch] = evalBranches(r);
  assert.equal(evalBranches(r).length, 1);
  assert.equal(g(r.origin, "rev-parse", `${branch}^`), old, "its parent is the old origin/main");
  assert.equal(g(r.origin, "rev-parse", "main"), old, "main itself is untouched");
  const added = g(r.origin, "diff", "--name-status", old, branch).split("\n");
  const jsonFile = added.find((l) => l.includes("docs/evals/results/"))!.split("\t")[1];
  assert.ok(added.some((l) => l === "A\t" + jsonFile));
  assert.ok(added.some((l) => l === "A\tdocs/evals/README.md"));
  const blob = g(r.origin, "show", `${branch}:${jsonFile}`);
  assert.equal(JSON.parse(blob).sha, old);
  assert.ok(!blob.includes('"output"') && !blob.includes("secret"));
  const page = g(r.origin, "show", `${branch}:docs/evals/README.md`);
  assert.ok(page.includes(old.slice(0, 7)) && page.includes("10/10"));
  assert.deepEqual(fg.prCreates[0].slice(fg.prCreates[0].indexOf("--base"), fg.prCreates[0].indexOf("--base") + 4), ["--base", "main", "--head", branch]);
  assert.ok(fs.existsSync(h.paths[0]), "the local result file stays");

  // Merge it, as GitHub would: main moves to the branch.
  g(r.cwd, "fetch", "-q", "origin", `refs/heads/${branch}:refs/remotes/origin/${branch}`);
  g(r.cwd, "merge", "-q", "--ff-only", `origin/${branch}`);
  g(r.cwd, "push", "-q", "origin", "main");

  const fg2 = fakeGh({ pr: prInfo(r) });
  assert.equal(await runComparison(harness(r, fg2, fakeRuns(all(2)), pr7).d), 0);
  assert.ok([...fg2.comments.values()][0].includes(`main @ \`${old.slice(0, 7)}\``));

  // A second main run adds to the first; nothing is rewritten.
  const h3 = harness(r, fakeGh({}), fakeRuns(all(2)), { kind: "main" }, "2026-12-23T10:00:00.000Z");
  assert.equal(await runComparison(h3.d), 0);
  const second = evalBranches(r).find((b) => b !== branch)!;
  assert.equal(g(r.origin, "ls-tree", "--name-only", second, "docs/evals/results/").split("\n").length, 2);
  assert.equal((g(r.origin, "show", `${second}:docs/evals/README.md`).match(/\[JSON\]/g) ?? []).length, 2);
});

test("main mode stores nothing when incomplete, behind origin/main or dirty", async () => {
  const cases: [string, (r: Remote) => RunResult[]][] = [
    ["incomplete", () => fakeRuns(all(2), 2, 2)],
    ["behind origin/main", (r) => {
      const other = path.join(r.dir, "other");
      g(r.dir, "clone", "-q", r.origin, other);
      fs.writeFileSync(path.join(other, "new.txt"), "x");
      g(other, "add", "-A");
      g(other, "commit", "-qm", "ahead");
      g(other, "push", "-q", "origin", "main");
      return fakeRuns(all(2));
    }],
    ["dirty", (r) => (fs.appendFileSync(path.join(r.cwd, "README.md"), "edit\n"), fakeRuns(all(2)))],
  ];
  for (const [name, setup] of cases) {
    const r = remoteRepo();
    const fg = fakeGh({});
    const h = harness(r, fg, setup(r), { kind: "main" });
    assert.equal(await runComparison(h.d), 1, name);
    assert.match(h.text(), /Not stored: /, name);
    assert.ok(h.text().includes("| Model |"), `${name}: the summary is printed`);
    assert.deepEqual(evalBranches(r), [], name);
    assert.deepEqual(fg.prCreates, [], name);
  }
});

test("main mode: a rejected push or a failed PR keeps the result file", async () => {
  const r = remoteRepo();
  const hook = path.join(r.origin, "hooks", "pre-receive");
  fs.mkdirSync(path.dirname(hook), { recursive: true });
  fs.writeFileSync(hook, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  const fg = fakeGh({});
  const h = harness(r, fg, fakeRuns(all(2)), { kind: "main" });
  assert.equal(await runComparison(h.d), 1);
  assert.match(h.text(), /Could not open the results PR/);
  assert.ok(fs.existsSync(h.paths[0]), "the result file stays on disk");
  assert.deepEqual(fg.prCreates, []);

  const r2 = remoteRepo();
  const fg2 = fakeGh({ prCreateFails: true });
  const h2 = harness(r2, fg2, fakeRuns(all(2)), { kind: "main" });
  assert.equal(await runComparison(h2.d), 1);
  assert.match(h2.text(), /Could not open the results PR/);
  assert.match(h2.text(), /branch `evals\//);
  assert.equal(fg2.prCreates.length, 1);
  assert.ok(fs.existsSync(h2.paths[0]));
});
