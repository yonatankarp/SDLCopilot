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

test("settings saved in the app override the environment's, DATA_DIR excepted, and apply on the next start", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-app-"));
  const env = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: dir, PORT: "0", PR_POLL_MIN: "60", MAX_PARALLEL: "2" };
  const file = path.join(env.DATA_DIR, "settings.json");
  fs.mkdirSync(env.DATA_DIR);
  const deps = { env, query: (() => (async function* () {})()) as unknown as QueryFn, gh: async () => "", runCheck: async () => ({ exitCode: 0, output: "", timedOut: false, durationMs: 0 }) };
  const log = console.log;
  console.log = () => {};
  try {
    // A broken file stops the start before the port is taken, and says which file to fix.
    fs.writeFileSync(file, "{ not json");
    await assert.rejects(startServer(deps), (e: Error) => e.message.startsWith(`${file}: `) && /Fix or delete it/.test(e.message));

    fs.writeFileSync(file, JSON.stringify({ MAX_PARALLEL: "5", DATA_DIR: "/elsewhere" }));
    // A real port: the server only answers requests addressed to its own port.
    const free = net.createServer().listen(0, "127.0.0.1");
    await once(free, "listening");
    env.PORT = String((free.address() as net.AddressInfo).port);
    await new Promise((done) => free.close(done));
    const lab = await startServer(deps);
    try {
      const base = `http://127.0.0.1:${lab.port}/api/settings`;
      const headers = { "X-SDLCopilot-Token": lab.token!, "Content-Type": "application/json" };
      const get = async () => (await (await fetch(base, { headers })).json().then((b) => (b.error ? assert.fail(b.error) : b))) as { file: string; settings: { name: string; env: string | null; saved: string | null; running: string | null }[] };
      const one = (all: Awaited<ReturnType<typeof get>>, name: string) => all.settings.find((s) => s.name === name)!;
      const first = await get();
      assert.equal(first.file, file);
      assert.deepEqual(one(first, "MAX_PARALLEL"), { ...one(first, "MAX_PARALLEL"), env: "2", saved: "5", running: "5" });
      assert.equal(first.settings.some((s) => s.name === "DATA_DIR"), false);
      assert.ok(one(first, "TIER_BUILD"), "each phase's TIER_ setting is offered");

      const post = (body: unknown) => fetch(base, { method: "POST", headers, body: JSON.stringify(body) });
      const saved = await (await post({ name: "VERIFY_ALLOWED_DOMAINS", value: " registry.npmjs.org " })).json();
      assert.deepEqual(one(saved, "VERIFY_ALLOWED_DOMAINS"), { ...one(saved, "VERIFY_ALLOWED_DOMAINS"), saved: "registry.npmjs.org", running: null });
      const reset = await (await post({ name: "MAX_PARALLEL", value: null })).json();
      assert.deepEqual(one(reset, "MAX_PARALLEL"), { ...one(reset, "MAX_PARALLEL"), saved: null, running: "5" });
      assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { DATA_DIR: "/elsewhere", VERIFY_ALLOWED_DOMAINS: "registry.npmjs.org" });

      assert.equal((await post({ name: "DATA_DIR", value: "/x" })).status, 400);
      assert.equal((await post({ name: "MAX_PARALLEL", value: 4 })).status, 400);
      assert.equal((await fetch(base, { method: "POST", headers: { ...headers, "X-SDLCopilot-Token": "wrong" }, body: "{}" })).status, 401);
    } finally {
      lab.server.close();
      lab.server.closeAllConnections();
    }
  } finally {
    console.log = log;
  }
});
