import fs from "node:fs";
import path from "node:path";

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
 * Policy: file tools inside the ticket's worktree run without asking.
 * Everything else (Bash, questions, paths outside the worktree) waits for the human.
 */
export function decide(tool: string, input: Record<string, unknown>, worktree: string): "allow" | "ask" {
  if (tool === "Bash") return SAFE_BASH.has(String(input.command).trim()) || isSafeNetwork(String(input.command)) ? "allow" : "ask";
  const field = PATH_FIELD[tool];
  if (!field) return "ask";
  const p = input[field];
  if (p === undefined && (tool === "Glob" || tool === "Grep")) return "allow"; // defaults to cwd, the worktree
  if (typeof p !== "string") return "ask";
  const rel = relativeInside(p, worktree);
  // git reads its config (hooks, fsmonitor, pager...) through `.git`: whoever writes there can make `git status` run anything.
  // Lowercase because macOS file systems are case-insensitive: `.GIT/config` is the same file.
  return rel !== null && !rel.split(path.sep).some((s) => s.toLowerCase() === ".git") ? "allow" : "ask";
}

/**
 * Step 09: network commands that run outside the sandbox without asking, with your git and gh logins. Sandboxed
 * commands never ask; these are the ones that need the network: fetch and merge the base branch, read the PR's CI.
 * Strict on purpose: one command, its words checked one by one, so nothing else rides along. See SAFE_NETWORK_HINT.
 */
export function isSafeNetwork(command: string): boolean {
  const w = words(command);
  if (!w) return false;
  const [cmd, sub, ...rest] = w;
  const flags = rest.filter((a) => a.startsWith("-"));
  const args = rest.filter((a) => !a.startsWith("-"));
  const only = (allowed: string[]) => flags.every((f) => allowed.includes(f));
  const branch = (b: string | undefined) => b === undefined || /^[A-Za-z0-9_][\w./-]*$/.test(b); // no `:` or `+`: it can't write a ref
  if (cmd === "git") {
    // Only origin: a path or URL as the remote would fetch from somewhere else.
    if (sub === "fetch") return only(["--prune", "-p", "--quiet", "-q", "--no-tags"]) && args.length <= 2 && (!args.length || args[0] === "origin") && branch(args[1]);
    if (sub === "pull") return only(["--no-edit", "--quiet", "-q", "--no-rebase", "--ff-only"]) && args.length <= 2 && (!args.length || args[0] === "origin") && branch(args[1]);
    if (sub === "merge") return only(["--no-edit", "--quiet", "-q", "--no-ff", "--ff-only", "--abort"]) && args.length <= 1 && (!args.length || /^origin\/[A-Za-z0-9_][\w./-]*$/.test(args[0]));
    return false;
  }
  if (cmd === "gh") {
    // Read-only subcommands, on this repo only (no --repo); --web would open your browser.
    const reads: Record<string, string[]> = { pr: ["view", "checks", "diff"], run: ["list", "view"], issue: ["view"] };
    return reads[sub]?.includes(args[0] ?? "") === true && !flags.some((f) => /^(-R|--repo|-w|--web)(=|$)/.test(f) || /^-R./.test(f));
  }
  // The lab's own install commands (tickets/deps.ts): from the lockfile, no install scripts.
  return INSTALLS.has(w.join(" "));
}

const INSTALLS = new Set([
  "npm ci --ignore-scripts --no-audit --no-fund",
  "pnpm install --frozen-lockfile --ignore-scripts",
  "yarn install --frozen-lockfile --ignore-scripts",
  "bun install --frozen-lockfile --ignore-scripts",
]);

/** What the build is told about them. */
export const SAFE_NETWORK_HINT = "Outside the sandbox, these run without asking, each as a single command (no pipes, `;`, `&&` or redirects): `git fetch origin [branch]`, `git pull origin [branch]`, `git merge origin/<branch>`, `gh pr view|checks|diff`, `gh run list|view` (filter with --json/--jq), `gh issue view`, and `npm ci --ignore-scripts --no-audit --no-fund`. Anything else outside the sandbox asks the human, who may be away for hours.";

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
