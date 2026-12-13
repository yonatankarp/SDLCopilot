import net from "node:net";
import { once } from "node:events";
import { newToken } from "../../src/core/web/guard.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { assertNotInWorktree, defaultDataDir, startServer } from "../../src/app.ts";
import type { QueryFn } from "../../src/core/runner.ts";

test("defaultDataDir is ~/.sdlcopilot", () => {
  assert.equal(defaultDataDir("/h"), path.join("/h", ".sdlcopilot"));
  assert.equal(defaultDataDir(), path.join(os.homedir(), ".sdlcopilot"));
});

test("first start prints the token link, a restart names SDLCopilot and keeps the token", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-app-"));
  const env = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: path.join(dir, "repos"), PORT: "0", PR_POLL_MIN: "60" };
  fs.mkdirSync(env.REPO_ROOTS);
  const deps = {
    env,
    query: (() => (async function* () {})()) as unknown as QueryFn,
    gh: async () => "",
    runCheck: async () => ({ exitCode: 0, output: "", timedOut: false, durationMs: 0 }),
  };
  const lines: string[] = [];
  const log = console.log;
  console.log = (...a: unknown[]) => void lines.push(a.join(" "));
  try {
    const first = await startServer(deps);
    assert.equal(typeof first.token, "string");
    assert.ok(lines.includes("SDLCopilot: open this link once, your browser keeps the token:"));
    assert.ok(lines.some((l) => l.includes(`#token=${first.token}`)));
    first.server.close();
    first.server.closeAllConnections();

    lines.length = 0;
    // A real port: the server only answers requests addressed to its own port.
    const free = net.createServer().listen(0, "127.0.0.1");
    await once(free, "listening");
    env.PORT = String((free.address() as net.AddressInfo).port);
    await new Promise((done) => free.close(done));
    const second = await startServer(deps);
    try {
      assert.equal(second.token, undefined);
      assert.ok(lines.some((l) => l.startsWith("SDLCopilot on http://localhost:") && l.includes("npm run link")));
      assert.ok(!lines.some((l) => /agentic|SDLC lab/i.test(l)));
      // npm run link while it runs: the new key works at once, the old one doesn't, and a 401 says what to run.
      const call = (token: string) => fetch(`http://127.0.0.1:${second.port}/api/tickets`, { headers: { "X-SDLCopilot-Token": token } });
      assert.equal((await call(first.token!)).status, 200);
      const fresh = newToken(path.join(env.DATA_DIR, "token-hash")).token;
      assert.equal((await call(fresh)).status, 200);
      const old = await call(first.token!);
      assert.equal(old.status, 401);
      assert.match((await old.json()).error, /npm run link/);
    } finally {
      second.server.close();
      second.server.closeAllConnections();
    }
  } finally {
    console.log = log;
  }
});

test("a second start on a busy port says the lab is already running, before it opens the database", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-app-"));
  const busy = net.createServer().listen(0, "127.0.0.1");
  await once(busy, "listening");
  const env = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: dir, PORT: String((busy.address() as net.AddressInfo).port) };
  try {
    await assert.rejects(startServer({ env, query: (() => {}) as unknown as QueryFn, gh: async () => "" }), /already running on http:\/\/localhost:\d+/);
    assert.equal(fs.existsSync(path.join(env.DATA_DIR, "lab.db")), false, "the running lab's tickets are left alone");
  } finally {
    busy.close();
  }
});

test("the server refuses to run from a ticket's worktree, and runs from anywhere else", () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "lab-data-"));
  const worktrees = path.join(data, "worktrees");
  fs.mkdirSync(path.join(worktrees, "t-1"), { recursive: true });
  assert.throws(() => assertNotInWorktree(path.join(worktrees, "t-1"), worktrees), /running from a ticket's worktree/);
  assert.doesNotThrow(() => assertNotInWorktree(data, worktrees));
  assert.doesNotThrow(() => assertNotInWorktree(path.dirname(import.meta.dirname), worktrees), "this checkout");
});
