import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { once } from "node:events";
import { gitAsync, labGit, labGitAsync, parseGitHub } from "../../src/core/git.ts";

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

test("a fetch from a remote that never answers ends within a bound, instead of hanging the poll", async () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "labgit-"));
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: repo });
  // A server that accepts the connection and never answers: a stalled network, or a proxy that went quiet.
  const server = http.createServer(() => {}).listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = (server.address() as { port: number }).port;
  execFileSync("git", ["remote", "add", "origin", `http://127.0.0.1:${port}/octo/repo.git`], { cwd: repo });
  const was = process.env.GIT_HTTP_LOW_SPEED_TIME;
  process.env.GIT_HTTP_LOW_SPEED_TIME = "1"; // git's stall check, a minute by default, shortened to fit the test
  try {
    const git = await labGitAsync(repo);
    const fetched = git("fetch", "origin", "main").then(() => "done", () => "failed");
    const bound = new Promise((r) => setTimeout(() => r("still running"), 3000));
    assert.notEqual(await Promise.race([fetched, bound]), "still running", "git fetch has no timeout of its own");
  } finally {
    if (was === undefined) delete process.env.GIT_HTTP_LOW_SPEED_TIME;
    else process.env.GIT_HTTP_LOW_SPEED_TIME = was;
    server.closeAllConnections(); // ends the stuck fetch
    server.close();
  }
});

test("the server's git never prompts for credentials (GIT_TERMINAL_PROMPT=0)", async () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "labgit-"));
  execFileSync("git", ["init", "-q"], { cwd: repo });
  // An alias that starts with ! runs in git's own environment: what a credential prompt would see.
  const seen = (await gitAsync(repo, ["-c", "alias.promptenv=!echo \"[$GIT_TERMINAL_PROMPT]\"", "promptenv"])).trim();
  assert.equal(seen, "[0]");
});
