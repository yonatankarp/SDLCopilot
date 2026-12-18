import { execFileSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import { once } from "node:events";
import os from "node:os";
import path from "node:path";
import { startServer } from "../../../src/app.ts";
import type { QueryFn } from "../../../src/core/runner.ts";
import { openStore } from "../../../src/core/store.ts";
import { createWorktree } from "../../../src/core/worktree.ts";

test("a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-moved-")));
  const roots = path.join(dir, "repos");
  const old = path.join(roots, "old");
  const renamed = path.join(roots, "new");
  fs.mkdirSync(old, { recursive: true });
  const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();
  git(old, "init", "-q");
  git(old, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first");
  const wt = createWorktree(old, path.join(dir, "worktrees"), "t-1", "Old ticket");
  const env = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: roots, PORT: "", PR_POLL_MIN: "60" };
  fs.mkdirSync(env.DATA_DIR);
  const store = openStore(path.join(env.DATA_DIR, "lab.db"));
  const model = { tier: "strong", effort: "high", model: "m" };
  store.createTicket({ id: "t-1", repo: old, title: "Old ticket", prompt: "x", models: { build: model }, status: "merged", phase: "build", ...wt, sessionId: null, costUsd: 0, priorCostUsd: 0, createdAt: Date.now() } as never);
  store.db.close();
  fs.renameSync(old, renamed);

  const free = net.createServer().listen(0, "127.0.0.1");
  await once(free, "listening");
  env.PORT = String((free.address() as net.AddressInfo).port);
  await new Promise((done) => free.close(done));
  const log = console.log;
  console.log = () => {};
  const { server, token } = await startServer({ env, query: (() => (async function* () {})()) as unknown as QueryFn, gh: async () => "", runCheck: async () => ({ exitCode: 0, output: "", timedOut: false, durationMs: 0 }) }).finally(() => (console.log = log));
  try {
    const call = (method: string, url: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${env.PORT}${url}`, { method, headers: { "X-SDLCopilot-Token": token!, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    assert.deepEqual((await (await call("GET", "/api/tickets")).json()).missingRepos, [old]);
    // A folder that is still there is not moved: that would take tickets off a repo that exists.
    assert.equal((await call("POST", "/api/repos/moved", { from: renamed, to: renamed })).status, 409);
    const moved = await call("POST", "/api/repos/moved", { from: old, to: renamed });
    assert.deepEqual(await moved.json(), { moved: 1, repaired: true });
    const after = await (await call("GET", "/api/tickets")).json();
    assert.deepEqual(after.missingRepos, []);
    assert.equal(after.tickets[0].repo, renamed);
    assert.equal(path.resolve(git(wt.worktree, "rev-parse", "--git-common-dir")), path.join(renamed, ".git")); // the worktree works again
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
