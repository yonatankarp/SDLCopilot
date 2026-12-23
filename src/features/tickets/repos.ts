import { PRODUCT_NAME } from "../../core/product.ts";
import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { gitAsync, gitEnv, parseGitHub } from "../../core/git.ts";
import { isInside } from "../../core/permissions.ts";
import type { Settings } from "../../core/settings.ts";
import { assertGitRepo } from "../../core/worktree.ts";

/**
 * Which repositories tickets can work on: git repos found under the folders you name (REPO_ROOTS), GitHub repos
 * cloned into the lab's data folder, and TARGET_REPO if set. Nothing else: a request to the API (an agent's curl,
 * say) can't point the lab at your home folder or anywhere it likes.
 */
export interface RepoSettings {
  roots: string[]; // where to look for local repos
  clones: string; // where GitHub repos are cloned: <data>/repos/<owner>/<name>
  extra: string[]; // TARGET_REPO
}
export interface Repo {
  path: string;
  name: string;
  source: "local" | "github";
}

const SKIP = new Set(["node_modules", "build", "dist", "target", "vendor", "out"]);
const MAX_REPOS = 500;

/** The repos' settings: where the repos you can pick come from. */
export const REPO_SETTINGS: Settings = {
  REPO_ROOTS: { meaning: "Comma-separated folders searched for git repos you can pick (default ~/Projects)" },
  TARGET_REPO: { meaning: "One more repo to offer, preselected in the form", check: (v) => void targetRepoOf(v) },
};

/** TARGET_REPO as a real git repo's path; null when not set. Throws a message naming it. */
export function targetRepoOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const dir = fs.realpathSync(value);
    assertGitRepo(dir);
    return dir;
  } catch (e) {
    throw new Error(`TARGET_REPO: ${(e as NodeJS.ErrnoException).code === "ENOENT" ? `there is no folder ${value}` : (e as Error).message}`);
  }
}

/** "~/Projects,/work" → absolute paths of the folders that exist. */
export function repoRoots(value: string | undefined): string[] {
  const home = os.homedir();
  return (value ?? path.join(home, "Projects"))
    .split(",")
    .map((r) => r.trim().replace(/^~(?=$|[/\\])/, home))
    .filter((r) => r && fs.existsSync(r))
    .map((r) => fs.realpathSync.native(r));
}

/** Git repos (a .git folder: a worktree's .git file doesn't count) up to `depth` folders below each root. */
export function findRepos(roots: string[], depth = 3): string[] {
  const found: string[] = [];
  const walk = (dir: string, left: number) => {
    if (found.length >= MAX_REPOS) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return; // unreadable: skip it
    }
    if (entries.some((e) => e.name === ".git" && e.isDirectory())) return void found.push(dir); // not inside a repo
    if (left === 0) return;
    for (const e of entries) if (e.isDirectory() && !e.name.startsWith(".") && !SKIP.has(e.name)) walk(path.join(dir, e.name), left - 1);
  };
  for (const root of roots) walk(root, depth);
  return [...new Set(found)].sort();
}

export function listRepos(s: RepoSettings): Repo[] {
  const clones = fs.existsSync(s.clones) ? findRepos([s.clones], 2) : [];
  const local = findRepos(s.roots).filter((r) => !clones.includes(r));
  const extra = s.extra.filter((r) => !local.includes(r) && !clones.includes(r));
  return [
    ...[...extra, ...local].map((p) => ({ path: p, name: path.basename(p), source: "local" as const })),
    ...clones.map((p) => ({ path: p, name: path.relative(s.clones, p).split(path.sep).join("/"), source: "github" as const })),
  ];
}

/**
 * The repo a request names, if the lab may work on it: inside a root, a clone, or TARGET_REPO, and a git repo
 * with a commit. Throws a message for the user otherwise.
 */
export function resolveRepo(input: unknown, s: RepoSettings): string {
  if (typeof input !== "string" || !input) throw new Error("Choose a repository");
  let real: string;
  try {
    real = fs.realpathSync.native(input);
  } catch {
    throw new Error(`There is no folder ${input}`);
  }
  const allowed = s.extra.includes(real) || [...s.roots, s.clones].some((r) => fs.existsSync(r) && isInside(real, fs.realpathSync.native(r)));
  if (!allowed) throw new Error(`${real} is outside the folders ${PRODUCT_NAME} may use (REPO_ROOTS, or a GitHub repo added here)`);
  if (!fs.existsSync(path.join(real, ".git"))) throw new Error(`${real} is not a git repository`);
  try {
    execFileSync("git", ["rev-parse", "--verify", "HEAD"], { cwd: real, stdio: "ignore" });
  } catch {
    throw new Error(`${real} has no commit yet: tickets branch from one`);
  }
  return real;
}


const run = promisify(execFile);

/**
 * Clones a GitHub repo into the lab's clones folder (or returns the existing clone). gh first, which brings your
 * GitHub login for private repos; plain git over https if gh isn't there.
 */
export async function cloneGitHub(input: string, s: RepoSettings): Promise<string> {
  const gh = parseGitHub(input);
  if (!gh) throw new Error(`Not a GitHub repository: ${input}. Use owner/name or a github.com link`);
  const dir = path.join(s.clones, gh.owner, gh.name);
  if (fs.existsSync(path.join(dir, ".git"))) return fs.realpathSync.native(dir);
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const slug = `${gh.owner}/${gh.name}`;
  try {
    await run("gh", ["repo", "clone", slug, dir], { timeout: 10 * 60_000, env: gitEnv() }); // gh runs git: no prompt there either
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") {
      fs.rmSync(dir, { recursive: true, force: true });
      throw new Error(`Could not clone ${slug}: ${String((e as { stderr?: string }).stderr || (e as Error).message).trim()}`);
    }
    try {
      await run("git", ["clone", `https://github.com/${slug}.git`, dir], { timeout: 10 * 60_000, env: gitEnv() });
    } catch (e2) {
      fs.rmSync(dir, { recursive: true, force: true });
      throw new Error(`Could not clone ${slug}: ${String((e2 as { stderr?: string }).stderr || (e2 as Error).message).trim()}`);
    }
  }
  return fs.realpathSync.native(dir);
}

/**
 * What your checkout gives a ticket, and what its review diff is measured against. A clone: GitHub's default
 * branch (fetch it first: see fetchClone), so a ticket never starts from a stale copy. A local repo: its current
 * commit, which startRef swaps for origin's default branch when the checkout is on another branch or behind.
 */
export function baseRef(repo: string, s: RepoSettings): string {
  return fs.existsSync(s.clones) && isInside(repo, fs.realpathSync.native(s.clones)) ? "refs/remotes/origin/HEAD" : "HEAD";
}

/**
 * Where a ticket's change is measured from: a clone's default branch, or for a local repo the branch the ticket
 * started from (not whatever your checkout has open now; another branch would show main's new commits as the
 * ticket's). That branch gone, or none known: HEAD, as before.
 */
export async function ticketBaseRef(repo: string, s: RepoSettings, baseBranch: string | null): Promise<string> {
  const ref = baseRef(repo, s);
  if (!baseBranch) return ref;
  // A local branch first, as a bare name: baseCommit asks for its @{upstream}, which a refs/heads/ path doesn't resolve.
  // Then GitHub's copy: a clone has no local branches, and a branch you chose may only be on GitHub.
  if (ref === "HEAD" && (await hasRef(repo, `refs/heads/${baseBranch}`))) return baseBranch;
  const remote = `refs/remotes/origin/${baseBranch}`;
  return (await hasRef(repo, remote)) ? remote : ref;
}

const hasRef = (repo: string, ref: string) => gitAsync(repo, ["rev-parse", "--verify", "--quiet", ref]).then(() => true, () => false);

/**
 * Where a new ticket starts, and a line saying so for the ticket. The branch you chose: it must exist, locally or
 * on GitHub for a local repo, on GitHub for a clone. Nothing chosen: a clone's default branch; a local repo's
 * checkout if it is on origin's default branch and not behind it, else origin's default branch after a fetch (a
 * checkout on an old feature branch would start the ticket, and target its PR, there). No origin: the checkout.
 */
export async function startRef(repo: string, s: RepoSettings, branch?: string): Promise<{ ref: string; branch: string | null; note: string }> {
  const ref = baseRef(repo, s);
  if (!branch) {
    if (ref !== "HEAD") {
      const open = branchOf(repo, ref);
      return { ref, branch: open, note: `Started from ${open ?? ref} on GitHub, fetched just now.` };
    }
    const hasOrigin = await gitOk(repo, "remote", "get-url", "origin"); // first: the server answers between it and resolveRepo's sync git
    const open = branchOf(repo, ref);
    const fallback = { ref, branch: open, note: `Started from your checkout${open ? `'s branch ${open}` : " (no branch checked out)"}: it has no origin to start from.` };
    if (!hasOrigin) return fallback;
    await gitAsync(repo, ["fetch", "--quiet", "origin"], { timeout: 5 * 60_000 }).catch(() => {}); // offline: the last fetched copy will do
    await setHead(repo);
    const main = branchOf(repo, "refs/remotes/origin/HEAD");
    if (!main) return fallback;
    const behind = open === main && Number((await gitOut(repo, "rev-list", "--count", "HEAD..@{upstream}")) ?? 0) > 0;
    if (open === main && !behind) return { ref, branch: open, note: `Started from your checkout's branch ${main}, up to date with origin.` };
    const why = open === main ? `your checkout's ${main} is behind origin` : open ? `your checkout is on ${open}` : "your checkout has no branch open";
    return { ref: `refs/remotes/origin/${main}`, branch: main, note: `Started from origin/${main}, fetched just now: ${why}. To start from another branch, move the ticket while its spec or plan waits for you.` };
  }
  try {
    execFileSync("git", ["check-ref-format", "--branch", branch], { cwd: repo, stdio: "ignore" });
  } catch {
    throw new Error(`"${branch}" is not a branch name`);
  }
  let found: string | undefined;
  for (const r of [...(ref === "HEAD" ? [`refs/heads/${branch}`] : []), `refs/remotes/origin/${branch}`]) if (!found && (await hasRef(repo, r))) found = r;
  if (!found) throw new Error(`There is no branch "${branch}" in ${repo}${ref === "HEAD" ? " or its origin" : " on GitHub"}`);
  return { ref: found, branch, note: `Started from ${branch}, the branch you chose.` };
}

const gitOut = (repo: string, ...args: string[]): Promise<string | null> => gitAsync(repo, args, { timeout: 5 * 60_000 }).then((o) => o.trim(), () => null);
const gitOk = async (repo: string, ...args: string[]) => (await gitOut(repo, ...args)) !== null;
/** origin/HEAD as GitHub has it now: git sets it once, at the clone, so a renamed default branch (main to trunk) is missed. */
const setHead = (repo: string) => gitOut(repo, "remote", "set-head", "origin", "--auto"); // offline: the one we have will do

/** Brings a clone up to date with GitHub before a ticket branches from it. Local repos: startRef fetches when it needs to. */
export async function fetchClone(repo: string, s: RepoSettings): Promise<void> {
  if (baseRef(repo, s) === "HEAD") return;
  await gitAsync(repo, ["fetch", "--quiet", "origin"], { timeout: 5 * 60_000 });
  await setHead(repo);
}

/** The branch name behind `ref` at ticket creation: HEAD's branch (null if detached), or a clone's default branch. */
export function branchOf(repo: string, ref: string): string | null {
  try {
    const name = execFileSync("git", ["symbolic-ref", "--quiet", "--short", ref], { cwd: repo, encoding: "utf8", stdio: "pipe" }).trim();
    return ref === "HEAD" ? name : name.replace(/^origin\//, "");
  } catch {
    return null;
  }
}
