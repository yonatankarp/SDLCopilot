import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { baseRef, cloneGitHub, fetchClone, findRepos, listRepos, repoRoots, resolveRepo, startRef, ticketBaseRef, type RepoSettings } from "../../../src/features/tickets/repos.ts";
import { createWorktree, reviewDiff } from "../../../src/core/worktree.ts";

const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();

const commit = (repo: string, file: string, text: string) => {
  fs.writeFileSync(path.join(repo, file), text);
  git(repo, "add", "-A");
  git(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qm", file);
};

function newRepo(dir: string, withCommit = true): string {
  fs.mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  if (withCommit) commit(dir, "README.md", "hi\n");
  return dir;
}

const tmp = () => fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-repos-")));

test("findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees", async () => {
  const root = tmp();
  const a = newRepo(path.join(root, "a"));
  const deep = newRepo(path.join(root, "work", "team", "b"));
  newRepo(path.join(root, "a", "nested")); // inside a repo: a submodule or vendored copy, not a project of its own
  newRepo(path.join(root, "x", "node_modules", "dep"));
  newRepo(path.join(root, ".cache", "c"));
  newRepo(path.join(root, "too", "deep", "down", "d"));
  git(a, "worktree", "add", "-q", path.join(root, "wt"), "-b", "w"); // its .git is a file
  assert.deepEqual(findRepos([root]), [a, deep]);
});

test("repoRoots: ~ is your home; folders that don't exist are left out", async () => {
  const home = os.homedir();
  assert.deepEqual(repoRoots(`~,${path.join(home, "no-such-folder-lab")}`), [fs.realpathSync.native(home)]);
});

test("resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit", async () => {
  const root = tmp();
  const elsewhere = tmp();
  const s: RepoSettings = { roots: [path.join(root, "projects")], clones: path.join(root, "clones"), extra: [newRepo(path.join(elsewhere, "target"))] };
  const ok = newRepo(path.join(root, "projects", "ok"));
  assert.equal(resolveRepo(path.join(root, "projects", "x", "..", "ok"), s), ok);
  assert.equal(resolveRepo(s.extra[0], s), s.extra[0], "TARGET_REPO, even outside the roots");
  assert.throws(() => resolveRepo(newRepo(path.join(elsewhere, "other")), s), /outside the folders SDLCopilot may use/);
  assert.throws(() => resolveRepo(os.homedir(), s), /outside/);
  fs.mkdirSync(path.join(root, "projects", "plain"));
  assert.throws(() => resolveRepo(path.join(root, "projects", "plain"), s), /not a git repository/);
  assert.throws(() => resolveRepo(newRepo(path.join(root, "projects", "empty"), false), s), /no commit yet/);
  assert.throws(() => resolveRepo(path.join(root, "projects", "nope"), s), /There is no folder/);
  assert.throws(() => resolveRepo(undefined, s), /Choose a repository/);
});

test("cloneGitHub refuses anything that isn't a GitHub repo before running anything", async () => {
  const s: RepoSettings = { roots: [], clones: path.join(tmp(), "clones"), extra: [] };
  await assert.rejects(cloneGitHub("https://evil.example/x/y", s), /Not a GitHub repository/);
  assert.ok(!fs.existsSync(s.clones));
});

test("a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there", async () => {
  const root = tmp();
  const upstream = newRepo(path.join(root, "upstream")); // stands in for GitHub
  const s: RepoSettings = { roots: [], clones: path.join(root, "clones"), extra: [] };
  const clone = path.join(s.clones, "octo", "repo");
  git(root, "clone", "-q", upstream, clone);
  assert.equal(baseRef(clone, s), "refs/remotes/origin/HEAD");
  assert.equal(baseRef(upstream, s), "HEAD", "a local repo: its own current commit, as before");
  assert.deepEqual(listRepos(s), [{ path: fs.realpathSync.native(clone), name: "octo/repo", source: "github" }]);

  commit(upstream, "new.md", "someone else's change\n"); // GitHub moved on since the clone
  await fetchClone(clone, s);
  const { worktree } = createWorktree(clone, path.join(root, "wts"), "t-1", "Fix", baseRef(clone, s));
  assert.ok(fs.existsSync(path.join(worktree, "new.md")), "the ticket starts from what's on GitHub now");
  fs.writeFileSync(path.join(worktree, "README.md"), "fixed\n");
  const diff = await reviewDiff(clone, worktree, baseRef(clone, s));
  assert.match(diff, /\+fixed/);
  assert.doesNotMatch(diff, /new\.md/, "upstream's change isn't the ticket's");
});

test("a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now", async () => {
  const root = tmp();
  const upstream = newRepo(path.join(root, "upstream")); // stands in for GitHub
  const s: RepoSettings = { roots: [], clones: path.join(root, "clones"), extra: [] };
  const local = path.join(root, "local");
  git(root, "clone", "-q", upstream, local);
  const { worktree } = createWorktree(local, path.join(root, "wts"), "t-1", "Fix", baseRef(local, s));
  fs.writeFileSync(path.join(worktree, "README.md"), "fixed\n");
  // Another ticket merges on GitHub; this one merges main to keep its PR up to date.
  commit(upstream, "other.md", "another ticket's change\n");
  git(local, "fetch", "-q", "origin");
  git(worktree, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "merge", "-q", "--no-edit", "origin/main");
  // Meanwhile your checkout moves to a branch of your own, cut from the old main and never pushed.
  git(local, "checkout", "-q", "-b", "mine");

  assert.match(await reviewDiff(local, worktree, baseRef(local, s)), /other\.md/, "the old base: main's change looks like the ticket's");
  const base = await ticketBaseRef(local, s, "main");
  assert.equal(base, "main");
  const diff = await reviewDiff(local, worktree, base);
  assert.match(diff, /\+fixed/);
  assert.doesNotMatch(diff, /other\.md/);
  assert.equal(await ticketBaseRef(local, s, "gone"), "HEAD", "its branch deleted: HEAD, as before");
  assert.equal(await ticketBaseRef(local, s, null), "HEAD");
});

const pick = ({ ref, branch }: { ref: string; branch: string | null }) => ({ ref, branch });

test("startRef: a ticket starts from the branch you chose (local, or only on GitHub)", async () => {
  const root = tmp();
  const upstream = newRepo(path.join(root, "upstream")); // stands in for GitHub
  git(upstream, "branch", "kotlin-rewrite");
  const s: RepoSettings = { roots: [], clones: path.join(root, "clones"), extra: [] };
  const local = path.join(root, "local");
  git(root, "clone", "-q", upstream, local);
  git(local, "checkout", "-q", "-b", "creation-look"); // your checkout, on a branch never pushed (#274's ticket)

  assert.deepEqual(await startRef(local, s, "main"), { ref: "refs/heads/main", branch: "main", note: "Started from main, the branch you chose." });
  assert.deepEqual(pick(await startRef(local, s, "kotlin-rewrite")), { ref: "refs/remotes/origin/kotlin-rewrite", branch: "kotlin-rewrite" }, "only on GitHub");
  await assert.rejects(() => startRef(local, s, "nope"), /There is no branch "nope"/);
  await assert.rejects(() => startRef(local, s, "a..b"), /not a branch name/);

  // A ticket started from a branch only on GitHub measures its change from there.
  const { worktree } = createWorktree(local, path.join(root, "wts"), "t-1", "Fix", (await startRef(local, s, "kotlin-rewrite")).ref);
  assert.equal(await ticketBaseRef(local, s, "kotlin-rewrite"), "refs/remotes/origin/kotlin-rewrite");
  fs.writeFileSync(path.join(worktree, "README.md"), "fixed\n");
  assert.match(await reviewDiff(local, worktree, await ticketBaseRef(local, s, "kotlin-rewrite")), /\+fixed/);
});

test("startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched", async () => {
  const root = tmp();
  const upstream = newRepo(path.join(root, "upstream")); // stands in for GitHub
  const s: RepoSettings = { roots: [], clones: path.join(root, "clones"), extra: [] };
  const local = path.join(root, "local");
  git(root, "clone", "-q", upstream, local);

  const fresh = await startRef(local, s);
  assert.deepEqual(pick(fresh), { ref: "HEAD", branch: "main" }, "on main and up to date: your checkout");
  assert.match(fresh.note, /your checkout's branch main, up to date/);
  commit(local, "mine.md", "not pushed yet\n");
  assert.equal((await startRef(local, s)).ref, "HEAD", "ahead of origin: still your checkout");
  git(local, "reset", "-q", "--hard", "HEAD~1");

  // An old feature branch (re-roll's claude/creation-look), while main moves on GitHub.
  git(local, "checkout", "-q", "-b", "creation-look");
  commit(upstream, "kotlin.md", "main moved on\n");
  const stale = await startRef(local, s);
  assert.deepEqual(pick(stale), { ref: "refs/remotes/origin/main", branch: "main" }, "the PR targets main, not the checkout's branch");
  assert.match(stale.note, /Started from origin\/main, fetched just now: your checkout is on creation-look/);
  const { worktree } = createWorktree(local, path.join(root, "wts"), "t-1", "Fix", stale.ref);
  assert.ok(fs.existsSync(path.join(worktree, "kotlin.md")), "fetched before branching: main's new commit is there");
  fs.writeFileSync(path.join(worktree, "README.md"), "fixed\n");
  const diff = await reviewDiff(local, worktree, await ticketBaseRef(local, s, stale.branch));
  assert.match(diff, /\+fixed/);
  assert.doesNotMatch(diff, /kotlin\.md/, "measured from origin/main, though your local main is behind it");

  // On main, but behind it.
  git(local, "checkout", "-q", "main");
  commit(upstream, "later.md", "and again\n");
  const behind = await startRef(local, s);
  assert.deepEqual(pick(behind), { ref: "refs/remotes/origin/main", branch: "main" });
  assert.match(behind.note, /your checkout's main is behind origin/);
  git(local, "checkout", "-q", "--detach");
  assert.match((await startRef(local, s)).note, /no branch open/);
});

test("startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout", async () => {
  const root = tmp();
  const upstream = newRepo(path.join(root, "upstream"));
  const s: RepoSettings = { roots: [], clones: path.join(root, "clones"), extra: [] };
  const local = newRepo(path.join(root, "local"));
  git(local, "checkout", "-q", "-b", "work");
  const alone = await startRef(local, s);
  assert.deepEqual(pick(alone), { ref: "HEAD", branch: "work" }, "no origin: as before");
  assert.match(alone.note, /no origin/);
  git(local, "remote", "add", "origin", upstream);
  assert.deepEqual(pick(await startRef(local, s)), { ref: "refs/remotes/origin/main", branch: "main" });
});
