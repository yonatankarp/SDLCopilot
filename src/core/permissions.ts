import fs from "node:fs";
import path from "node:path";
import type { Gh } from "./git.ts";

/**
 * The only tools the build is offered at all (the SDK `tools` option). Anything else does not exist for it. No
 * AskUserQuestion (step 09): after an approved spec and plan, what's left is a detail the agent decides and names.
 */
export const TOOLS = ["Read", "Glob", "Grep", "Edit", "Write", "Bash"];

/** Which input field holds the path for each file tool. */
const PATH_FIELD: Record<string, string> = {
  Read: "file_path",
  Edit: "file_path",
  Write: "file_path",
  Glob: "path",
  Grep: "path",
};

/** Bash commands that run without asking. Exact strings only: see the test for why a prefix or regex is unsafe. */
const SAFE_BASH = new Set(["git status", "git diff"]);

/**
 * Policy: file tools inside the ticket's worktree run without asking, and so do two reads of the ticket's repo (`repo`):
 * Glob anywhere in it (names only), and Read, Grep or Glob in its `.git` (the worktree's log, refs, commit message),
 * except git's config files, where a remote URL can hold a token.
 * Everything else (Bash, questions, paths outside the worktree) waits for the human.
 */
export function decide(tool: string, input: Record<string, unknown>, worktree: string, branch?: string, repo?: string): "allow" | "ask" {
  if (tool === "Bash") return SAFE_BASH.has(String(input.command).trim()) || isSafeNetwork(String(input.command), branch) ? "allow" : "ask";
  const field = PATH_FIELD[tool];
  if (!field) return "ask";
  const p = input[field];
  // An absolute Glob pattern searches where it names, not the default cwd: judge it by its fixed leading folders.
  if (p === undefined && tool === "Glob" && typeof input.pattern === "string" && path.isAbsolute(input.pattern)) {
    const fixed = input.pattern.split(/[*?[{]/)[0];
    return decide(tool, { path: fixed.endsWith(path.sep) ? fixed : path.dirname(fixed) }, worktree, branch, repo);
  }
  if (p === undefined && (tool === "Glob" || tool === "Grep")) return "allow"; // defaults to cwd, the worktree
  if (typeof p !== "string") return "ask";
  if (repo && readsRepo(tool, p, repo)) return "allow";
  const rel = relativeInside(p, worktree);
  // git reads its config (hooks, fsmonitor, pager...) through `.git`: whoever writes there can make `git status` run anything.
  // Lowercase because macOS file systems are case-insensitive: `.GIT/config` is the same file.
  return rel !== null && !rel.split(path.sep).some((s) => s.toLowerCase() === ".git") ? "allow" : "ask";
}

/** A read-only tool reading the ticket's repo where that can't show a secret: names anywhere, or `.git` but its config. */
function readsRepo(tool: string, p: string, repo: string): boolean {
  if (!["Read", "Grep", "Glob"].includes(tool)) return false;
  const rel = relativeInside(p, repo);
  if (rel === null) return false;
  if (tool === "Glob") return true;
  const parts = rel.split(path.sep).map((x) => x.toLowerCase());
  // Below .git only: a Grep or Read of .git itself searches everything in it, config included.
  return parts[0] === ".git" && parts.length > 1 && !parts.some((x) => x.startsWith("config"));
}

/**
 * Step 09: network commands that run outside the sandbox without asking, with your git and gh logins. Sandboxed
 * commands never ask; these are the ones that need the network: fetch and merge the base branch, read the PR's CI.
 * Strict on purpose: one command, its words checked one by one, so nothing else rides along. See safeNetworkHint.
 */
export function isSafeNetwork(command: string, branch?: string): boolean {
  const w = words(command);
  if (!w) return false;
  const [cmd, sub, ...rest] = w;
  const flags = rest.filter((a) => a.startsWith("-"));
  const args = rest.filter((a) => !a.startsWith("-"));
  const only = (allowed: string[]) => flags.every((f) => allowed.includes(f));
  const refOk = (b: string | undefined) => b === undefined || /^[A-Za-z0-9_][\w./-]*$/.test(b); // no `:` or `+`: it can't write a ref
  if (cmd === "git") {
    // Only origin: a path or URL as the remote would fetch from somewhere else. No merge or pull: the lab merges
    // the base branch itself (09c); an agent's merge could bring in any branch, another ticket's tests included.
    return sub === "fetch" && only(["--prune", "-p", "--quiet", "-q", "--no-tags"]) && args.length <= 2 && (!args.length || args[0] === "origin") && refOk(args[1]);
  }
  if (cmd === "gh") {
    // The ticket's own PR's checks (no number: the PR of the branch it's on), and CI runs, on this repo only (no
    // --repo); --web would open your browser. Nothing that reads comments: anyone can write those (issues filters them).
    const badFlag = flags.some((f) => /^(-R|--repo|-w|--web)(=|$)/.test(f) || /^-R./.test(f));
    if (sub === "pr") return args.length === 1 && args[0] === "checks" && !badFlag;
    // CI runs are limited to the ticket's own branch: `run list` must be filtered to it; `run view` needs the async
    // lookup in decideWithLookup (a run id can name any branch's run), so it never passes here.
    if (sub === "run" && args[0] === "list") {
      const b = runListBranches(w);
      return !!branch && b !== null && b.length === 1 && b[0] === branch;
    }
    return false;
  }
  // No package installs: config files the agent can write (.pnpmfile.cjs, .yarnrc.yml's yarnPath, .npmrc) run code
  // even with --ignore-scripts. With the registry in VERIFY_ALLOWED_DOMAINS, `npm ci` runs in the sandbox anyway.
  return false;
}

const LIST_VALUE_FLAGS = ["--branch", "-b", "--limit", "-L", "--json", "--jq", "-q", "--template", "-t", "--status", "-s", "--workflow", "--commit", "-c", "--event", "-e", "--user", "-u", "--created"];

/** The value of flag w[i]: after the first `=` of a `--long=value` word, or the next word. Null if missing. */
function flagValue(w: string[], i: number): { value: string; next: number } | null {
  const eq = w[i].startsWith("--") ? w[i].indexOf("=") : -1;
  if (eq >= 0) return { value: w[i].slice(eq + 1), next: i + 1 };
  return i + 1 < w.length ? { value: w[i + 1], next: i + 2 } : null;
}

const flagName = (word: string) => (word.startsWith("--") && word.includes("=") ? word.slice(0, word.indexOf("=")) : word);

/** The --branch/-b values of a `gh run list` command, or null if it has a positional word, an unknown flag or a missing value. */
function runListBranches(w: string[]): string[] | null {
  const branches: string[] = [];
  let i = 3;
  while (i < w.length) {
    const name = flagName(w[i]);
    if (name === "--all" || name === "-a") {
      if (name !== w[i]) return null;
      i++;
    } else if (LIST_VALUE_FLAGS.includes(name)) {
      const v = flagValue(w, i);
      if (!v) return null;
      if (name === "--branch" || name === "-b") branches.push(v.value);
      i = v.next;
    } else return null;
  }
  return branches;
}

const ID = /^[1-9][0-9]{0,19}$/;

/** The one run and/or one job a `gh run view` command names, or null if it names none, several, or uses anything unknown. */
export function parseRunView(command: string): { run?: string; job?: string } | null {
  const w = words(command);
  if (!w || w[0] !== "gh" || w[1] !== "run" || w[2] !== "view") return null;
  const positional: string[] = [];
  let job: string | undefined;
  let i = 3;
  while (i < w.length) {
    const name = flagName(w[i]);
    if (["--job", "-j", "--json", "--jq", "-q", "--template", "-t", "--attempt", "-a"].includes(name)) {
      const v = flagValue(w, i);
      if (!v) return null;
      if (name === "--job" || name === "-j") {
        if (job !== undefined) return null;
        job = v.value;
      }
      i = v.next;
    } else if (["--log", "--log-failed", "--verbose", "-v", "--exit-status"].includes(w[i])) i++;
    else if (w[i].startsWith("-")) return null;
    else positional.push(w[i++]);
  }
  if (positional.length > 1) return null;
  const run = positional[0];
  if ((run !== undefined && !ID.test(run)) || (job !== undefined && !ID.test(job))) return null;
  if (run === undefined && job === undefined) return null;
  return { ...(run !== undefined && { run }), ...(job !== undefined && { job }) };
}

/** Asks GitHub (read-only) whether the run, and the job if given, belong to the ticket's branch. Any error: false. */
export async function ownsRun(target: { run?: string; job?: string }, branch: string, gh: Gh, cwd: string): Promise<boolean> {
  try {
    if (target.job !== undefined) {
      const out = await gh(["api", `repos/{owner}/{repo}/actions/jobs/${target.job}`, "--jq", "[.run_id, .head_branch] | @tsv"], cwd);
      const [runId, head] = out.trim().split("\t");
      return head === branch && (target.run === undefined || String(runId) === target.run);
    }
    const out = await gh(["run", "view", target.run!, "--json", "headBranch", "--jq", ".headBranch"], cwd);
    return out.trim() === branch;
  } catch {
    return false;
  }
}

export const LOOKUP_TIMEOUT_MS = 15_000;

/** decide, plus the one case that needs GitHub: `gh run view` of a run or job on the ticket's own branch. Slow or failed lookup: ask. */
export async function decideWithLookup(
  tool: string,
  input: Record<string, unknown>,
  ticket: { worktree: string; branch: string; repo?: string },
  gh?: Gh,
  timeoutMs = LOOKUP_TIMEOUT_MS,
): Promise<"allow" | "ask"> {
  if (decide(tool, input, ticket.worktree, ticket.branch, ticket.repo) === "allow") return "allow";
  if (tool !== "Bash" || !gh || !ticket.branch) return "ask";
  const target = parseRunView(String(input.command));
  if (!target) return "ask";
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const ok = await Promise.race([
      ownsRun(target, ticket.branch, gh, ticket.worktree),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      }),
    ]);
    return ok ? "allow" : "ask";
  } finally {
    clearTimeout(timer);
  }
}

/** What the build is told about them. */
export function safeNetworkHint(branch: string): string {
  return `Outside the sandbox, these run without asking, each as a single command (no pipes, \`;\`, \`&&\` or redirects): \`git fetch origin [branch]\`, \`gh pr checks\` (no number: this branch's PR), \`gh run list --branch ${branch}\` and \`gh run view <run id>\` / \`gh run view --job <job id>\` for runs of this ticket's branch (\`${branch}\`) only (filter with --json/--jq; find run ids with the \`gh run list\` above). Runs of any other branch, and anything else outside the sandbox, ask the human, who may be away for hours.`;
}

/**
 * A command's words, or null if it uses any shell syntax: operators, redirects, expansions, globs, `~`, newlines.
 * Quotes are fine as long as nothing inside them expands: '…' as is, "…" without $, ` or \.
 */
export function words(command: string): string[] | null {
  const out: string[] = [];
  let cur: string | null = null;
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (c === " " || c === "\t") {
      if (cur !== null) out.push(cur), (cur = null);
    } else if (c === "'" || c === '"') {
      const end = command.indexOf(c, i + 1);
      if (end < 0) return null;
      const inner = command.slice(i + 1, end);
      if (c === '"' && /[$`\\]/.test(inner)) return null;
      cur = (cur ?? "") + inner;
      i = end;
    } else if (/[A-Za-z0-9_./:=,@%+-]/.test(c)) {
      cur = (cur ?? "") + c;
    } else return null;
  }
  if (cur !== null) out.push(cur);
  return out.length ? out : null;
}

/** True if p (absolute, or relative to root) stays inside root after resolving `..` and symlinks. root must be a realpath. */
export function isInside(p: string, root: string): boolean {
  return relativeInside(p, root) !== null;
}

/** p's path relative to root after resolving `..` and symlinks, or null if it leaves root. */
export function relativeInside(p: string, root: string): string | null {
  const rel = path.relative(root, realpathOfNearest(path.resolve(root, p)));
  return rel === "" || (rel.split(path.sep)[0] !== ".." && !path.isAbsolute(rel)) ? rel : null;
}

/** realpath that also works for files that don't exist yet (Write): resolve the nearest existing ancestor. */
function realpathOfNearest(p: string): string {
  const missing: string[] = [];
  let dir = p;
  while (!fs.existsSync(dir)) {
    const parent = path.dirname(dir);
    if (parent === dir) break;
    missing.unshift(path.basename(dir));
    dir = parent;
  }
  return path.join(fs.realpathSync.native(dir), ...missing);
}
