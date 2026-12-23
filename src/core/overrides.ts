import fs from "node:fs";
import path from "node:path";

// Settings saved in the app (the Settings screen), kept in <DATA_DIR>/settings.json. A saved value overrides the
// environment variable of the same name. Saved values apply while the server runs, except RESTART_ONLY ones (config.ts).

/** What the Settings screen offers: docs/guide/configuration.md has the full meanings. DATA_DIR is not here: it says where this file is. */
export const SETTINGS: { name: string; meaning: string }[] = [
  { name: "REPO_ROOTS", meaning: "Comma-separated folders searched for git repos you can pick (default ~/Projects)" },
  { name: "TARGET_REPO", meaning: "One more repo to offer, preselected in the form" },
  { name: "PORT", meaning: "The port, on 127.0.0.1 (default 3457)" },
  { name: "OPEN_BROWSER", meaning: "1: on the first start, open the token link in your browser" },
  { name: "VERIFY_ALLOWED_DOMAINS", meaning: "Comma-separated hosts checks and the agent's sandboxed Bash may reach (default none)" },
  { name: "MAX_PARALLEL", meaning: "Tickets whose agent runs at once (default 3)" },
  { name: "MAX_TURNS", meaning: "Turns per run (default 80)" },
  { name: "MAX_BUDGET_USD", meaning: "Dollars per run, except the build's (default 1)" },
  { name: "MAX_BUILD_BUDGET_USD", meaning: "Dollars per run in the build's session (default MAX_BUDGET_USD)" },
  { name: "MAX_TICKET_USD", meaning: "Dollars one ticket may spend in total (default no cap)" },
  { name: "CHECK_TIMEOUT_MIN", meaning: "Minutes per check run (default 15)" },
  { name: "MAX_FIX_ROUNDS", meaning: "Fix runs after failing checks (default 3)" },
  { name: "MAX_REVIEW_ROUNDS", meaning: "Fix runs after a blocking review (default 2)" },
  { name: "MAX_SECURITY_ROUNDS", meaning: "Fix runs after a blocking security review (default 2)" },
  { name: "TEST_PATTERNS", meaning: "Comma-separated regular expressions for test files (default built in)" },
  { name: "SECURITY_PATTERNS", meaning: "Comma-separated regular expressions the security review flags in a diff (default built in)" },
  { name: "RISKY_PATHS", meaning: "Comma-separated globs: a PR changing one waits for you before merge (empty: off)" },
  { name: "MERGE_METHOD", meaning: "merge, squash or rebase: how the lab merges a pull request (default merge)" },
  { name: "PR_POLL_MIN", meaning: "Minutes between looks at open pull requests (default 3)" },
  { name: "MAX_PR_RUNS", meaning: "Agent runs for one open PR since your last message (default 3)" },
  { name: "AUTO_START", meaning: "on or off: start open issues labelled \"agent: ready\" by owners, members and collaborators, in the GitHub repos you can pick (default off)" },
  { name: "ISSUE_POLL_MIN", meaning: "Minutes between looks for issues labelled \"agent: ready\" (default 5)" },
  { name: "MAIN_CI_WATCH_MIN", meaning: "Minutes to wait for CI to start on a merge commit (default 120); running checks are watched up to 24 hours" },
  { name: "RETRO", meaning: "on or off: the retro after a merge (default on)" },
  { name: "MODEL_STRONG", meaning: "Model of the strong tier (default opus)" },
  { name: "MODEL_BALANCED", meaning: "Model of the balanced tier (default sonnet)" },
  { name: "MODEL_FAST", meaning: "Model of the fast tier (default haiku)" },
];

export const overridesFile = (dataDir: string) => path.join(dataDir, "settings.json");

export function readOverrides(file: string): Record<string, string> {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw new Error(`${file}: ${(e as Error).message}. Fix or delete it (it holds the settings saved in the app)`);
  }
}

/** value null: the environment's value again. Written whole, through a temp file: a crash never leaves half a file. */
export function saveOverride(file: string, name: string, value: string | null): Record<string, string> {
  const all = readOverrides(file);
  if (value === null) delete all[name];
  else all[name] = value;
  fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(all, null, 2)}\n`);
  fs.renameSync(`${file}.tmp`, file);
  return all;
}
