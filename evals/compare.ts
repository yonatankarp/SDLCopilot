import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Gh } from "../src/core/git.ts";
import type { Effort, ModelChoice, Tier } from "../src/core/models.ts";
import { BASELINE_REPEAT, summarize, type RunResult } from "./evals.ts";

// Comparison mode: the fixed baseline set, set against the latest main result stored in docs/evals/ on origin/main.
// `--pr <n>` posts one comment and an `evals` commit status; `--main` opens a PR that stores the run.
// It runs on the maintainer's machine with their own logins: CI holds no key.

export const RESULTS_DIR = "docs/evals/results";
export const TREND_PAGE = "docs/evals/README.md";
export const STATUS_CONTEXT = "evals";
export const COMMENT_MARKER = "<!-- sdlcopilot-evals -->";

const git = (cwd: string, args: string[], opts: { input?: string; env?: Record<string, string> } = {}) =>
  execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe", input: opts.input, env: { ...process.env, ...opts.env } }).trim();
/** Untracked files never count: local result files are untracked. */
const dirty = (cwd: string) => git(cwd, ["status", "--porcelain", "--untracked-files=no"]) !== "";
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export interface EvalRecord {
  version: 1;
  sha: string;
  date: string;
  branch: string;
  pr?: number;
  tier: Tier;
  effort: Effort;
  model: string;
  repeat: number;
  budgetUsd: number;
  complete: boolean;
  skipped: number;
  runs: RunResult[];
}
export interface Side { passed: number; runs: number; meanCost: number; meanTurns: number; meanSeconds: number }
export interface TaskRow { task: string; pr: { passed: number; runs: number }; base: { passed: number; runs: number } | null }
export interface Comparison { pr: Side; base: Side | null; tasks: TaskRow[]; newTasks: string[]; goneTasks: string[]; drop: boolean }

export function stats(runs: RunResult[]): Side {
  const ran = runs.filter((r) => r.status !== "skipped");
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  return {
    passed: ran.filter((r) => r.passed).length, runs: ran.length,
    meanCost: mean(ran.map((r) => r.costUsd)), meanTurns: mean(ran.map((r) => r.turns)), meanSeconds: mean(ran.map((r) => r.seconds)),
  };
}

export function toRecord(results: RunResult[], meta: Omit<EvalRecord, "version" | "complete" | "skipped" | "runs">): EvalRecord {
  const skipped = results.filter((r) => r.status === "skipped").length;
  return { version: 1, ...meta, complete: skipped === 0, skipped, runs: results };
}

const taskNames = (r: EvalRecord) => [...new Set(r.runs.map((x) => x.task))];

/** The PR against the baseline, on the tasks both have. */
export function compare(pr: EvalRecord, base: EvalRecord | null): Comparison {
  const prTasks = taskNames(pr);
  const baseTasks = base ? taskNames(base) : [];
  const shared = (base ? prTasks.filter((t) => baseTasks.includes(t)) : prTasks).sort();
  const of = (r: EvalRecord, t: string) => stats(r.runs.filter((x) => x.task === t));
  const onShared = (r: EvalRecord) => stats(r.runs.filter((x) => shared.includes(x.task)));
  const prSide = onShared(pr);
  const baseSide = base ? onShared(base) : null;
  return {
    pr: prSide, base: baseSide,
    tasks: shared.map((task) => ({
      task, pr: { passed: of(pr, task).passed, runs: of(pr, task).runs },
      base: base ? { passed: of(base, task).passed, runs: of(base, task).runs } : null,
    })),
    newTasks: base ? prTasks.filter((t) => !baseTasks.includes(t)).sort() : [],
    goneTasks: base ? baseTasks.filter((t) => !prTasks.includes(t)).sort() : [],
    drop: baseSide !== null && prSide.passed < baseSide.passed,
  };
}

export function statusFor(cmp: Comparison, record: EvalRecord): { state: "success" | "failure" | "error"; description: string } {
  const p = cmp.pr;
  const text = cmp.base ? `${p.passed}/${p.runs} vs main ${cmp.base.passed}/${cmp.base.runs}` : `${p.passed}/${p.runs}; no main baseline to compare with`;
  if (!record.complete) return { state: "error", description: `${text}; incomplete: ${record.skipped} builds skipped` };
  if (cmp.drop) return { state: "failure", description: text };
  return { state: "success", description: text };
}

const sha7 = (s: string) => s.slice(0, 7);
const day = (d: string) => d.slice(0, 10);
const rate = (s: Side) => `${s.passed}/${s.runs} (${s.runs ? Math.round((s.passed / s.runs) * 100) : 0}%)`;
const model = (r: { tier: string; effort: string; model: string }) => `${r.tier}/${r.effort} (${r.model})`;
/** A signed change; a change that rounds to nothing has no sign. */
const signed = (n: number, digits: number, unit = (x: string) => x) => {
  const r = Number(n.toFixed(digits));
  return `${r > 0 ? "+" : r < 0 ? "-" : ""}${unit(Math.abs(r).toFixed(digits))}`;
};

export function renderComment(cmp: Comparison, record: EvalRecord, base: EvalRecord | null, trend: EvalRecord[]): string {
  const p = cmp.pr;
  const b = cmp.base;
  const out: string[] = [COMMENT_MARKER];
  out.push(b ? `## Evals: ${p.passed}/${p.runs} vs main ${b.passed}/${b.runs}` : `## Evals: ${p.passed}/${p.runs} (no main baseline)`);
  out.push(`_Build phase, ${record.tier}/${record.effort} (${record.model}), each task ×${record.repeat}, commit \`${sha7(record.sha)}\`_`, "");
  if (cmp.drop && b) out.push(`> **Pass-rate drop:** this PR passes ${p.passed} of ${p.runs} runs; main passed ${b.passed} of ${b.runs}.`);
  if (!record.complete) out.push(`> **Incomplete:** the run stopped at the $${record.budgetUsd} budget; ${record.skipped} builds skipped.`);
  if (cmp.drop || !record.complete) out.push("");
  const dollars = (x: string) => `$${x}`;
  const seconds = (x: string) => `${x}s`;
  out.push("### Summary", "How this PR compares with the latest main result.", "", "| Metric | This PR | main | Change |", "|---|---|---|---|");
  out.push(`| Passed | ${p.passed}/${p.runs} | ${b ? `${b.passed}/${b.runs}` : "–"} | ${b ? signed(p.passed - b.passed, 0) : "–"} |`);
  out.push(`| Mean cost | $${p.meanCost.toFixed(3)} | ${b ? `$${b.meanCost.toFixed(3)}` : "–"} | ${b ? signed(p.meanCost - b.meanCost, 3, dollars) : "–"} |`);
  out.push(`| Mean turns | ${p.meanTurns.toFixed(1)} | ${b ? b.meanTurns.toFixed(1) : "–"} | ${b ? signed(p.meanTurns - b.meanTurns, 1) : "–"} |`);
  out.push(`| Mean time | ${Math.round(p.meanSeconds)}s | ${b ? `${Math.round(b.meanSeconds)}s` : "–"} | ${b ? signed(Math.round(p.meanSeconds) - Math.round(b.meanSeconds), 0, seconds) : "–"} |`, "");
  out.push("### Per task", "Passes per task, out of the runs on each side.", "", "| Task | This PR | main |", "|---|---|---|");
  for (const t of cmp.tasks) out.push(`| ${t.task} | ${t.pr.passed}/${t.pr.runs} | ${t.base ? `${t.base.passed}/${t.base.runs}` : "–"} |`);
  out.push("");
  if (cmp.newTasks.length || cmp.goneTasks.length) {
    out.push("### Not compared", "Tasks only one side has are left out of the numbers above.");
    if (cmp.newTasks.length) out.push(`- New in this PR: ${cmp.newTasks.map((t) => `\`${t}\``).join(", ")}`);
    if (cmp.goneTasks.length) out.push(`- Only on main: ${cmp.goneTasks.map((t) => `\`${t}\``).join(", ")}`);
    out.push("");
  }
  out.push("### Baseline");
  out.push(base ? `main @ \`${sha7(base.sha)}\`, ${day(base.date)}.` : "No main baseline yet: there was nothing to compare with.", "");
  out.push("### Trend", "Pass rate of the last 5 stored main results, newest first.");
  if (trend.length) for (const r of trend) out.push(`- ${day(r.date)} \`${sha7(r.sha)}\`: ${rate(stats(r.runs))}`);
  else out.push("No stored main results yet.");
  return `${out.join("\n")}\n`;
}

export const resultName = (r: { date: string; sha: string }) =>
  `${RESULTS_DIR}/${r.date.slice(0, 19).replace(/[:T]/g, "-")}-${sha7(r.sha)}.json`;

/** The page for the stored results. `records`: newest first. */
export function renderTrendPage(records: EvalRecord[]): string {
  const none = "No main runs stored yet.";
  const out = [
    "# Eval results", "",
    "<!-- Generated by `npm run eval -- --main`. Don't edit this page: the next results PR rewrites it. -->", "",
    "How the build phase does on main over time: every task in `evals/tasks` twice, at the build phase's default model. How to run and read them: [Evals guide](../guide/evals.md).", "",
    "## Trend", "One row per stored main run, newest first.", "",
  ];
  if (!records.length) out.push(none);
  else {
    out.push("| Date | Commit | Model | Passed | Mean cost | Mean turns | Mean time | Data |", "|---|---|---|---|---|---|---|---|");
    for (const r of records) {
      const s = stats(r.runs);
      out.push(`| ${day(r.date)} | \`${sha7(r.sha)}\` | ${model(r)} | ${rate(s)} | $${s.meanCost.toFixed(3)} | ${s.meanTurns.toFixed(1)} | ${Math.round(s.meanSeconds)}s | [JSON](results/${path.posix.basename(resultName(r))}) |`);
    }
  }
  out.push("", "## Latest run per task");
  if (!records.length) out.push(none);
  else {
    const latest = records[0];
    out.push(`Passes per task in the newest run (${day(latest.date)}, \`${sha7(latest.sha)}\`).`, "", "| Task | Passed |", "|---|---|");
    for (const t of taskNames(latest).sort()) {
      const s = stats(latest.runs.filter((x) => x.task === t));
      out.push(`| ${t} | ${s.passed}/${s.runs} |`);
    }
  }
  return `${out.join("\n")}\n`;
}

/** The stored main results on origin/main, newest first. */
export function fetchStored(cwd: string, log: (line: string) => void): EvalRecord[] {
  git(cwd, ["fetch", "-q", "origin", "+refs/heads/main:refs/remotes/origin/main"]);
  const names = git(cwd, ["ls-tree", "--name-only", "refs/remotes/origin/main", `${RESULTS_DIR}/`]).split("\n").filter((n) => n.endsWith(".json"));
  const records: EvalRecord[] = [];
  for (const name of names) {
    try {
      const r = JSON.parse(git(cwd, ["show", `refs/remotes/origin/main:${name}`]));
      if (r?.version !== 1 || !Array.isArray(r.runs)) throw new Error("not a record");
      records.push(r);
    } catch {
      log(`Skipped ${name}: not an eval record.`);
    }
  }
  return records.sort((a, b) => b.date.localeCompare(a.date));
}

/** An error message at the first check that fails, else the PR's head. Nothing is spent before this passes. */
export async function checkPr(gh: Gh, cwd: string, pr: number): Promise<{ head: string; branch: string } | string> {
  try {
    await gh(["auth", "status"], cwd);
  } catch {
    return "gh is not logged in: run `gh auth login` first.";
  }
  let info: { state: string; isCrossRepository: boolean; headRefOid: string; headRefName: string };
  try {
    info = JSON.parse(await gh(["pr", "view", String(pr), "--json", "state,isCrossRepository,headRefOid,headRefName"], cwd));
  } catch (e) {
    return `PR #${pr} was not found: ${msg(e)}`;
  }
  if (info.state !== "OPEN") return `PR #${pr} is not open (${info.state.toLowerCase()}).`;
  if (info.isCrossRepository) return `PR #${pr} comes from a fork: evals don't run on fork PRs.`;
  const head = git(cwd, ["rev-parse", "HEAD"]);
  if (head !== info.headRefOid) return `HEAD is ${sha7(head)}, not PR #${pr}'s head commit ${sha7(info.headRefOid)}: run \`gh pr checkout ${pr}\` and pull.`;
  if (dirty(cwd)) return "The working tree has uncommitted changes: commit or stash them first.";
  return { head, branch: info.headRefName };
}

/** Why a main run can't be stored, or null when it can. */
export function whyNotStored(cwd: string, record: EvalRecord): string | null {
  if (!record.complete) return `the run was incomplete (${record.skipped} builds skipped at the budget)`;
  try {
    git(cwd, ["fetch", "-q", "origin", "+refs/heads/main:refs/remotes/origin/main"]);
  } catch (e) {
    return `could not fetch origin/main: ${msg(e)}`;
  }
  const origin = git(cwd, ["rev-parse", "refs/remotes/origin/main"]);
  const head = git(cwd, ["rev-parse", "HEAD"]);
  if (origin !== record.sha || head !== record.sha) return `HEAD ${sha7(head)} is not origin/main's head ${sha7(origin)}`;
  if (dirty(cwd)) return "the working tree has uncommitted changes";
  return null;
}

const OWNER_REPO = "repos/{owner}/{repo}";

/** One eval comment per PR: a later run edits it. */
export async function upsertComment(gh: Gh, cwd: string, pr: number, body: string): Promise<void> {
  const found = (await gh(["api", `${OWNER_REPO}/issues/${pr}/comments`, "--paginate", "--jq", `.[] | select(.body | startswith("${COMMENT_MARKER}")) | .id`], cwd))
    .split("\n").map((l) => l.trim()).find(Boolean);
  if (found) await gh(["api", "-X", "PATCH", `${OWNER_REPO}/issues/comments/${found}`, "-f", `body=${body}`], cwd);
  else await gh(["api", `${OWNER_REPO}/issues/${pr}/comments`, "-f", `body=${body}`], cwd);
}

export async function setStatus(gh: Gh, cwd: string, sha: string, s: { state: string; description: string }): Promise<void> {
  await gh(["api", `${OWNER_REPO}/statuses/${sha}`, "-f", `state=${s.state}`, "-f", `context=${STATUS_CONTEXT}`, "-f", `description=${s.description}`], cwd);
}

/**
 * Opens a PR that adds the result (and the regenerated page) on top of origin/main. The commit is built in a
 * temporary index, so the user's checkout and main are never touched, and the push adds a new branch (no force).
 */
export async function publishResult(d: {
  cwd: string; gh: Gh; record: EvalRecord; stored: EvalRecord[]; localPath: string; log: (line: string) => void;
}): Promise<string | null> {
  const { cwd, record, log } = d;
  const short = sha7(record.sha);
  const branch = `evals/${short}-${record.date.slice(0, 19).replace(/[-:T]/g, "")}`;
  const doc: EvalRecord = { ...record, runs: record.runs.map(({ output: _output, ...r }) => r) };
  const s = stats(doc.runs);
  const title = `evals: main @ ${short}, ${s.passed}/${s.runs}`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lab-eval-index-"));
  try {
    const env = { GIT_INDEX_FILE: path.join(tmp, "index") };
    const run = (args: string[], input?: string) => git(cwd, args, { env, input });
    run(["read-tree", record.sha]);
    const add = (file: string, content: string) => {
      const blob = run(["hash-object", "-w", "--stdin"], content);
      run(["update-index", "--add", "--cacheinfo", `100644,${blob},${file}`]);
    };
    add(resultName(doc), `${JSON.stringify(doc, null, 2)}\n`);
    const all = [doc, ...d.stored].sort((a, b) => b.date.localeCompare(a.date));
    add(TREND_PAGE, renderTrendPage(all));
    const commit = run(["commit-tree", run(["write-tree"]), "-p", record.sha, "-m", title]);
    try {
      git(cwd, ["push", "-q", "origin", `${commit}:refs/heads/${branch}`]);
    } catch (e) {
      log(`Could not open the results PR: ${msg(e)}. The result is kept at ${d.localPath}.`);
      return null;
    }
    try {
      const body = `Stores main @ ${short}'s eval result in docs/evals/. Once merged, it is the baseline PR runs compare with.\n\n${summarize(record.runs)}`;
      return (await d.gh(["pr", "create", "--base", "main", "--head", branch, "--title", title, "--body", body], cwd)).trim();
    } catch (e) {
      log(`Could not open the results PR: ${msg(e)} (branch \`${branch}\` was pushed). The result is kept at ${d.localPath}.`);
      return null;
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

export interface ComparisonDeps {
  cwd: string;
  mode: { kind: "pr"; pr: number } | { kind: "main" };
  budgetUsd: number;
  run: () => Promise<{ choice: ModelChoice; results: RunResult[] }>;
  gh: Gh;
  writeLocal: (r: EvalRecord) => string;
  log: (line: string) => void;
  now?: () => Date;
}

/** Runs the fixed set and reports it as PR mode or main mode says. Returns the exit code. */
export async function runComparison(d: ComparisonDeps): Promise<number> {
  const { cwd, log } = d;
  const meta = (choice: ModelChoice, sha: string, date: string) => ({
    sha, date, tier: choice.tier, effort: choice.effort, model: choice.model, repeat: BASELINE_REPEAT, budgetUsd: d.budgetUsd,
  });
  if (d.mode.kind === "pr") {
    const pr = d.mode.pr;
    const checked = await checkPr(d.gh, cwd, pr);
    if (typeof checked === "string") return (log(`Not run: ${checked}`), 1);
    let stored: EvalRecord[];
    try {
      stored = fetchStored(cwd, log);
    } catch (e) {
      return (log(`Not run: could not read docs/evals on origin/main: ${msg(e)}`), 1);
    }
    const date = (d.now ?? (() => new Date()))().toISOString();
    const { choice, results } = await d.run();
    const record = toRecord(results, { ...meta(choice, checked.head, date), branch: checked.branch, pr });
    const localPath = d.writeLocal(record);
    log(`\n${summarize(results)}\n`);
    log(`Results: ${localPath}`);
    const base = stored[0] ?? null;
    const cmp = compare(record, base);
    await upsertComment(d.gh, cwd, pr, renderComment(cmp, record, base, stored.slice(0, 5)));
    const status = statusFor(cmp, record);
    await setStatus(d.gh, cwd, checked.head, status);
    log(`evals: ${status.state}: ${status.description}`);
    return 0;
  }

  try {
    await d.gh(["auth", "status"], cwd);
  } catch {
    return (log("Not run: gh is not logged in: run `gh auth login` first, so the result can be stored as a PR."), 1);
  }
  const sha = git(cwd, ["rev-parse", "HEAD"]);
  const date = (d.now ?? (() => new Date()))().toISOString();
  const { choice, results } = await d.run();
  const record = toRecord(results, { ...meta(choice, sha, date), branch: "main" });
  const localPath = d.writeLocal(record);
  log(`\n${summarize(results)}\n`);
  log(`Results: ${localPath}`);
  const why = whyNotStored(cwd, record);
  if (why) return (log(`Not stored: ${why}.`), 1);
  let url: string | null;
  try {
    url = await publishResult({ cwd, gh: d.gh, record, stored: fetchStored(cwd, log), localPath, log });
  } catch (e) {
    log(`Could not open the results PR: ${msg(e)}. The result is kept at ${localPath}.`);
    return 1;
  }
  if (!url) return 1;
  log(`Opened ${url}: once you merge it, this run is the new main baseline.`);
  return 0;
}
