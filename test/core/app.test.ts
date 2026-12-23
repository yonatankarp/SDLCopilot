import net from "node:net";
import { once } from "node:events";
import { newToken } from "../../src/core/web/guard.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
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
      const get = async () => (await (await fetch(base, { headers })).json().then((b) => (b.error ? assert.fail(b.error) : b))) as { file: string; settings: { name: string; env: string | null; saved: string | null; effective: string | null; source: string; restart: boolean }[] };
      const one = (all: Awaited<ReturnType<typeof get>>, name: string) => all.settings.find((s) => s.name === name)!;
      const first = await get();
      assert.equal(first.file, file);
      assert.deepEqual(one(first, "MAX_PARALLEL"), { ...one(first, "MAX_PARALLEL"), env: "2", saved: "5", effective: "5", source: "saved", restart: false });
      assert.equal(first.settings.some((s) => s.name === "DATA_DIR"), false);
      assert.ok(one(first, "TIER_BUILD"), "each phase's TIER_ setting is offered");

      const post = (body: unknown) => fetch(base, { method: "POST", headers, body: JSON.stringify(body) });
      const saved = await (await post({ name: "VERIFY_ALLOWED_DOMAINS", value: " registry.npmjs.org " })).json();
      assert.deepEqual(one(saved, "VERIFY_ALLOWED_DOMAINS"), { ...one(saved, "VERIFY_ALLOWED_DOMAINS"), saved: "registry.npmjs.org", effective: "registry.npmjs.org", source: "saved", restart: false });
      assert.deepEqual(lab.allowedDomains(), ["registry.npmjs.org"], "live, no restart");
      const reset = await (await post({ name: "MAX_PARALLEL", value: null })).json();
      assert.deepEqual(one(reset, "MAX_PARALLEL"), { ...one(reset, "MAX_PARALLEL"), saved: null, effective: "2", source: "env", restart: false });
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

// Starts the server on a free port with fakes; the helpers below share it.
async function boot(env: Record<string, string>, flags?: string[], opts: { dataDir?: string } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-app-"));
  const e = { DATA_DIR: opts.dataDir ?? path.join(dir, "data"), REPO_ROOTS: dir, PORT: "0", PR_POLL_MIN: "60", ...env };
  const deps = { env: e as NodeJS.ProcessEnv, flags, query: (() => (async function* () {})()) as unknown as QueryFn, gh: async () => "", runCheck: async () => ({ exitCode: 0, output: "", timedOut: false, durationMs: 0 }) };
  return { dir, e, deps, file: path.join(e.DATA_DIR, "settings.json") };
}
const quietly = async <T,>(f: () => Promise<T>): Promise<T> => {
  const log = console.log;
  console.log = () => {};
  try { return await f(); } finally { console.log = log; }
};
const api = (lab: Awaited<ReturnType<typeof startServer>>, token = lab.token) => {
  const base = `http://127.0.0.1:${lab.port}`;
  const headers = { "X-SDLCopilot-Token": token!, "Content-Type": "application/json" };
  type Row = { name: string; env: string | null; flag: string | null; saved: string | null; effective: string | null; source: string; restart: boolean };
  return {
    rows: async () => ((await (await fetch(`${base}/api/settings`, { headers })).json()) as { settings: Row[] }).settings,
    post: (name: string, value: string | null) => fetch(`${base}/api/settings`, { method: "POST", headers, body: JSON.stringify({ name, value }) }),
    get: (p: string) => fetch(`${base}${p}`, { headers }).then((r) => r.json()),
  };
};
const down = (lab: Awaited<ReturnType<typeof startServer>>) => { lab.server.close(); lab.server.closeAllConnections(); };
// The server answers only requests for its own port, so a test that calls it needs a real one.
const freePort = async () => {
  const free = net.createServer().listen(0, "127.0.0.1");
  await once(free, "listening");
  const port = String((free.address() as net.AddressInfo).port);
  await new Promise((done) => free.close(done));
  return port;
};

test("proof: the data folder is private to you (0700): it holds lab.db, the token hash and every worktree", { skip: process.platform === "win32" && "Windows has no POSIX modes" }, async () => {
  const { deps, e } = await boot({});
  const lab = await quietly(() => startServer(deps));
  try {
    assert.equal((fs.statSync(e.DATA_DIR).mode & 0o777).toString(8), "700");
  } finally {
    down(lab);
  }
});

test("a flag beats the environment, a saved value beats the flag at once, and reset falls back", async () => {
  const { e, deps, file } = await boot({ MAX_TURNS: "10" }, ["--max-turns=20"]);
  e.PORT = await freePort();
  await quietly(async () => {
    const lab = await startServer(deps);
    const token = lab.token!;
    try {
      const a = api(lab);
      let t = (await a.rows()).find((s) => s.name === "MAX_TURNS")!;
      assert.deepEqual([t.env, t.flag, t.saved, t.effective, t.source], ["10", "20", null, "20", "flag"]);
      assert.equal(lab.config.env.MAX_TURNS, "20");
      const posted = await a.post("MAX_TURNS", "30");
      assert.equal(posted.status, 200);
      t = (await a.rows()).find((s) => s.name === "MAX_TURNS")!;
      assert.deepEqual([t.effective, t.source, t.restart], ["30", "saved", false]);
      assert.equal(lab.config.env.MAX_TURNS, "30", "live");
      const r = (await a.rows()).find((s) => s.name === "MAX_REVIEW_ROUNDS")!;
      assert.deepEqual([r.effective, r.source], [null, "default"]);
    } finally { down(lab); }
    // Restarted without the flag: the saved value stays (AC15); reset goes to the environment's.
    e.PORT = await freePort(); // a new port: the old one's pooled connections are dead
    const again = await startServer({ ...deps, flags: [] });
    try {
      const a = api(again, token);
      assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).MAX_TURNS, "30");
      assert.equal(again.config.env.MAX_TURNS, "30");
      await a.post("MAX_TURNS", null);
      const t = (await a.rows()).find((s) => s.name === "MAX_TURNS")!;
      assert.deepEqual([t.effective, t.source], ["10", "env"]);
      assert.equal(again.config.env.MAX_TURNS, "10");
    } finally { down(again); }
  });
});

test("invalid values are refused, on save and at start", async () => {
  const { e, deps, file } = await boot({});
  e.PORT = await freePort();
  await quietly(async () => {
    const lab = await startServer(deps);
    try {
      const a = api(lab);
      await a.post("MAX_TURNS", "7");
      const before = fs.readFileSync(file, "utf8");
      const snapshot = { ...lab.config.env };
      const cases: [string, string, RegExp][] = [["MAX_PARALLEL", "abc", /MAX_PARALLEL must be a whole number of 1 or more/], ["RETRO", "maybe", /RETRO must be on or off/], ["TIER_BUILD", "huge:high", /TIER_BUILD/], ["TARGET_REPO", "/no/such/folder", /TARGET_REPO/], ["AUTO_START", "maybe", /AUTO_START must be on or off/], ["ISSUE_POLL_MIN", "abc", /ISSUE_POLL_MIN must be a positive number of minutes/], ["MERGE_METHOD", "fast-forward", /MERGE_METHOD must be merge, squash or rebase/]];
      for (const [name, value, msg] of cases) {
        const res = await a.post(name, value);
        assert.equal(res.status, 400, name);
        assert.match(((await res.json()) as { error: string }).error, msg);
        assert.equal(fs.readFileSync(file, "utf8"), before, `${name}: settings.json unchanged`);
        assert.deepEqual({ ...lab.config.env }, snapshot, `${name}: effective value unchanged`);
      }
    } finally { down(lab); }
  });
  const reject = async (env: Record<string, string>, flags: string[]) => (await boot(env, flags)).deps && quietly(async () => { const b = await boot(env, flags); return startServer(b.deps).then(() => null, (err: Error) => err.message); });
  const viaEnv = await reject({ MAX_PARALLEL: "0" }, []);
  assert.match(viaEnv!, /MAX_PARALLEL must be a whole number of 1 or more/);
  assert.equal(await reject({}, ["--max-parallel=0"]), viaEnv, "a flag gives the environment's message");
  assert.match((await reject({}, ["--no-such-setting=1"]))!, /--no-such-setting/);
  assert.match((await reject({}, ["--max-turns"]))!, /--max-turns/);
  assert.match((await reject({}, ["--data-dir=/tmp/x"]))!, /--data-dir.*environment/);
  // A hand-edited settings.json.
  const b = await boot({});
  fs.mkdirSync(b.e.DATA_DIR);
  fs.writeFileSync(b.file, JSON.stringify({ MAX_PARALLEL: "abc" }));
  const msg = await quietly(() => startServer(b.deps).then(() => "", (err: Error) => err.message));
  assert.match(msg, /MAX_PARALLEL/);
  assert.match(msg, /Settings screen/);
  // AUTO_START's saved value gets the same note at start.
  fs.writeFileSync(b.file, JSON.stringify({ AUTO_START: "maybe" }));
  const auto = await quietly(() => startServer(b.deps).then(() => "", (err: Error) => err.message));
  assert.match(auto, /AUTO_START/);
  assert.match(auto, /Settings screen/);
});

test("PORT and OPEN_BROWSER need a restart; every other setting applies live", async () => {
  const { e, deps } = await boot({});
  e.PORT = await freePort();
  await quietly(async () => {
    const lab = await startServer(deps);
    try {
      const a = api(lab);
      const port = (lab.server.address() as net.AddressInfo).port;
      assert.equal((await a.post("PORT", String(port + 1))).status, 200);
      assert.equal((await a.post("OPEN_BROWSER", "1")).status, 200);
      for (const [n, v] of [["MAX_TURNS", "9"], ["REPO_ROOTS", e.REPO_ROOTS], ["TIER_BUILD", "fast:low"]]) assert.equal((await a.post(n, v)).status, 200, n);
      assert.equal((lab.server.address() as net.AddressInfo).port, port, "keeps listening on the current port");
      const rows = await a.rows();
      for (const r of rows) {
        assert.deepEqual(Object.keys(r).filter((k) => ["env", "flag", "saved", "effective", "source", "restart"].includes(k)).sort(), ["effective", "env", "flag", "restart", "saved", "source"].sort(), r.name);
        assert.equal(r.restart, r.name === "PORT" || r.name === "OPEN_BROWSER", r.name);
      }
    } finally { down(lab); }
  });
});

test("a saved REPO_ROOTS changes the repos offered without a restart", async () => {
  const { e, deps, dir } = await boot({});
  e.PORT = await freePort();
  const other = fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-roots-"));
  fs.mkdirSync(path.join(other, "fresh"));
  execFileSync("git", ["init", "-q"], { cwd: path.join(other, "fresh") });
  await quietly(async () => {
    const lab = await startServer(deps);
    try {
      const a = api(lab);
      const names = async () => ((await a.get("/api/repos")) as { repos: { path: string }[] }).repos.map((r) => r.path);
      assert.ok(!(await names()).some((p) => p.includes("fresh")));
      assert.equal((await a.post("REPO_ROOTS", other)).status, 200);
      assert.ok((await names()).some((p) => p.endsWith("fresh")), dir);
    } finally { down(lab); }
  });
});
