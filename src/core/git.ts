import { PRODUCT_SLUG } from "./product.ts";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

// The server's own commits: hooks off (a worktree can set core.hooksPath to files the agent wrote, and
// post-commit hooks run even with --no-verify), no fsmonitor, no signing prompt. Its own identity, not yours.
export const GIT = [
  "-c", "core.fsmonitor=false",
  "-c", "commit.gpgsign=false",
  "-c", `user.name=${PRODUCT_SLUG}`,
  "-c", `user.email=${PRODUCT_SLUG}@localhost`,
];

/** A git call that runs longer than this is killed: a network one that stalls would otherwise hold its ticket forever. */
export const GIT_TIMEOUT = 10 * 60_000;

/**
 * The environment of every git the server runs: no terminal prompt for a password and none from ssh (BatchMode: no
 * passphrase or host-key question), so a missing login fails at once. An https transfer that sends under 1 byte a
 * second for a minute ends (git's own low-speed check), long before GIT_TIMEOUT. Read at each call.
 */
export function gitEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return {
    ...env,
    GIT_TERMINAL_PROMPT: "0",
    // shortcut: overrides a repo's core.sshCommand (GIT_SSH_COMMAND wins over it); read that config first if a repo needs its own ssh.
    GIT_SSH_COMMAND: `${env.GIT_SSH_COMMAND || "ssh"} -o BatchMode=yes`,
    GIT_HTTP_LOW_SPEED_LIMIT: env.GIT_HTTP_LOW_SPEED_LIMIT || "1",
    GIT_HTTP_LOW_SPEED_TIME: env.GIT_HTTP_LOW_SPEED_TIME || "60",
  };
}

/**
 * git as the server runs it in `cwd` (a worktree or a repo): GIT's settings, and hooks off on every OS. Hooks point
 * at a folder that doesn't exist, inside the repo's .git, where neither the agent (asks) nor a check (sandbox) can
 * create it. /dev/null would be C:\dev\null on Windows. Off for push and merge too: a repo can set core.hooksPath to
 * a tracked folder, and then the agent's files are the hooks.
 */
export function labGit(cwd: string): (...args: string[]) => string {
  // Node's default 1 MB output cap fails a merge of a long-lived branch: finishing it diffs everything it brought in (ENOBUFS).
  const run = (args: string[]) => execFileSync("git", [...GIT, ...args], { cwd, env: gitEnv(), timeout: GIT_TIMEOUT, encoding: "utf8", stdio: "pipe", maxBuffer: 64 * 1024 * 1024 });
  const noHooks = path.resolve(cwd, run(["rev-parse", "--git-common-dir"]).trim(), "lab-no-hooks");
  // The agent may write its branch's ref (it commits in its sandbox): one that says `ref: refs/heads/main` would have
  // the server's commits move main. HEAD must name its branch directly. Detached or unborn: nothing to check.
  const head = (...a: string[]) => { try { return run(["symbolic-ref", "-q", ...a, "HEAD"]).trim(); } catch { return ""; } };
  const branch = head("--no-recurse");
  if (branch !== head()) throw new Error(`${branch} points at another branch (${head()}), so git won't run in ${cwd}`);
  return (...args) => run(["-c", `core.hooksPath=${noHooks}`, ...args]);
}

const execFileAsync = promisify(execFile);

/**
 * git without blocking the server: a fetch, push or worktree add takes seconds on a big repo, and the server answers
 * nothing while a synchronous one runs. Errors carry git's stderr, as execFileSync's do.
 */
export async function gitAsync(cwd: string, args: string[], opts: { timeout?: number; env?: NodeJS.ProcessEnv } = {}): Promise<string> {
  return (await execFileAsync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: GIT_TIMEOUT, ...opts, env: gitEnv(opts.env) })).stdout;
}

/** gitAsync's bytes as git wrote them: a file at a commit may be an image. */
export async function gitBuffer(cwd: string, args: string[]): Promise<Buffer> {
  return (await execFileAsync("git", args, { cwd, encoding: "buffer", maxBuffer: 64 * 1024 * 1024, timeout: GIT_TIMEOUT, env: gitEnv() })).stdout;
}

/** labGit, run without blocking the server: the same settings, hooks off, and the same check of HEAD. */
export async function labGitAsync(cwd: string): Promise<(...args: string[]) => Promise<string>> {
  const run = (args: string[]) => gitAsync(cwd, [...GIT, ...args]);
  const noHooks = path.resolve(cwd, (await run(["rev-parse", "--git-common-dir"])).trim(), "lab-no-hooks");
  const head = async (...a: string[]) => (await run(["symbolic-ref", "-q", ...a, "HEAD"]).catch(() => "")).trim();
  const branch = await head("--no-recurse");
  const target = await head();
  if (branch !== target) throw new Error(`${branch} points at another branch (${target}), so git won't run in ${cwd}`);
  return (...args) => run(["-c", `core.hooksPath=${noHooks}`, ...args]);
}

/**
 * owner/name from "owner/name", "https://github.com/owner/name(.git)" or "git@github.com:owner/name.git"; null
 * otherwise. Neither part may start with "-": it reaches `gh repo clone` as an argument, where it would be an option.
 */
export function parseGitHub(input: string): { owner: string; name: string } | null {
  const m = input.trim().match(/^(?:(?:https:\/\/)?github\.com\/|git@github\.com:)?([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_.][A-Za-z0-9._-]{0,99}?)(?:\.git)?\/?$/);
  if (!m || m[2] === "." || m[2] === "..") return null;
  return { owner: m[1], name: m[2] };
}

/** owner/name when the repo's origin is on GitHub. The configured URL, not one rewritten by insteadOf. */
export function githubOrigin(repo: string): { owner: string; name: string } | null {
  try {
    return parseGitHub(execFileSync("git", ["config", "--get", "remote.origin.url"], { cwd: repo, encoding: "utf8", stdio: "pipe" }).trim());
  } catch {
    return null; // no origin
  }
}

/** GitHub's CLI, with your gh login (ship opens PRs, issues reads them). Tests pass a fake. */
export type Gh = (args: string[], cwd: string) => Promise<string>;
export const gh: Gh = async (args, cwd) => (await execFileAsync("gh", args, { cwd, timeout: 2 * 60_000 })).stdout;
