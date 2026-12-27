import type { SDKResultSuccess } from "@anthropic-ai/claude-agent-sdk";
import type { FeatureFactory, Run } from "../../core/feature.ts";
import { PRODUCT_SLUG } from "../../core/product.ts";
import { found, HttpError } from "../../core/http.ts";
import { labGit } from "../../core/git.ts";
import { relativeInside } from "../../core/permissions.ts";
import type { CheckResult } from "../../core/sandbox.ts";
import { status } from "../../core/statuses.ts";
import { ARTIFACTS_ROOT } from "../artifacts/artifacts.ts";
import { changesTest, TEST_PATTERNS } from "../checks/tests.ts";
import type { RunCheck } from "../checks/sandbox.ts";
import { classify, lastRound, parseWritten, renderRound, renderTestsFirst, sendBackPrompt, TESTS_SCHEMA, testsPrompt, type TestRow } from "./prompts.ts";
import type { TestsFirstApi } from "./api.ts";
import path from "node:path";

/** The test step reads code and writes test files (writes elsewhere are refused): no Bash, no questions. */
export const TESTS_TOOLS = ["Read", "Glob", "Grep", "Edit", "Write"];
/** How many times tests that didn't fail go back to the test step, per step (a reply of yours starts over). */
export const MAX_SEND_BACKS = 2;
const ONLY_TESTS = "The test step may write tests only: files inside the worktree that match TEST_PATTERNS. Write the tests the plan names, nothing else.";
const escape = (f: string) => new RegExp("^" + f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$");

export interface TestsFirstSettings {
  runCheck: RunCheck;
  /** What counts as a test (TEST_PATTERNS); read where used. */
  testPatterns?: RegExp[];
}

/** The files `git status` lists as changed or new (not ignored), relative to the worktree with / separators. */
function changedFiles(worktree: string): string[] {
  const entries = labGit(worktree)("status", "--porcelain=v1", "-z", "--untracked-files=all").split("\0").filter(Boolean);
  const files: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    files.push(e.slice(3));
    if (e[0] === "R" || e[0] === "C") i++; // the old path follows as its own entry
  }
  return files;
}

/** The changed or new test files (not the audit trail's). */
export function changedTestFiles(worktree: string, patterns: RegExp[]): string[] {
  return changedFiles(worktree).filter((f) => patterns.some((re) => re.test(f)) && !f.startsWith(ARTIFACTS_ROOT.split(path.sep).join("/") + "/"));
}

/**
 * Tests first: after the plan is approved, a test step in a session of its own writes the tests the plan names. The lab
 * (not the agent) runs each test's command on the code before the build: only a failing run proves a test. Tests that
 * didn't fail go back to the test step (2 times), then wait for you (Build anyway) or, on auto-approve, are built anyway.
 * The tests are committed before the build, and the build can't change them without asking.
 */
export const testsFirst = (s: TestsFirstSettings): FeatureFactory => (core) => {
  const { store, addItem, setStatus, enqueue, milestone } = core;
  const gates = () => core.feature("gates")!; // requires: gates
  const patterns = () => s.testPatterns ?? TEST_PATTERNS;
  const items = (id: string) => store.listItems(id);
  /** The last start of the test step: the note the plan was approved with, and who approved it. */
  const startedOf = (id: string) => {
    const m = items(id).findLast((i) => i.kind === "testsfirst" && i.meta.step === "started")?.meta ?? {};
    return { note: typeof m.note === "string" ? m.note : "", byYou: !!m.byYou };
  };
  const checkCommandOf = (id: string): string => {
    const c = core.view(store.getTicket(id)!).checkCommand;
    return typeof c === "string" ? c : "";
  };
  const skip = (id: string, reason: string) => void addItem(id, { kind: "testsfirst", text: `Tests first skipped: ${reason}.`, meta: { step: "skipped", reason } });
  const committing = new Set<string>();

  /** Moves on to the build, with the note the plan was approved with. */
  function toBuild(id: string): void {
    const { note, byYou } = startedOf(id);
    store.updateTicket(id, { phase: "build" });
    gates().startBuild(id, note, byYou);
  }

  /** Commits exactly the test files the step created or changed (none: no commit), then starts the build. */
  async function commitAndBuild(id: string, builtAnyway: boolean, auto: boolean): Promise<void> {
    if (committing.has(id)) return;
    committing.add(id);
    try {
      await core.feature("artifacts")?.idle(id); // an audit commit in flight would take the index with it
      const t = store.getTicket(id)!;
      const files = changedTestFiles(t.worktree, patterns());
      let sha = "";
      if (files.length) {
        const git = labGit(t.worktree);
        git("add", "--", ...files);
        git("commit", "--no-verify", "-m", `${PRODUCT_SLUG}: ${id} tests first: ${t.title}`, "--", ...files);
        sha = git("rev-parse", "--short", "HEAD").trim();
      }
      const text = files.length
        ? `${builtAnyway ? "Built anyway: " : ""}Committed ${files.length} test file${files.length === 1 ? "" : "s"} written before the build (${sha}). The build can't change them without asking.`
        : `${builtAnyway ? "Built anyway: " : ""}No test files changed, so there is nothing to commit.`;
      addItem(id, { kind: "testsfirst", text, meta: { step: "committed", sha, files, builtAnyway, auto } });
      milestone(id, "tests committed");
      toBuild(id);
    } catch (err) {
      addItem(id, { kind: "error", text: `Could not commit the tests: ${err instanceof Error ? err.message : err}`, meta: {} });
      setStatus(id, "failed");
    } finally {
      committing.delete(id);
    }
  }

  /** The test step ended: run each test's command on the code before the build, then commit, send back or ask you. */
  async function written(run: Run, msg: SDKResultSuccess): Promise<void> {
    const id = run.ticket.id;
    const worktree = run.ticket.worktree;
    const tests = parseWritten((msg.structured_output as { written?: unknown } | undefined)?.written, worktree);
    const changed = new Set(changedTestFiles(worktree, patterns()));
    if (!tests.length && !changed.size) {
      skip(id, "no tests to write");
      return toBuild(id);
    }
    setStatus(id, "tests_checking");
    // Each different command once, one at a time, on the worktree as it is: the code before the build plus the new tests.
    const results = new Map<string, CheckResult>();
    for (const command of new Set(tests.filter((t) => changed.has(t.file)).map((t) => t.command))) {
      results.set(command, await s.runCheck(command, worktree, run.ticket.repo, run.signal));
      if (run.signal.aborted) return void setStatus(id, "cancelled");
    }
    const rows = classify(tests, changed, results);
    const listed = new Set(tests.map((t) => t.file));
    const unlisted = [...changed].filter((f) => !listed.has(f));
    const proven = rows.length > 0 && rows.every((r) => r.before === "failed") && !unlisted.length;
    const mine = items(id);
    const round = mine.slice(mine.findLastIndex((i) => i.kind === "testsfirst" && i.meta.step === "started") + 1).filter((i) => i.meta.step === "round").length + 1;
    addItem(id, { kind: "testsfirst", text: renderRound(rows, unlisted), meta: { step: "round", round, rows, unlisted, proven } });
    if (proven) return commitAndBuild(id, false, false);

    const auto = run.ticket.autoApprove;
    const sentBack = core.counters(run.job).sentBack ?? 0;
    const env = rows.filter((r) => r.env);
    if (env.length) {
      if (auto) {
        addItem(id, { kind: "auto", text: "Some tests couldn't run because of the environment (see the results above), and rewriting them can't fix that. Auto-approve builds anyway.", meta: {} });
        return commitAndBuild(id, true, true);
      }
      addItem(id, { kind: "error", text: [...new Set(env.map((r) => r.why))].join("\n\n"), meta: {} });
      return void setStatus(id, "tests_review");
    }
    if (sentBack < MAX_SEND_BACKS) {
      return enqueue(id, sendBackPrompt(rows, unlisted), { resume: true, label: `tests sent back, ${sentBack + 1}`, counters: core.withCounters(run.job, { sentBack: sentBack + 1 }) });
    }
    if (auto) {
      addItem(id, { kind: "auto", text: "The tests still didn't all fail on the code before the build. Auto-approve builds anyway.", meta: {} });
      return commitAndBuild(id, true, true);
    }
    setStatus(id, "tests_review");
  }

  /** The tests that didn't fail in the last round (and the changed files no test was listed for). */
  const unproven = (id: string): { rows: TestRow[]; unlisted: string[] } => {
    const round = items(id).findLast((i) => i.kind === "testsfirst" && i.meta.step === "round");
    return { rows: lastRound(items(id)).rows.filter((r) => r.before !== "failed"), unlisted: Array.isArray(round?.meta.unlisted) ? (round.meta.unlisted as string[]) : [] };
  };

  return {
    name: "testsfirst",
    requires: ["gates"], // the plan it writes tests from, and the build it hands over to
    statuses: {
      tests_writing: status("Running", "Writing tests", "active", { cancellable: true, afterRestart: "interrupted" }),
      tests_checking: status("Running", "Checking the tests fail", "active", { cancellable: true, afterRestart: "interrupted" }),
      tests_review: status("Needs you", "Tests need you", "attention", { cancellable: true, resting: true, followUp: true, recorded: true }),
    },
    phases: [{
      name: "tests", order: 27, label: "Tests first", tools: TESTS_TOOLS, model: { tier: "balanced", effort: "medium" }, maxTurns: 40,
      schema: TESTS_SCHEMA, running: "tests_writing", onSuccess: written,
    }],
    summary: (t) => {
      if (t.status === "tests_writing") return { phase: "Writing tests" };
      if (t.status === "tests_checking") return { phase: "Checking the tests fail" };
      if (t.status !== "tests_review") return undefined;
      const n = unproven(t.id).rows.length || unproven(t.id).unlisted.length;
      return { line: `${n} test${n === 1 ? "" : "s"} didn't fail before the build`, action: "See the tests" };
    },
    routes: [{
      method: "POST",
      path: /^\/api\/tickets\/([\w-]+)\/tests\/build-anyway$/,
      handle: ({ params: [id] }: { params: string[] }) => {
        const t = found(store.getTicket(id), "No such ticket");
        if (t.status !== "tests_review") throw new HttpError(409, "Only tests that need you can be built anyway");
        void commitAndBuild(id, true, false);
        return core.view(store.getTicket(id)!);
      },
    }],
    decide: ({ tool, input, ticket, job }) => {
      if ((job.phase ?? ticket.phase) === "tests") {
        if (tool !== "Edit" && tool !== "Write" && tool !== "NotebookEdit") return undefined;
        const p = input.file_path ?? input.notebook_path;
        const rel = typeof p === "string" ? relativeInside(p, ticket.worktree) : null;
        if (rel !== null && patterns().some((re) => re.test(rel.split(path.sep).join("/")))) return undefined;
        return { deny: ONLY_TESTS, how: "tests first: not a test file" };
      }
      const files = protectedFiles(ticket.id);
      return files.length && changesTest(tool, input, ticket.worktree, files.map(escape))
        ? { ask: "A run wants to change a test written before the build", how: "asked you (test written before the build)" }
        : undefined;
    },
    reviewContext: (t) => ({ testsFirst: renderTestsFirst(items(t.id)) ?? "" }),
    api: { start, protectedFiles, commands, record: renderTestsFirst } satisfies TestsFirstApi,
  };

  /** The test files the test step committed (the last commit). */
  function protectedFiles(id: string): string[] {
    const c = items(id).findLast((i) => i.kind === "testsfirst" && i.meta.step === "committed");
    return Array.isArray(c?.meta.files) ? (c.meta.files as string[]) : [];
  }

  /** The distinct commands to run again after the checks pass: those that ran in the last round, once the tests are committed. */
  function commands(id: string): string[] {
    const { rows, committed } = lastRound(items(id));
    if (!committed) return [];
    return [...new Set(rows.filter((r) => r.before === "failed" || r.before === "passed").map((r) => r.command))];
  }

  /** Starts the test step after the plan is approved. False: skipped (with a note), so the build starts as usual. */
  function start(id: string, note: string, byYou: boolean): boolean {
    const command = checkCommandOf(id);
    if (!command) return skip(id, "there is no check command"), false;
    if (core.feature("tasks")?.itemByItem(id)) return skip(id, "the plan is built item by item"), false;
    store.updateTicket(id, { phase: "tests" });
    addItem(id, { kind: "testsfirst", text: "Tests first: a test step writes the tests the plan names, and the lab checks they fail before the build.", meta: { step: "started", note, byYou } });
    enqueue(id, testsPrompt(gates().handoff(id), command), { label: "tests first", ...(byYou && { byYou: true }) }); // no resume: a fresh session
    return true;
  }
};
