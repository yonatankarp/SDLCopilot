import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openStore, type Item } from "../../src/core/store.ts";
import { ARTIFACTS_ROOT, artifactDir, recordArtifacts } from "../../src/features/artifacts/artifacts.ts";
import { createWorktree, moveBranch, reviewDiff, slugify, ticketName } from "../../src/core/worktree.ts";
import { createTicket, makeLab, MODELS, type TestTicket } from "../lab.ts";

const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

function fixture() {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-art-")));
  const repo = path.join(root, "repo");
  fs.mkdirSync(repo);
  git(repo, "init", "-q", "-b", "main");
  fs.writeFileSync(path.join(repo, "math.js"), "export const add = (a, b) => a - b;\n");
  git(repo, "add", "-A");
  git(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qm", "init");
  const { branch, worktree } = createWorktree(repo, path.join(root, "wts"), "t-mxir07j1-650a", "Fix add");
  const store = openStore(":memory:");
  const ticket: TestTicket = { statusSince: 0,
    id: "t-mxir07j1-650a", repo, baseBranch: "main", prUrl: null, title: "Fix add", prompt: "add() is wrong.\nFix it, keep it small.", models: MODELS, status: "done", phase: "build",
    branch, worktree, sessionId: "s", checkCommand: "node --test", costUsd: 0, priorCostUsd: 0, createdAt: Date.UTC(2026, 11, 11, 9, 30),
  };
  createTicket(store, ticket);
  // Every feature's files of the trail, as the server records them.
  const sections = makeLab({ store, review: { maxRounds: 1, diff: () => "" } }).core.sections();
  const record = (id: string, milestone: string) => recordArtifacts(store, id, milestone, sections);
  let n = 0;
  const add = (kind: Item["kind"], text: string, meta: Record<string, unknown>) =>
    store.saveItem({ id: `i${++n}`, ticketId: "t-mxir07j1-650a", kind, text, meta, ts: ticket.createdAt + n * 1000 });
  return { root, repo, worktree, store, ticket, add, record, dir: path.join(worktree, artifactDir(ticket)) };
}

test("ticket names: a readable slug of the title plus the end of the id, for the branch and the folder", async () => {
  assert.equal(slugify("Add a sub() function!"), "add-a-sub-function");
  assert.equal(slugify("  Café crème: über-fix  "), "cafe-creme-uber-fix");
  assert.equal(slugify("I want a subtract function so the calculator can take numbers away", 30), "i-want-a-subtract-function-so", "cut at a word");
  assert.equal(slugify("supercalifragilisticexpialidocious", 10), "supercalif", "one long word is cut hard");
  assert.equal(ticketName("הוסף פונקציה", "t-mxir07j1-650a"), "ticket-650a", "no Latin letters: still a valid name");

  const { ticket, dir, worktree } = fixture();
  assert.equal(ticket.branch, "agent/fix-add-650a");
  assert.equal(git(worktree, "branch", "--show-current"), "agent/fix-add-650a");
  assert.equal(path.basename(dir), "2026-12-11-fix-add-650a");
});

test("reviewDiff: the ticket's change, committed or not, new files included, the audit trail left out", async () => {
  const { repo, worktree, store, ticket, record } = fixture();
  fs.writeFileSync(path.join(worktree, "math.js"), "export const add = (a, b) => a + b;\n");
  fs.mkdirSync(path.join(worktree, "test"));
  fs.writeFileSync(path.join(worktree, "test", "math.test.js"), "assert(add(2, 3) === 5);\n");
  await record(ticket.id, "plan approved"); // a commit on the branch, under docs/agentic
  // The repo moves on meanwhile: its new commit isn't part of the ticket's change.
  fs.writeFileSync(path.join(repo, "other.js"), "x\n");
  git(repo, "add", "-A");
  git(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qm", "other");
  const diff = await reviewDiff(repo, worktree, "HEAD", undefined, [ARTIFACTS_ROOT]);
  assert.match(diff, /-export const add = \(a, b\) => a - b;\n\+export const add = \(a, b\) => a \+ b;/);
  assert.match(diff, /\+\+\+ b\/test\/math\.test\.js\n\+assert\(add\(2, 3\) === 5\);/, "a new file, which git diff alone doesn't show");
  assert.doesNotMatch(diff, /docs\/agentic|other\.js/);
  assert.match(await reviewDiff(repo, worktree, "HEAD", 40), /\[The diff is cut here: \d+ characters in all/);
});

test("proof: reviewDiff doesn't follow an untracked symlink out of the worktree", async () => {
  const { repo, worktree } = fixture();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "proof-secret-"));
  fs.writeFileSync(path.join(outside, "id_rsa"), "PROOF-SECRET-123\n");
  fs.symlinkSync(path.join(outside, "id_rsa"), path.join(worktree, "x")); // what `ln -s ~/.ssh/id_rsa x` in the agent's Bash makes
  const diff = await reviewDiff(repo, worktree, "HEAD", undefined, [ARTIFACTS_ROOT]);
  assert.doesNotMatch(diff, /PROOF-SECRET-123/, "the link's target is outside the worktree: its text must not reach the reviewer");
});

test("proof: moveBranch runs no repo hooks (as labGit doesn't)", async () => {
  const { root, repo, worktree } = fixture();
  const marker = path.join(root, "hook-ran");
  // A hooks folder in the tracked tree (husky's way): the agent can write it from its worktree.
  git(repo, "config", "core.hooksPath", ".githooks");
  fs.mkdirSync(path.join(worktree, ".githooks"));
  fs.writeFileSync(path.join(worktree, ".githooks", "pre-rebase"), `#!/bin/sh\necho pre-rebase >> "${marker}"\n`, { mode: 0o755 });
  const from = git(worktree, "rev-parse", "HEAD");
  fs.writeFileSync(path.join(worktree, "math.js"), "export const add = (a, b) => a + b;\n");
  git(worktree, "add", "math.js");
  git(worktree, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qm", "fix");
  fs.writeFileSync(path.join(repo, "other.js"), "x\n");
  git(repo, "add", "other.js");
  git(repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qm", "other");
  moveBranch(worktree, from, git(repo, "rev-parse", "main"));
  assert.ok(!fs.existsSync(marker), "a hook the agent wrote ran in the server's own git (unsandboxed)");
});

test("reviewDiff doesn't read a large untracked file whole before it cuts the diff at max", async (t) => {
  const { repo, worktree } = fixture();
  fs.writeFileSync(path.join(worktree, "dump.log"), "x".repeat(50 * 1024 * 1024)); // 50 MB the agent left behind
  let biggest = 0;
  const read = fs.readFileSync;
  t.mock.method(fs, "readFileSync", function (this: unknown, ...a: Parameters<typeof read>) {
    const out = read.apply(this, a);
    biggest = Math.max(biggest, out.length);
    return out;
  });
  const diff = await reviewDiff(repo, worktree, "HEAD", 1000);
  assert.match(diff, /\[The diff is cut here/);
  assert.ok(biggest <= 1_000_000, `read ${biggest} bytes of one untracked file for a diff cut at 1000 characters`);
});

test("proof: reviewDiff leaves lockfiles out, so a dependency bump doesn't crowd the code out of the 150k cut", async () => {
  const { repo, worktree } = fixture();
  fs.writeFileSync(path.join(worktree, "package-lock.json"), JSON.stringify({ packages: Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [`node_modules/p${i}`, { version: "1.0.0", integrity: "sha512-" + "x".repeat(40) }])) }, null, 2));
  fs.writeFileSync(path.join(worktree, "math.js"), "export const add = (a, b) => a + b;\n");
  const diff = await reviewDiff(repo, worktree, "HEAD", undefined, [ARTIFACTS_ROOT]);
  assert.doesNotMatch(diff, /package-lock\.json/, `the lockfile is ${diff.length} characters of the review diff`);
  assert.match(diff, /a \+ b/, "the code change is there");
});
