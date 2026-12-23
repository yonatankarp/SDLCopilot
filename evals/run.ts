import path from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { gh } from "../src/core/git.ts";
import { createCheckRunner } from "../src/features/checks/sandbox.ts";
import { evalMain } from "./cli.ts";
import { evalQuery } from "./evals.ts";

// npm run eval -- --models fast/low,balanced/medium --repeat 2 --budget 3   plain: pick models and tasks yourself
// npm run eval -- --pr 123                                                  compare a PR with main's stored result
// npm run eval -- --main                                                    store main's result (opens a results PR)
// Real API calls with your own Claude Code login: it costs money. Never part of npm test or CI.

process.exitCode = await evalMain(process.argv.slice(2), {
  root: path.join(import.meta.dirname, ".."),
  tasksDir: path.join(import.meta.dirname, "tasks"),
  resultsDir: path.join(import.meta.dirname, "results"),
  query: evalQuery(query),
  makeRunCheck: (dataDir) => createCheckRunner({ dataDir, allowedDomains: [], timeoutMs: 120_000 }),
  gh,
  env: process.env,
  log: console.log,
});
