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
import { claude, type QueryFn } from "../../src/agents/claude/index.ts";

// Starts the server on a free port with fakes; the helpers below share it.
async function boot(env: Record<string, string>, flags?: string[], opts: { dataDir?: string } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-app-"));
  const e = { DATA_DIR: opts.dataDir ?? path.join(dir, "data"), REPO_ROOTS: dir, PORT: "0", PR_POLL_MIN: "60", ...env };
  const deps = { env: e as NodeJS.ProcessEnv, flags, agent: claude((() => (async function* () {})()) as unknown as QueryFn), gh: async () => "", runCheck: async () => ({ exitCode: 0, output: "", timedOut: false, durationMs: 0 }) };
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

test("defaultDataDir is ~/.sdlcopilot", () => {
  assert.equal(defaultDataDir("/h"), path.join("/h", ".sdlcopilot"));
  assert.equal(defaultDataDir(), path.join(os.homedir(), ".sdlcopilot"));
});

test("first start prints the token link, a restart names SDLCopilot and keeps the token", async () => {
  const { e, deps } = await boot({});
  const lines: string[] = [];
  const log = console.log;
  console.log = (...a: unknown[]) => void lines.push(a.join(" "));
  try {
    const first = await startServer(deps);
    assert.equal(typeof first.token, "string");
    assert.ok(lines.includes("SDLCopilot: open this link once, your browser keeps the token:"));
    assert.ok(lines.some((l) => l.includes(`#token=${first.token}`)));
    down(first);

    lines.length = 0;
    e.PORT = await freePort();
    const second = await startServer(deps);
    try {
      assert.equal(second.token, undefined);
      assert.ok(lines.some((l) => l.startsWith("SDLCopilot on http://localhost:") && l.includes("npm run link")));
      assert.ok(!lines.some((l) => /agentic|SDLC lab/i.test(l)));
      // npm run link while it runs: the new key works at once, the old one still does, and a 401 says what to run.
      const call = (token: string) => fetch(`http://127.0.0.1:${second.port}/api/tickets`, { headers: { "X-SDLCopilot-Token": token } });
      assert.equal((await call(first.token!)).status, 200);
      const fresh = newToken(path.join(e.DATA_DIR, "token-hash")).token;
      assert.equal((await call(fresh)).status, 200);
      assert.equal((await call(first.token!)).status, 200, "the first browser stays signed in");
      const unknown = await call("unknown");
      assert.equal(unknown.status, 401);
      assert.match((await unknown.json()).error, /npm run link/);
    } finally { down(second); }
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
    await assert.rejects(startServer({ env, agent: claude((() => {}) as unknown as QueryFn), gh: async () => "" }), /already running on http:\/\/localhost:\d+/);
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

test("settings saved in the app override the environment's, DATA_DIR excepted, and apply at once", async () => {
  const { e, deps, file } = await boot({ MAX_PARALLEL: "2" });
  fs.mkdirSync(e.DATA_DIR);
  await quietly(async () => {
    // A broken file stops the start before the port is taken, and says which file to fix.
    fs.writeFileSync(file, "{ not json");
    await assert.rejects(startServer(deps), (err: Error) => err.message.startsWith(`${file}: `) && /Fix or delete it/.test(err.message));

    fs.writeFileSync(file, JSON.stringify({ MAX_PARALLEL: "5", DATA_DIR: "/elsewhere" }));
    e.PORT = await freePort();
    const lab = await startServer(deps);
    try {
      const a = api(lab);
      const one = async (name: string) => (await a.rows()).find((s) => s.name === name)!;
      assert.equal((await a.get("/api/settings")).file, file);
      assert.deepEqual(await one("MAX_PARALLEL"), { ...(await one("MAX_PARALLEL")), env: "2", saved: "5", effective: "5", source: "saved", restart: false });
      assert.equal(await one("DATA_DIR"), undefined);
      assert.ok(await one("TIER_BUILD"), "each phase's TIER_ setting is offered");
      // The agent of a phase: one that can't be held to the phase is refused on save, naming what it can't do.
      assert.deepEqual((await a.get("/api/settings")).agents, [{ name: "claude", label: "Claude" }, { name: "codex", label: "Codex" }]);
      assert.deepEqual([Object.keys((await one("AGENT_BUILD") as any).cannot), Object.keys((await one("AGENT_REVIEW") as any).cannot)], [["codex"], []], "the page offers only agents that can do the phase");
      const refused = await a.post("AGENT_BUILD", "codex");
      assert.equal(refused.status, 400);
      assert.match(JSON.stringify(await refused.json()), /AGENT_BUILD: Codex can't run the build phase: it can't ask the lab before each change and command/);
      assert.equal((await one("AGENT_BUILD")).saved, null);
      assert.equal((await a.post("AGENT_REVIEW", "gemini")).status, 400);
      assert.equal((await a.post("CODEX_MODEL", "gpt-1")).status, 400, "no known price");
      for (const n of ["AGENT_REVIEW", "AGENT_SECURITY"]) {
        assert.equal((await a.post(n, "codex")).status, 200, n);
        assert.equal((await one(n)).effective, "codex");
        assert.equal((await a.post(n, null)).status, 200);
      }
      // The steps track's labels come from the phases: one that isn't its name capitalised says so.
      assert.deepEqual((await a.get("/api/statuses")).steps, { plancheck: "Plan check" });

      assert.equal((await a.post("VERIFY_ALLOWED_DOMAINS", " registry.npmjs.org ")).status, 200);
      assert.deepEqual(await one("VERIFY_ALLOWED_DOMAINS"), { ...(await one("VERIFY_ALLOWED_DOMAINS")), saved: "registry.npmjs.org", effective: "registry.npmjs.org", source: "saved", restart: false });
      assert.deepEqual(lab.allowedDomains(), ["registry.npmjs.org"], "live, no restart");
      assert.equal((await a.post("MAX_PARALLEL", null)).status, 200);
      assert.deepEqual(await one("MAX_PARALLEL"), { ...(await one("MAX_PARALLEL")), saved: null, effective: "2", source: "env", restart: false });
      assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), { DATA_DIR: "/elsewhere", VERIFY_ALLOWED_DOMAINS: "registry.npmjs.org" });

      assert.equal((await a.post("DATA_DIR", "/x")).status, 400);
      assert.equal((await a.post("MAX_PARALLEL", 4 as never)).status, 400, "a value that isn't a string");
      assert.equal((await api(lab, "wrong").post("MAX_PARALLEL", "3")).status, 401);
    } finally { down(lab); }
  });
});

test("the server installs the item-by-item build (tasks), so a plan of three or more items is built item by item", async () => {
  const { deps } = await boot({});
  const lab = await quietly(() => startServer(deps));
  try {
    assert.ok(lab.lab.core.feature("tasks"), "tasks is installed");
  } finally {
    down(lab);
  }
});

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

test("LOOP_LIMIT saves 0, 2 and 5 and needs no restart", async () => {
  const { e, deps } = await boot({});
  e.PORT = await freePort();
  await quietly(async () => {
    const lab = await startServer(deps);
    try {
      const a = api(lab);
      for (const v of ["0", "2", "5"]) {
        assert.equal((await a.post("LOOP_LIMIT", v)).status, 200, v);
        assert.equal(lab.config.env.LOOP_LIMIT, v);
        assert.equal((await a.rows()).find((r) => r.name === "LOOP_LIMIT")!.restart, false, v);
      }
    } finally { down(lab); }
  });
});

test("a saved setting longer than 4000 characters is refused with 400 and nothing is saved", async () => {
  const { e, deps, file } = await boot({});
  e.PORT = await freePort();
  await quietly(async () => {
    const lab = await startServer(deps);
    try {
      const res = await api(lab).post("VERIFY_ALLOWED_DOMAINS", "a".repeat(4001));
      assert.equal(res.status, 400);
      assert.match(((await res.json()) as { error: string }).error, /at most 4000 characters/);
      assert.equal(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).VERIFY_ALLOWED_DOMAINS : undefined, undefined);
      assert.equal((await api(lab).post("VERIFY_ALLOWED_DOMAINS", "a".repeat(4000))).status, 200, "4000 is still allowed");
    } finally { down(lab); }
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
      const cases: [string, string, RegExp][] = [["MAX_PARALLEL", "abc", /MAX_PARALLEL must be a whole number of 1 or more/], ["RETRO", "maybe", /RETRO must be on or off/], ["MEMORY", "maybe", /MEMORY must be on or off/], ["TIER_BUILD", "huge:high", /TIER_BUILD/], ["TARGET_REPO", "/no/such/folder", /TARGET_REPO/], ["AUTO_START", "maybe", /AUTO_START must be on or off/], ["ISSUE_POLL_MIN", "abc", /ISSUE_POLL_MIN must be a positive number of minutes/], ["MERGE_METHOD", "fast-forward", /MERGE_METHOD must be merge, squash or rebase/], ...["1", "-2", "2.5", "abc"].map((v) => ["LOOP_LIMIT", v, /LOOP_LIMIT must be 0 \(off\) or a whole number of 2 or more/] as [string, string, RegExp])];
      for (const [name, value, msg] of cases) {
        const res = await a.post(name, value);
        assert.equal(res.status, 400, name);
        assert.match(((await res.json()) as { error: string }).error, msg);
        assert.equal(fs.readFileSync(file, "utf8"), before, `${name}: settings.json unchanged`);
        assert.deepEqual({ ...lab.config.env }, snapshot, `${name}: effective value unchanged`);
      }
    } finally { down(lab); }
  });
  const reject = async (env: Record<string, string>, flags: string[]) => quietly(async () => startServer((await boot(env, flags)).deps).then(() => null, (err: Error) => err.message));
  const viaEnv = await reject({ MAX_PARALLEL: "0" }, []);
  assert.match(viaEnv!, /MAX_PARALLEL must be a whole number of 1 or more/);
  assert.equal(await reject({}, ["--max-parallel=0"]), viaEnv, "a flag gives the environment's message");
  assert.match((await reject({ LOOP_LIMIT: "1" }, []))!, /LOOP_LIMIT/);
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
