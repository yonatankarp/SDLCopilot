import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runJob } from "../../../src/features/visual/driver.ts";
import type { BrowserLike, Deps, ExecResult, Job, PageLike, Proc } from "../../../src/features/visual/driver.ts";
import type { Surface } from "../../../src/features/visual/config.ts";

const PNG = Buffer.from("png-bytes");
const ok = (stdout = ""): ExecResult => ({ code: 0, stdout: Buffer.from(stdout), stderr: "" });

interface Spawned { cmd: string; args: string[]; env: Record<string, string>; proc: Proc & { kills: string[] } }
function rig(o: { exec?: (cmd: string, args: string[]) => ExecResult | undefined; output?: string; exitOnSpawn?: number; ping?: () => boolean | Promise<boolean>; signal?: AbortSignal } = {}) {
  const spawned: Spawned[] = [];
  const execs: { cmd: string; args: string[]; env?: Record<string, string> }[] = [];
  const pages: { scheme: string; width: number; height: number; gotos: string[]; html: string[] }[] = [];
  const browser = { closed: 0 };
  const b: BrowserLike = {
    async newPage(p) {
      const rec = { scheme: p.scheme, width: p.width, height: p.height, gotos: [] as string[], html: [] as string[] };
      pages.push(rec);
      const page: PageLike = {
        goto: async (u) => { rec.gotos.push(u); }, click: async () => {}, type: async () => {}, press: async () => {},
        setContent: async (h) => { rec.html.push(h); }, screenshot: async () => PNG,
      };
      return page;
    },
    close: async () => { browser.closed++; },
  };
  const deps: Deps = {
    env: { PATH: "/bin" },
    signal: o.signal,
    sleep: async () => {},
    ping: async () => (o.ping ? o.ping() : true),
    readFile: () => PNG,
    launchBrowser: async () => b,
    exec: async (cmd, args, e) => {
      execs.push({ cmd, args, env: e?.env });
      return o.exec?.(cmd, args) ?? ok();
    },
    spawn: (cmd, args, e) => {
      let resolveExit: (c: number | null) => void = () => {};
      const kills: string[] = [];
      const proc: Proc & { kills: string[] } = {
        pid: 1000 + spawned.length, exitCode: o.exitOnSpawn ?? null, kills,
        exited: new Promise((r) => { resolveExit = r; }),
        onData: (cb) => { if (o.output) queueMicrotask(() => cb(Buffer.from(o.output!))); },
        write: () => {},
        kill: (sig) => { kills.push(sig); proc.exitCode = 0; resolveExit(0); },
      };
      spawned.push({ cmd, args, env: e.env, proc });
      return proc;
    },
  };
  return { deps, spawned, execs, pages, browser };
}

const surface = (s: Partial<Surface>): Surface => ({
  kind: "web", start: "npm run dev", ready: "http://localhost:3000", device: "", size: "", schemes: ["light", "dark"],
  schemeEnv: { light: [], dark: [] }, views: [], ...s,
});
const job = (s: Surface, platform: NodeJS.Platform = "linux"): Job => ({
  surface: s, views: s.views, cwd: "/repo", outDir: mkdtempSync(path.join(tmpdir(), "drv-")), platform,
});
const views = (...names: string[]) => names.map((name) => ({ name, target: `/${name.toLowerCase()}`, steps: [] }));
const allStopped = (r: ReturnType<typeof rig>) => assert.ok(r.spawned.every((s) => s.proc.exitCode !== null), "no process left running");

test("web: 2 views × 2 schemes = 4 shots", async () => {
  const r = rig();
  const j = job(surface({ views: views("Inbox", "Dialog") }));
  const res = await runJob(j, r.deps);
  assert.equal(res.shots.length, 4);
  assert.ok(res.shots.every((s) => s.file && existsSync(path.join(j.outDir, s.file))));
  assert.deepEqual(res.shots.map((s) => `${s.view}/${s.scheme}`).sort(), ["Dialog/dark", "Dialog/light", "Inbox/dark", "Inbox/light"]);
  assert.deepEqual(r.pages.map((p) => p.scheme), ["light", "dark"], "one context per scheme");
  assert.deepEqual(r.pages[0].gotos, ["http://localhost:3000/inbox", "http://localhost:3000/dialog"]);
  assert.ok(existsSync(path.join(j.outDir, "result.json")));
  assert.equal(r.browser.closed, 1);
  allStopped(r);
});

test("linux desktop uses Xvfb DISPLAY, nothing on the real display", async () => {
  const r = rig({ exec: (cmd) => (cmd === "xdotool" ? ok("42\n") : cmd === "import" ? { code: 0, stdout: PNG, stderr: "" } : undefined) });
  const s = surface({ kind: "desktop", start: "./app", ready: "My App", schemes: ["light"], schemeEnv: { light: ["GTK_THEME=Adwaita"], dark: ["GTK_THEME=Adwaita:dark"] }, views: views("Main") });
  const res = await runJob(job(s), r.deps);
  assert.equal(res.shots[0].file, "main-light.png");
  const xvfb = r.spawned.find((x) => x.cmd === "Xvfb")!;
  const display = xvfb.args[0];
  assert.match(display, /^:\d+$/);
  assert.ok(xvfb.args.includes("-nolisten"));
  const app = r.spawned.find((x) => x.cmd === "sh")!;
  assert.equal(app.env.DISPLAY, display);
  assert.equal(app.env.GTK_THEME, "Adwaita");
  for (const e of r.execs.filter((x) => x.cmd === "xdotool" || x.cmd === "import")) assert.equal(e.env?.DISPLAY, display);
  assert.deepEqual(r.execs.find((e) => e.cmd === "import")!.args, ["-window", "42", "png:-"]);
  allStopped(r);
});

test("mac desktop captures only the window", async () => {
  const r = rig({ exec: (cmd) => (cmd === "pgrep" ? ok("1000\n1001\n") : cmd === "osascript" ? ok("77\n") : undefined) });
  const s = surface({ kind: "desktop", start: "./app", ready: "", schemes: [], views: views("Main") });
  const res = await runJob(job(s, "darwin"), r.deps);
  assert.equal(res.shots[0].file, "main-shown.png");
  const cap = r.execs.filter((e) => e.cmd === "screencapture");
  assert.equal(cap.length, 1);
  assert.deepEqual(cap[0].args.slice(0, 3), ["-l77", "-o", "-x"]);
  assert.ok(!r.spawned.some((x) => x.cmd === "Xvfb"));
  assert.equal(r.spawned.find((x) => x.cmd === "sh")!.env.DISPLAY, undefined);
  assert.ok(r.spawned[0].proc.kills.includes("SIGTERM"), "the window is closed with the app");
  allStopped(r);
});

test("android uses uimode, screencap, emu kill", async () => {
  const r = rig({ exec: (cmd, args) => (args.includes("getprop") ? ok("1\n") : args.includes("screencap") ? { code: 0, stdout: PNG, stderr: "" } : undefined) });
  const s = surface({ kind: "android", start: "./gradlew installDebug", ready: "", device: "Pixel_8", views: views("Home") });
  const res = await runJob(job(s), r.deps);
  assert.equal(res.shots.length, 2);
  assert.deepEqual(r.spawned[0].args.slice(0, 2), ["-avd", "Pixel_8"]);
  assert.ok(r.spawned[0].args.includes("-no-window") && r.spawned[0].args.includes("-read-only"));
  const port = r.spawned[0].args[r.spawned[0].args.indexOf("-port") + 1];
  assert.match(port, /^5[56]\d\d$/);
  const serial = `emulator-${port}`;
  const all = r.execs.filter((e) => e.cmd === "adb");
  // every adb call but the device list names the lab's emulator
  for (const e of all.filter((e) => e.args[0] !== "devices")) assert.deepEqual(e.args.slice(0, 2), ["-s", serial], e.args.join(" "));
  const adb = all.map((e) => e.args.slice(2).join(" "));
  assert.ok(adb.includes("shell cmd uimode night yes") && adb.includes("shell cmd uimode night no"));
  assert.ok(adb.includes("exec-out screencap -p"));
  assert.ok(adb.includes("emu kill"));
  assert.ok(!all.some((e) => e.args.includes("kill-server")), "the machine's adb server stays");
  allStopped(r);
});

test("terminal renders at size", async () => {
  const r = rig({ output: "\x1b[1;1H\x1b[31mhello\x1b[0m" });
  const s = surface({ kind: "terminal", start: "./tui", ready: "hello", size: "40x10", schemes: ["dark"], views: [{ name: "Main", target: "--demo", steps: [{ action: "key", target: "", text: "Enter" }] }] });
  const res = await runJob(job(s), r.deps);
  assert.equal(res.shots.length, 1);
  assert.ok(res.shots[0].file);
  const sh = r.spawned[0].args.join(" ");
  assert.match(sh, /stty cols 40 rows 10/);
  assert.match(sh, /--demo/);
  assert.equal(r.pages[0].scheme, "dark");
  assert.match(r.pages[0].html[0], /hello/);
  assert.match(r.pages[0].html[0], /#1e1e1e/, "the dark theme");
  allStopped(r);
});

test("empty schemeEnv: one shot plus a note, no appearance commands", async () => {
  const r = rig({ exec: (cmd) => (cmd === "xdotool" ? ok("42\n") : cmd === "import" ? { code: 0, stdout: PNG, stderr: "" } : undefined) });
  const s = surface({ kind: "desktop", start: "./app", ready: "", schemes: ["light", "dark"], views: views("Main") });
  for (const platform of ["linux", "darwin"] as const) {
    const rr = platform === "linux" ? r : rig({ exec: (cmd) => (cmd === "pgrep" ? ok("1\n") : cmd === "osascript" ? ok("5\n") : undefined) });
    const res = await runJob(job(s, platform), rr.deps);
    assert.equal(res.shots.length, 1);
    assert.equal(res.shots[0].scheme, "shown");
    assert.match(res.notes[0], /only the shown scheme/);
    const all = rr.execs.map((e) => [e.cmd, ...e.args].join(" ")).concat(rr.spawned.map((x) => [x.cmd, ...x.args].join(" ")));
    assert.ok(!all.some((l) => /appearance|defaults write|gsettings|uimode|dark-mode|AppleInterfaceStyle/i.test(l)));
  }
});

test("stop runs on success, failure and timeout", async () => {
  // success: covered above (browser closed, processes stopped); failure: the app exits before it is ready
  const fail = rig({ ping: () => false, output: "Error: port in use", exitOnSpawn: 1 });
  const res = await runJob(job(surface({ views: views("Inbox") })), fail.deps);
  assert.equal(res.shots.length, 2);
  assert.ok(res.shots.every((s) => s.error && /exited \(code 1\)/.test(s.error) && !s.file));
  assert.match(res.log, /port in use/);

  // timeout: the signal fires while the app is starting
  const ac = new AbortController();
  const t = rig({ ping: () => { ac.abort(); return false; }, signal: ac.signal });
  const res2 = await runJob(job(surface({ views: views("Inbox") })), t.deps);
  assert.ok(res2.shots.every((s) => /timed out/.test(s.error ?? "")));
  assert.equal(t.spawned.length, 1);
  allStopped(t);

  // a view that fails to capture doesn't stop the others, and browser + app still stop
  const ok2 = rig();
  ok2.deps.launchBrowser = async () => ({ newPage: async () => ({ goto: async () => { throw new Error("net::ERR_BLOCKED"); }, click: async () => {}, type: async () => {}, press: async () => {}, setContent: async () => {}, screenshot: async () => PNG }), close: async () => { ok2.browser.closed++; } });
  const res3 = await runJob(job(surface({ views: views("A", "B") })), ok2.deps);
  assert.equal(res3.shots.length, 4);
  assert.ok(res3.shots.every((s) => /ERR_BLOCKED/.test(s.error ?? "")));
  assert.equal(ok2.browser.closed, 1);
  allStopped(ok2);
});

test("windows and iOS on Linux fail every shot without starting anything", async () => {
  for (const [kind, platform] of [["web", "win32"], ["ios", "linux"]] as const) {
    const r = rig();
    const res = await runJob(job(surface({ kind, device: "iPhone 15", views: views("A") }), platform), r.deps);
    assert.ok(res.shots.length && res.shots.every((s) => s.error));
    assert.equal(r.spawned.length + r.execs.length, 0);
  }
});
