import { execFileSync } from "node:child_process";
import { gitAsync, labGit, labGitAsync } from "./git.ts";
import fs from "node:fs";
import path from "node:path";

/** Agents only ever run in a worktree, so the target must be a git repo with a commit to branch from. */
export function assertGitRepo(repo: string): void {
  try {
    execFileSync("git", ["rev-parse", "--verify", "HEAD"], { cwd: repo, stdio: "ignore" });
  } catch {
    throw new Error(`Not a git repository with at least one commit: ${repo}`);
  }
}

/** "Add a sub() function!" → "add-a-sub-function": lowercase ASCII letters, digits and dashes, cut at a word. */
export function slugify(text: string, max = 50): string {
  const s = text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1).lastIndexOf("-");
  return s.slice(0, cut > 0 ? cut : max).replace(/-$/, "");
}

/**
 * The ticket's name for people: its title as a slug, plus the end of its id, e.g. add-sub-function-650a.
 * The tail keeps two tickets with the same title apart, and finds the ticket on the board. A title with
 * no Latin letters or digits (Hebrew, say) has an empty slug, so it becomes ticket-650a.
 */
export function ticketName(title: string, id: string): string {
  return `${slugify(title) || "ticket"}-${id.split("-").pop()}`;
}

/** Creates branch agent/<ticket name> in its own worktree under root, which lives outside the target repo. */
export function createWorktree(repo: string, root: string, ticketId: string, title: string, base = "HEAD"): { branch: string; worktree: string } {
  const branch = `agent/${ticketName(title, ticketId)}`;
  const dir = path.join(root, ticketId);
  execFileSync("git", ["worktree", "add", "-b", branch, dir, base], { cwd: repo, stdio: "pipe" });
  return { branch, worktree: fs.realpathSync.native(dir) };
}

/** createWorktree without blocking the server: checking out a big repo takes seconds. */
export async function addWorktree(repo: string, root: string, ticketId: string, title: string, base = "HEAD"): Promise<{ branch: string; worktree: string }> {
  const branch = `agent/${ticketName(title, ticketId)}`;
  const dir = path.join(root, ticketId);
  await gitAsync(repo, ["worktree", "add", "-b", branch, dir, base]);
  return { branch, worktree: fs.realpathSync.native(dir) };
}

/**
 * Removes a ticket's worktree: its folder and git's record of it (a branch with a record left can't be deleted).
 * Without a .git the folder is a leftover git may no longer know (you deleted the worktree, something wrote there
 * since), which `git worktree remove` refuses.
 */
export function removeWorktree(repo: string, worktree: string): void {
  if (!worktree) return;
  const remove = () => labGit(repo)("worktree", "remove", "--force", worktree);
  if (fs.existsSync(path.join(worktree, ".git"))) return void remove();
  fs.rmSync(worktree, { recursive: true, force: true });
  try {
    remove();
  } catch {} // no record left either
}

/**
 * Moves the ticket's own commits (those after `from`) onto `to`: the branch then starts from another base. Throws
 * with git's message, the branch left as it was, when they don't apply there.
 */
export function moveBranch(worktree: string, from: string, to: string): void {
  // labGit: hooks off (a tracked hooks folder would be the agent's files) and the lab's own identity for the rebased commits.
  const git = labGit(worktree);
  try {
    git("rebase", "--onto", to, from);
  } catch (e) {
    try {
      git("rebase", "--abort");
    } catch {} // nothing to abort: the rebase never started
    throw new Error(String((e as { stderr?: Buffer }).stderr ?? (e as Error).message).trim());
  }
}

/** The commit the ticket's branch started from: where it left `baseRef` (the repo's HEAD, or a clone's default branch). */
export async function baseCommit(repo: string, worktree: string, baseRef = "HEAD"): Promise<string> {
  const git = async (cwd: string, ...args: string[]) => (await gitAsync(cwd, args)).trim();
  const base = await git(worktree, "merge-base", "HEAD", await git(repo, "rev-parse", baseRef));
  // The lab may have merged the base branch's newer commits from GitHub (09c) while your checkout is behind: then
  // the branch left from where its upstream is, or the reviewer would see those commits as the ticket's.
  try {
    const newer = await git(worktree, "merge-base", "HEAD", await git(repo, "rev-parse", `${baseRef}@{upstream}`));
    await git(worktree, "merge-base", "--is-ancestor", base, newer);
    return newer;
  } catch {
    return base; // no upstream, or it isn't newer
  }
}

/** The files a ticket changed since its base: committed, uncommitted and new (not ignored), without the audit trail. */
export async function changedFiles(repo: string, worktree: string, baseRef = "HEAD", exclude: string[] = []): Promise<string[]> {
  const git = (...args: string[]) => gitAsync(worktree, args);
  const base = await baseCommit(repo, worktree, baseRef);
  const skip = exclude.map((p) => `:(exclude)${p}`);
  const names = [...(await git("diff", "--name-only", "-z", base, "--", ".", ...skip)).split("\0"), ...(await git("ls-files", "--others", "--exclude-standard", "-z", "--", ".", ...skip)).split("\0")];
  return [...new Set(names.filter(Boolean))];
}

/** The first `bytes` of a file, never through a link (O_NOFOLLOW: one swapped in after the lstat fails to open). */
function readStart(file: string, bytes: number): Buffer {
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0));
  try {
    const buf = Buffer.alloc(bytes);
    return buf.subarray(0, fs.readSync(fd, buf, 0, bytes, 0));
  } finally {
    fs.closeSync(fd);
  }
}

/** Lockfiles and generated files: a dependency bump is thousands of lines no reviewer reads, and would push the code past the cut. */
const GENERATED = ["package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "pnpm-lock.yaml", "bun.lock", "bun.lockb", "Cargo.lock", "go.sum", "poetry.lock", "Pipfile.lock", "uv.lock", "Gemfile.lock", "composer.lock", "gradle.lockfile", "*.min.js", "*.min.css", "*.map"];

/**
 * The ticket's change, for the reviewer: everything in the worktree that differs from where the branch left
 * `base` (the repo's current commit, or a clone's GitHub default branch; committed or not), plus new files, which `git diff` doesn't list. Paths in
 * `exclude` (the audit trail: the server wrote it) and GENERATED are left out. Cut at `max` characters, with a note saying so.
 */
export async function reviewDiff(repo: string, worktree: string, baseRef = "HEAD", max = 150_000, exclude: string[] = []): Promise<string> {
  const git = (...args: string[]) => gitAsync(worktree, args);
  const base = await baseCommit(repo, worktree, baseRef);
  const skip = [...exclude.map((p) => `:(exclude)${p}`), ...GENERATED.map((g) => `:(exclude,glob)**/${g}`)];
  let diff = await git("diff", base, "--", ".", ...skip);
  let unread = 0; // new files' bytes past the cut: counted, never read (an agent can leave a 50 MB log behind)
  for (const file of (await git("ls-files", "--others", "--exclude-standard", "-z", "--", ".", ...skip)).split("\0").filter(Boolean)) {
    // lstat, not stat: the agent can make a link to a file outside its worktree (a key in home) that its sandbox can't read.
    const full = path.join(worktree, file);
    const st = fs.lstatSync(full);
    const head = `diff --git a/${file} b/${file}\nnew file\n--- /dev/null\n+++ b/${file}\n`;
    if (diff.length > max && st.isFile()) {
      unread += head.length + st.size;
      continue;
    }
    const bytes = st.isFile() ? Math.min(st.size, max + 1) : 0;
    unread += st.isFile() ? st.size - bytes : 0;
    const text = st.isSymbolicLink() ? null : st.isFile() ? readStart(full, bytes).toString("utf8") : "\0";
    const body = text === null ? `+symlink -> ${fs.readlinkSync(full)}\n` : text.includes("\0") ? "Binary file\n" : text.split("\n").map((l) => `+${l}`).join("\n") + "\n";
    diff += head + body;
  }
  const total = diff.length + unread;
  return total > max ? `${diff.slice(0, max)}\n\n[The diff is cut here: ${total} characters in all. Read the files for the rest.]` : diff;
}

/**
 * Merges `baseRef`'s newer commits into the worktree's branch (GitHub's copy fetched first): "current" when it has
 * none, "conflict" when the merge failed (undone, so the branch is as it was).
 */
export async function mergeBaseInto(repo: string, worktree: string, baseRef: string): Promise<"merged" | "current" | "conflict"> {
  const remote = baseRef.match(/^refs\/remotes\/origin\/(.+)$/)?.[1];
  if (remote) await gitAsync(repo, ["fetch", "origin", remote]).catch(() => {}); // offline: merge what we have
  const commit = (await gitAsync(repo, ["rev-parse", "--verify", `${baseRef}^{commit}`])).trim();
  const git = await labGitAsync(worktree);
  if (await git("merge-base", "--is-ancestor", commit, "HEAD").then(() => true, () => false)) return "current";
  try {
    await git("merge", "--no-edit", "-m", `Merge ${baseRef.replace(/^refs\/remotes\//, "")} into the branch`, commit);
    return "merged";
  } catch {
    await git("merge", "--abort").catch(() => {});
    return "conflict";
  }
}

/**
 * Brings the worktree's branch up to date with the base as GitHub has it now: the fetch must work (unlike mergeBaseInto's
 * offline fallback). Returns the base's name ("origin/main"); throws when the fetch fails or the merge conflicts (undone).
 */
export async function updateFromBase(repo: string, worktree: string, baseRef: string): Promise<string> {
  const remote = baseRef.match(/^refs\/remotes\/origin\/(.+)$/)?.[1];
  if (remote) await gitAsync(repo, ["fetch", "origin", remote]);
  const shown = baseRef.replace(/^refs\/remotes\//, "");
  if ((await mergeBaseInto(repo, worktree, baseRef)) === "conflict") throw new Error(`merging ${shown} conflicted`);
  return shown;
}
