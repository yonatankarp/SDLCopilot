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
