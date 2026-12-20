import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { labGit, parseGitHub } from "../../src/core/git.ts";

test("parseGitHub: owner/name or a github.com link; nothing else is cloned", () => {
  for (const input of ["octo/repo", "https://github.com/octo/repo", "https://github.com/octo/repo.git", "github.com/octo/repo/", "git@github.com:octo/repo.git"])
    assert.deepEqual(parseGitHub(input), { owner: "octo", name: "repo" }, input);
  assert.deepEqual(parseGitHub("my-org/my.repo_2"), { owner: "my-org", name: "my.repo_2" });
  for (const input of ["octo", "octo/repo/tree/main", "https://gitlab.com/octo/repo", "https://evil.example/github.com/octo/repo", "octo/..", "../etc/passwd", "file:///tmp/x", "-oops/x", "octo/-x", "--upload-pack=x/y"])
    assert.equal(parseGitHub(input), null, input);
});

test("labGit returns output over 1 MB: a merge of a long-lived branch diffs that much (ENOBUFS)", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "labgit-"));
  execFileSync("git", ["init", "-q"], { cwd: repo });
  fs.writeFileSync(path.join(repo, "big.txt"), Array.from({ length: 30_000 }, (_, i) => `line ${i} ${"y".repeat(40)}`).join("\n"));
  const git = labGit(repo);
  git("add", "-A");
  assert.ok(git("diff", "--cached").length > 1024 * 1024);
});

test("labGit refuses a worktree whose branch says `ref: refs/heads/main`: its commits would move main", () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "labgit-"));
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: repo });
  execFileSync("git", ["commit", "-q", "--allow-empty", "-m", "i"], { cwd: repo, env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } });
  const wt = path.join(repo, "wt");
  execFileSync("git", ["worktree", "add", "-q", "-b", "agent/t-1", wt], { cwd: repo });
  labGit(wt)("status"); // a plain branch: fine
  fs.writeFileSync(path.join(repo, ".git", "refs", "heads", "agent", "t-1"), "ref: refs/heads/main\n"); // the agent may write its ref
  assert.throws(() => labGit(wt), /refs\/heads\/agent\/t-1 points at another branch \(refs\/heads\/main\)/);
  labGit(repo)("status"); // your checkout, on main: fine
});
