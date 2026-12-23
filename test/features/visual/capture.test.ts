import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createCaptureRunner, prerequisites, type CaptureRequest } from "../../../src/features/visual/capture.ts";
import type { Surface } from "../../../src/features/visual/config.ts";
import type { Ticket } from "../../../src/core/store.ts";
import type { CheckResult } from "../../../src/features/visual/capture.ts";

const all = () => true;
const none = () => false;

test("prerequisites: Windows skips everything (AC25)", () => {
  for (const k of ["web", "desktop", "android", "ios", "terminal"] as const) assert.match(prerequisites(k, "win32", all, true)!, /Windows/);
});

test("prerequisites: iOS on Linux needs macOS (AC9)", () => {
  assert.match(prerequisites("ios", "linux", all, true)!, /iOS needs macOS/);
  assert.equal(prerequisites("ios", "darwin", all, true), undefined);
  assert.match(prerequisites("ios", "darwin", none, true)!, /Xcode/);
});

test("prerequisites: Android without the SDK names it (AC8)", () => {
  const note = prerequisites("android", "linux", none, true)!;
  assert.match(note, /Android SDK/);
  assert.match(note, /emulator, adb/);
  assert.match(note, /ANDROID_HOME/);
  assert.equal(prerequisites("android", "linux", all, true), undefined);
});

test("prerequisites: Linux desktop names each missing tool", () => {
  assert.match(prerequisites("desktop", "linux", (t) => t !== "Xvfb", true)!, /Xvfb.*apt-get install xvfb/);
  assert.match(prerequisites("desktop", "linux", (t) => t !== "import", true)!, /import.*imagemagick/);
  assert.equal(prerequisites("desktop", "linux", all, false), undefined, "no screen permission on Linux");
});

test("prerequisites: macOS desktop without Screen Recording says how to grant it (AC5)", () => {
  assert.match(prerequisites("desktop", "darwin", all, false)!, /System Settings › Privacy & Security › Screen Recording/);
  assert.equal(prerequisites("desktop", "darwin", all, true), undefined);
});

test("prerequisites: web and terminal need the lab's chromium", () => {
  for (const k of ["web", "terminal"] as const) {
    assert.match(prerequisites(k, "linux", (t) => t !== "playwright-chromium", true)!, /npx playwright install chromium/);
    assert.equal(prerequisites(k, "linux", all, true), undefined);
  }
});

const surface = (kind: Surface["kind"]): Surface => ({
  kind, start: "run", ready: "x", device: "", size: "", schemes: ["light"], schemeEnv: { light: [], dark: [] },
  views: [{ name: "Main", target: "/", steps: [] }],
});
const ticket = { id: "t-1", repo: "/repo", worktree: "/repo-wt" } as Ticket;

function rig(run: (command: string, timeoutMs: number) => Promise<CheckResult> | CheckResult, platform: NodeJS.Platform = "darwin") {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cap-"));
  const runs: { domains: string[]; cwd: string; timeoutMs: number; writable?: string[]; command: string }[] = [];
  const gits: string[][] = [];
  const runCapture = createCaptureRunner({ dataDir, allowedDomains: ["registry.npmjs.org"], timeoutMs: 60_000 }, {
    platform, which: all, screenAllowed: () => true, codeDir: "/lab/visual",
    git: (args) => void gits.push(args),
    run: async (p, domains, command, _env, timeoutMs) => {
      runs.push({ domains, cwd: p.worktree, timeoutMs, writable: p.writable, command });
      return run(command, timeoutMs);
    },
  });
  const req = (s: Surface): CaptureRequest => ({ surface: s, base: "abcdef1234567890", outDir: path.join(dataDir, "out", String(runs.length + Math.random())) });
  return { runCapture, runs, gits, req, dataDir };
}
const ok = (output = ""): CheckResult => ({ exitCode: 0, output, timedOut: false, durationMs: 1 });
const signal = () => new AbortController().signal;

test("a missing prerequisite skips without running anything", async () => {
  const r = rig(() => ok(), "win32");
  const out = await r.runCapture(ticket, r.req(surface("web")), "head", signal());
  assert.match(out.skipped!, /Windows/);
  assert.equal(r.runs.length, 0);
});

test("head runs in the ticket's worktree; base in a detached worktree that is removed after", async () => {
  const r = rig(() => ok(), "linux");
  await r.runCapture(ticket, r.req(surface("web")), "head", signal());
  assert.equal(r.runs[0].cwd, "/repo-wt");
  assert.deepEqual(r.runs[0].domains, ["registry.npmjs.org"]);
  assert.equal(r.runs[0].timeoutMs, 60_000);
  assert.ok(r.runs[0].writable!.length >= 1);
  await r.runCapture(ticket, r.req(surface("web")), "base", signal());
  assert.match(r.runs[1].cwd, /visual[\\/]t-1[\\/]base-abcdef123456$/);
  const add = r.gits.find((g) => g[1] === "add")!;
  assert.deepEqual([add[0], add[1], add[2]], ["worktree", "add", "--detach"]);
  assert.equal(add[4], "abcdef1234567890");
  assert.equal(r.gits.at(-1)![1], "remove");
});

test("a driver that wrote no result is a failure with the sandbox output", async () => {
  const r = rig(() => ({ exitCode: 1, output: "boom", timedOut: false, durationMs: 1 }), "linux");
  const out = await r.runCapture(ticket, r.req(surface("web")), "head", signal());
  assert.match(out.error!, /wrote no result/);
  assert.match(out.log, /boom/);
});

test("a timeout is reported as one", async () => {
  const r = rig(() => ({ exitCode: null, output: "", timedOut: true, durationMs: 1 }), "linux");
  const out = await r.runCapture(ticket, r.req(surface("web")), "head", signal());
  assert.match(out.error!, /time limit/);
});

test("allowed domains and denied-host output reach the note (AC18)", async () => {
  const r = rig(() => ({ exitCode: 1, output: "Connection blocked by network allowlist: evil.example.com", timedOut: false, durationMs: 1 }), "linux");
  const out = await r.runCapture(ticket, r.req(surface("web")), "head", signal());
  assert.deepEqual(r.runs[0].domains, ["registry.npmjs.org"]);
  assert.match(out.log, /evil\.example\.com/);
});

test("the driver's result is returned with absolute file paths", async () => {
  const r = rig(() => ok(), "linux");
  const req = r.req(surface("web"));
  fs.mkdirSync(req.outDir, { recursive: true });
  const rr = r.runCapture;
  const outDir = fs.realpathSync.native(req.outDir);
  const wrap = createCaptureRunner({ dataDir: r.dataDir, allowedDomains: [], timeoutMs: 60_000 }, {
    platform: "linux", which: all, codeDir: "/lab/visual", git: () => {},
    run: async () => {
      fs.writeFileSync(path.join(outDir, "main-light.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      fs.writeFileSync(path.join(outDir, "result.json"), JSON.stringify({ shots: [{ view: "Main", scheme: "light", file: "main-light.png" }], log: "app log", notes: ["a note"] }));
      return ok();
    },
  });
  void rr;
  const out = await wrap(ticket, req, "head", signal());
  assert.equal(out.error, undefined);
  assert.equal(out.shots[0].file, path.join(outDir, "main-light.png"));
  assert.deepEqual(out.notes, ["a note"]);
});

test("proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read", async () => {
  const r = rig(() => ok(), "linux");
  const req = r.req(surface("web"));
  fs.mkdirSync(req.outDir, { recursive: true });
  const outDir = fs.realpathSync.native(req.outDir);
  const secret = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "proof-secret-")), "id_rsa");
  fs.writeFileSync(secret, "PROOF-SECRET-123");
  fs.symlinkSync(secret, path.join(outDir, "link.png"));
  const wrap = createCaptureRunner({ dataDir: r.dataDir, allowedDomains: [], timeoutMs: 60_000 }, {
    platform: "linux", which: all, codeDir: "/lab/visual", git: () => {},
    // The driver runs the app's code in the sandbox and writes result.json there: its contents are the app's to choose.
    run: async () => {
      fs.writeFileSync(path.join(outDir, "result.json"), JSON.stringify({ shots: [
        { view: "Abs", scheme: "light", file: secret },
        { view: "Up", scheme: "light", file: path.relative(outDir, secret) },
        { view: "Link", scheme: "light", file: "link.png" },
      ] }));
      return ok();
    },
  });
  const out = await wrap(ticket, req, "head", signal());
  const leaked = out.shots.filter((s) => s.file && !s.error && fs.readFileSync(s.file, "utf8") === "PROOF-SECRET-123").map((s) => s.view);
  assert.deepEqual(leaked, [], "these shots hand the secret to the reviewer's image blocks and the base copy");
});

test("two darwin desktop captures run one after the other (AC6)", async () => {
  let active = 0;
  let maxActive = 0;
  const r = rig(async () => {
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise((res) => setTimeout(res, 30));
    active--;
    return ok();
  }, "darwin");
  await Promise.all([
    r.runCapture(ticket, r.req(surface("desktop")), "head", signal()),
    r.runCapture({ ...ticket, id: "t-2" }, r.req(surface("desktop")), "head", signal()),
  ]);
  assert.equal(r.runs.length, 2);
  assert.equal(maxActive, 1);
});

test("web captures on darwin are not queued", async () => {
  let active = 0;
  let maxActive = 0;
  const r = rig(async () => {
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise((res) => setTimeout(res, 30));
    active--;
    return ok();
  }, "darwin");
  await Promise.all([r.runCapture(ticket, r.req(surface("web")), "head", signal()), r.runCapture(ticket, r.req(surface("web")), "head", signal())]);
  assert.equal(maxActive, 2);
});
