import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import type { Gh } from "../src/core/git.ts";
import { type QueryFn } from "../src/agents/claude/index.ts";
import type { RunCheck } from "../src/features/checks/sandbox.ts";
import { runComparison } from "./compare.ts";
import { baselineRun, loadTasks, parseChoice, runEvals, summarize } from "./evals.ts";

export interface Cli {
  mode: "plain" | { kind: "pr"; pr: number } | { kind: "main" };
  models: string[];
  tasks: string[];
  repeat: number;
  budgetUsd: number;
  runBudgetUsd: number;
  maxTurns: number;
  keep: boolean;
}

const num = (name: string, v: string) => {
  const n = Number(v);
  if (!(n > 0)) throw new Error(`--${name} must be a positive number`);
  return n;
};

export function parseCli(argv: string[]): Cli {
  const { values } = parseArgs({
    args: argv,
    options: {
      models: { type: "string" }, // tier/effort, comma-separated; default balanced/medium
      tasks: { type: "string" }, // task folder names, comma-separated; empty: all
      repeat: { type: "string" }, // default 1
      budget: { type: "string", default: "2" }, // dollars for the whole run
      "run-budget": { type: "string", default: "0.5" }, // dollars for one build
      "max-turns": { type: "string", default: "30" },
      keep: { type: "boolean", default: false }, // keep the worktrees to look at
      pr: { type: "string" }, // compare this PR with main
      main: { type: "boolean", default: false }, // store this run as main's result
    },
  });
  if (values.pr !== undefined && values.main) throw new Error("--pr and --main can't be used together");
  let mode: Cli["mode"] = "plain";
  if (values.pr !== undefined) {
    if (!/^[1-9]\d*$/.test(values.pr)) throw new Error("--pr must be a PR number");
    mode = { kind: "pr", pr: Number(values.pr) };
  } else if (values.main) mode = { kind: "main" };
  if (mode !== "plain" && (values.models !== undefined || values.tasks !== undefined || values.repeat !== undefined)) {
    throw new Error("--models, --tasks and --repeat don't apply with --pr or --main: comparison mode runs a fixed set");
  }
  return {
    mode,
    models: (values.models ?? "balanced/medium").split(",").map((m) => m.trim()),
    tasks: values.tasks ? values.tasks.split(",") : [],
    repeat: num("repeat", values.repeat ?? "1"),
    budgetUsd: num("budget", values.budget),
    runBudgetUsd: num("run-budget", values["run-budget"]),
    maxTurns: num("max-turns", values["max-turns"]),
    keep: values.keep,
  };
}

export interface EvalMainDeps {
  root: string;
  tasksDir: string;
  resultsDir: string;
  query: QueryFn;
  makeRunCheck: (dataDir: string) => Promise<RunCheck>;
  gh: Gh;
  env: Record<string, string | undefined>;
  log: (line: string) => void;
  now?: () => Date;
}

/** The eval command. Returns the exit code. */
export async function evalMain(argv: string[], d: EvalMainDeps): Promise<number> {
  const cli = parseCli(argv);
  const { log } = d;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lab-eval-"));
  const writeLocal = (data: unknown) => {
    const out = path.join(d.resultsDir, `${(d.now ?? (() => new Date()))().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`);
    return out;
  };
  try {
    if (cli.mode === "plain") {
      const tasks = loadTasks(d.tasksDir, cli.tasks);
      const choices = cli.models.map(parseChoice);
      log(`${tasks.length} tasks × ${choices.length} models × ${cli.repeat}: at most ${tasks.length * choices.length * cli.repeat} builds, stopping at $${cli.budgetUsd}.`);
      const results = await runEvals({
        tasks, choices, repeat: cli.repeat, budgetUsd: cli.budgetUsd, runBudgetUsd: cli.runBudgetUsd, maxTurns: cli.maxTurns,
        query: d.query,
        // The hidden tests run where the lab's checks run: sandboxed, no network, the eval's own data folder.
        runCheck: await d.makeRunCheck(path.join(tmp, "data")),
        root: tmp, env: d.env, log,
      });
      log(`\n${summarize(results)}\n`);
      log(`Results: ${path.relative(process.cwd(), writeLocal(results))}`);
      return 0;
    }
    return await runComparison({
      cwd: d.root, mode: cli.mode, budgetUsd: cli.budgetUsd, gh: d.gh, log, now: d.now,
      writeLocal: (r) => writeLocal(r),
      run: async () => baselineRun({
        tasks: loadTasks(d.tasksDir), budgetUsd: cli.budgetUsd, runBudgetUsd: cli.runBudgetUsd, maxTurns: cli.maxTurns,
        query: d.query, runCheck: await d.makeRunCheck(path.join(tmp, "data")), root: tmp, log,
      }),
    });
  } finally {
    if (cli.keep) log(`Worktrees: ${tmp}`);
    else fs.rmSync(tmp, { recursive: true, force: true }); // only the temp folder made above
  }
}
