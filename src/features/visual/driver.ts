/**
 * The capture driver. It runs inside the check sandbox: `node driver.ts <job.json>`.
 * It starts the approved UI, captures each view in each scheme, writes `outDir/result.json` and stops everything it started.
 * Backends (web, terminal, desktop, android, ios) implement start / capture / stop and take injected deps so tests need no real tools.
 * It never changes machine-wide settings: schemes are set per browser context, per launch environment or per emulator/simulator.
 */
import { execFile, spawn as nodeSpawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Scheme, Step, Surface, View } from "./config.ts";
import { Screen } from "./vt.ts";

export interface Job {
  surface: Surface;
  views: View[];
  cwd: string;
  outDir: string;
  platform: NodeJS.Platform;
  /** How long the app may take to be ready. Default 120 s. */
  readyTimeoutMs?: number;
  /** The driver stops everything and writes its result after this long, before the sandbox's own limit kills it. */
  deadlineMs?: number;
}
export interface Shot { view: string; scheme: Scheme | "shown"; file?: string; error?: string }
export interface Result { shots: Shot[]; log: string; notes: string[] }

export interface ExecResult { code: number; stdout: Buffer; stderr: string }
export type Exec = (cmd: string, args: string[], o?: { env?: Record<string, string>; cwd?: string; timeoutMs?: number }) => Promise<ExecResult>;
export interface Proc {
  pid: number;
  exitCode: number | null;
  exited: Promise<number | null>;
  onData(cb: (b: Buffer) => void): void;
  write(s: string): void;
  kill(sig: NodeJS.Signals): void;
}
export type Spawn = (cmd: string, args: string[], o: { env: Record<string, string>; cwd: string }) => Proc;
export interface PageLike {
  goto(url: string): Promise<void>;
  click(target: string): Promise<void>;
  type(target: string, text: string): Promise<void>;
  press(key: string): Promise<void>;
  setContent(html: string): Promise<void>;
  screenshot(): Promise<Buffer>;
}
export interface BrowserLike {
  newPage(o: { scheme: Scheme; width: number; height: number; fullPage: boolean }): Promise<PageLike>;
  close(): Promise<void>;
}
export interface Deps {
  exec: Exec;
  spawn: Spawn;
  launchBrowser: () => Promise<BrowserLike>;
  sleep: (ms: number) => Promise<void>;
  /** True when the address answers (any HTTP response). */
  ping: (url: string) => Promise<boolean>;
  readFile: (file: string) => Buffer;
  env: Record<string, string>;
  signal?: AbortSignal;
}

const LOG_MAX = 4000;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "view";
const dims = (size: string, def: [number, number]): [number, number] => {
  const m = /^(\d+)\s*x\s*(\d+)$/i.exec(size.trim());
  return m ? [Number(m[1]), Number(m[2])] : def;
};
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** What every backend gets: helpers over the deps, the shared log tail and the processes to stop. */
class Ctx {
  log = "";
  notes: string[] = [];
  procs: Proc[] = [];
  readonly job: Job;
  readonly d: Deps;
  constructor(job: Job, d: Deps) {
    this.job = job;
    this.d = d;
  }
  check() {
    if (this.d.signal?.aborted) throw new Error("capture timed out");
  }
  /** Start a shell command in its own process group; its output goes to the log tail. */
  launch(command: string, env: Record<string, string> = {}, cwd = this.job.cwd): Proc {
    this.check();
    return this.track(this.d.spawn("sh", ["-c", command], { env: { ...this.d.env, ...env }, cwd }));
  }
  track(p: Proc): Proc {
    p.onData((b) => { this.log = (this.log + b.toString("utf8")).slice(-LOG_MAX); });
    this.procs.push(p);
    return p;
  }
  async run(cmd: string, args: string[], o: { env?: Record<string, string>; timeoutMs?: number; cwd?: string } = {}): Promise<ExecResult> {
    this.check();
    const r = await this.d.exec(cmd, args, { cwd: this.job.cwd, ...o, env: { ...this.d.env, ...o.env } });
    this.check();
    return r;
  }
  async sh(command: string, env: Record<string, string> = {}): Promise<void> {
    const r = await this.run("sh", ["-c", command], { env, timeoutMs: this.job.readyTimeoutMs ?? 120_000 });
    this.log = (this.log + r.stdout.toString("utf8") + r.stderr).slice(-LOG_MAX);
    if (r.code !== 0) throw new Error(`start command failed (exit ${r.code})`);
  }
  /** Poll until `probe` returns something truthy; fail early if `p` exits. */
  async until<T>(what: string, probe: () => Promise<T | false | null | undefined>, p?: Proc, timeoutMs = this.job.readyTimeoutMs ?? 120_000): Promise<T> {
    for (let waited = 0; ; waited += 500) {
      this.check();
      const v = await probe();
      if (v) return v;
      if (p && p.exitCode !== null) throw new Error(`the app exited (code ${p.exitCode}) before ${what}`);
      if (waited >= timeoutMs) throw new Error(`not ready in time: ${what}`);
      await this.d.sleep(500);
    }
  }
  async stopProc(p: Proc): Promise<void> {
    if (p.exitCode === null) {
      p.kill("SIGTERM");
      await Promise.race([p.exited, this.d.sleep(2000)]);
      if (p.exitCode === null) p.kill("SIGKILL");
    }
    this.procs = this.procs.filter((x) => x !== p);
  }
  async stopAll(): Promise<void> {
    for (const p of [...this.procs]) await this.stopProc(p).catch(() => {});
  }
}

interface Backend {
  /** Bring up what is shared by all captures (browser, display, emulator). */
  start(): Promise<void>;
  capture(view: View, scheme: Scheme | "shown"): Promise<Buffer>;
  /** Stop what start() and capture() brought up. Always called, idempotent. */
  stop(): Promise<void>;
  /** Whether the scheme can be set (false: capture once as shown, with a note). */
  schemes(): (Scheme | "shown")[];
}

function schemeList(s: Surface): (Scheme | "shown")[] {
  return s.schemes.length ? s.schemes : ["shown"];
}

// ---------- web ----------
function webBackend(c: Ctx): Backend {
  const s = c.job.surface;
  const [w, h] = dims(s.size, [1280, 800]);
  let browser: BrowserLike | undefined;
  let app: Proc | undefined;
  let page: PageLike | undefined, pageScheme: string | undefined;
  return {
    schemes: () => schemeList(s),
    async start() {
      app = c.launch(s.start);
      await c.until("the address answered", () => c.d.ping(s.ready), app);
      browser = await c.d.launchBrowser();
    },
    async capture(view, scheme) {
      if (!browser) throw new Error("no browser");
      if (pageScheme !== scheme) {
        page = await browser.newPage({ scheme: scheme === "dark" ? "dark" : "light", width: w, height: h, fullPage: true });
        pageScheme = scheme;
      }
      const p = page!;
      await p.goto(new URL(view.target || "/", s.ready).href);
      for (const st of view.steps) await webStep(c, p, st, s.ready);
      return p.screenshot();
    },
    async stop() {
      await browser?.close().catch(() => {});
      browser = undefined;
    },
  };
}

async function webStep(c: Ctx, p: PageLike, st: Step, base: string): Promise<void> {
  if (st.action === "click") await p.click(st.target);
  else if (st.action === "type") await p.type(st.target, st.text);
  else if (st.action === "key") await p.press(st.text || st.target);
  else if (st.action === "openUrl") await p.goto(new URL(st.target, base).href);
  else await c.d.sleep(Number(st.text || st.target) || 500);
}

// ---------- terminal ----------
const KEYS: Record<string, string> = {
  enter: "\r", return: "\r", escape: "\x1b", esc: "\x1b", tab: "\t", space: " ", backspace: "\x7f",
  up: "\x1b[A", down: "\x1b[B", right: "\x1b[C", left: "\x1b[D", home: "\x1b[H", end: "\x1b[F", pageup: "\x1b[5~", pagedown: "\x1b[6~",
};
export function keyBytes(key: string): string {
  const k = key.trim().toLowerCase();
  if (KEYS[k]) return KEYS[k];
  const m = /^(?:ctrl|c)[+-]([a-z])$/.exec(k);
  if (m) return String.fromCharCode(m[1].charCodeAt(0) - 96);
  return key;
}
const q = (s: string) => `'${s.replace(/'/g, "'\\''")}'`;

function terminalBackend(c: Ctx): Backend {
  const s = c.job.surface;
  const [cols, rows] = dims(s.size, [80, 24]);
  let browser: BrowserLike | undefined;
  return {
    schemes: () => schemeList(s),
    async start() {
      browser = await c.d.launchBrowser();
    },
    async capture(view, scheme) {
      const inner = `stty cols ${cols} rows ${rows}; exec ${s.start}${view.target ? ` ${view.target}` : ""}`;
      // `script` gives the app a pty; the flags differ between BSD (macOS) and util-linux
      const cmd = c.job.platform === "darwin" ? `script -q /dev/null sh -c ${q(inner)}` : `script -qec ${q(inner)} /dev/null`;
      const screen = new Screen(cols, rows);
      const p = c.launch(cmd, { TERM: "xterm-256color", COLUMNS: String(cols), LINES: String(rows) });
      p.onData((b) => screen.write(b));
      try {
        // ready: the text appears, or (no text given) the output has settled
        let last = "", still = 0;
        await c.until("the first full render", async () => {
          const t = screen.toText();
          if (s.ready) return t.includes(s.ready);
          still = t === last && t.trim() ? still + 1 : 0;
          last = t;
          return still >= 2;
        }, p);
        for (const st of view.steps) {
          c.check();
          if (st.action === "type") p.write(st.text);
          else if (st.action === "key") p.write(keyBytes(st.text || st.target));
          else if (st.action === "wait") await c.d.sleep(Number(st.text || st.target) || 500);
          else throw new Error(`a terminal step can't ${st.action}`);
          await c.d.sleep(300);
        }
        const page = await browser!.newPage({ scheme: scheme === "dark" ? "dark" : "light", width: cols * 9 + 20, height: rows * 19 + 20, fullPage: true });
        await page.setContent(screen.toHtml(scheme === "dark" ? "dark" : "light"));
        return await page.screenshot();
      } finally {
        await c.stopProc(p);
      }
    },
    async stop() {
      await browser?.close().catch(() => {});
      browser = undefined;
    },
  };
}

// ---------- desktop ----------
function envOf(list: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of list) {
    const i = e.indexOf("=");
    if (i > 0) out[e.slice(0, i)] = e.slice(i + 1);
  }
  return out;
}
const coords = (t: string): [number, number] => {
  const m = /^\s*(\d+)\s*[, ]\s*(\d+)\s*$/.exec(t);
  if (!m) throw new Error(`a desktop click needs "x,y" coordinates in the window, got "${t}"`);
  return [Number(m[1]), Number(m[2])];
};

function desktopBackend(c: Ctx): Backend {
  const s = c.job.surface;
  const mac = c.job.platform === "darwin";
  const noScheme = !s.schemeEnv.light.length && !s.schemeEnv.dark.length;
  let xvfb: Proc | undefined;
  let display = "";
  const schemes = (): (Scheme | "shown")[] => {
    if (noScheme) {
      if (s.schemes.length > 0) c.notes.push("only the shown scheme was captured: this app's scheme can't be set per app, and the lab never changes the system appearance");
      return ["shown"];
    }
    return schemeList(s);
  };
  return {
    schemes,
    async start() {
      if (mac) return;
      const n = 90 + (Number(c.d.env.LAB_DISPLAY ?? 0) || Math.floor(Math.random() * 900));
      display = `:${n}`;
      xvfb = c.track(c.d.spawn("Xvfb", [display, "-nolisten", "tcp", "-screen", "0", "1920x1080x24"], { env: c.d.env, cwd: c.job.cwd }));
      await c.until("the virtual display came up", async () => (await c.run("xdotool", ["getdisplaygeometry"], { env: { DISPLAY: display } })).code === 0, xvfb, 30_000);
    },
    async capture(view, scheme) {
      const env = scheme === "shown" ? {} : envOf(s.schemeEnv[scheme]);
      if (!mac) env.DISPLAY = display;
      const app = c.launch(`exec ${s.start}${view.target ? ` ${view.target}` : ""}`, env);
      try {
        return mac ? await macShot(c, app, view, s) : await linuxShot(c, app, view, s, display);
      } finally {
        await c.stopProc(app); // the window closes with the app
      }
    },
    async stop() {
      if (xvfb) await c.stopProc(xvfb);
    },
  };
}

async function linuxShot(c: Ctx, app: Proc, view: View, s: Surface, display: string): Promise<Buffer> {
  const env = { DISPLAY: display };
  const find = s.ready ? ["search", "--sync", "--onlyvisible", "--name", s.ready] : ["search", "--sync", "--pid", String(app.pid)];
  const r = await c.until("a window appeared", async () => {
    const x = await c.run("xdotool", find, { env, timeoutMs: 10_000 });
    return x.code === 0 && x.stdout.toString().trim().split("\n")[0] || false;
  }, app);
  const id = r;
  if (s.size) {
    const [w, h] = dims(s.size, [0, 0]);
    if (w) await c.run("xdotool", ["windowsize", id, String(w), String(h)], { env });
  }
  for (const st of view.steps) {
    if (st.action === "click") { const [x, y] = coords(st.target); await c.run("xdotool", ["mousemove", "--window", id, String(x), String(y), "click", "1"], { env }); }
    else if (st.action === "type") await c.run("xdotool", ["type", "--window", id, st.text], { env });
    else if (st.action === "key") await c.run("xdotool", ["key", "--window", id, st.text || st.target], { env });
    else if (st.action === "wait") await c.d.sleep(Number(st.text || st.target) || 500);
    else throw new Error("a desktop step can't open an address");
  }
  const shot = await c.run("import", ["-window", id, "png:-"], { env });
  if (shot.code !== 0 || !shot.stdout.length) throw new Error(`window capture failed: ${shot.stderr.trim()}`);
  return shot.stdout;
}

const MAC_WINDOWS = (pids: number[], title: string) => `
ObjC.import("CoreGraphics");
var pids = ${JSON.stringify(pids)}, title = ${JSON.stringify(title)};
var list = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(1 | 16, 0)));
var ids = list.filter(function (w) { return pids.indexOf(w.kCGWindowOwnerPID) >= 0 && w.kCGWindowLayer === 0 && w.kCGWindowBounds.Width > 50 && (!title || String(w.kCGWindowName || "").indexOf(title) >= 0); })
  .map(function (w) { return w.kCGWindowNumber; });
ids.join("\\n");`;

async function macShot(c: Ctx, app: Proc, view: View, s: Surface): Promise<Buffer> {
  const bad = view.steps.find((st) => st.action !== "wait");
  const id = await c.until("a window appeared", async () => {
    // the app's process group: the app and what it started
    const g = await c.run("pgrep", ["-g", String(app.pid)]);
    const pids = g.stdout.toString().split("\n").map(Number).filter(Boolean);
    const w = await c.run("osascript", ["-l", "JavaScript", "-e", MAC_WINDOWS(pids, s.ready)]);
    return w.code === 0 && w.stdout.toString().trim().split("\n")[0] || false;
  }, app);
  for (const st of view.steps) await c.d.sleep(Number(st.text || st.target) || 500);
  if (bad) throw new Error(`a macOS desktop step can't ${bad.action}: only wait is supported`);
  const file = path.join(c.job.outDir, `.window-${id}.png`);
  const r = await c.run("screencapture", [`-l${id}`, "-o", "-x", file]);
  if (r.code !== 0) throw new Error(`screencapture failed: ${r.stderr.trim()}`);
  return c.d.readFile(file);
}

// ---------- android ----------
const keycode = (k: string) => (/^(KEYCODE_|\d)/.test(k) ? k : `KEYCODE_${k.toUpperCase()}`);

function androidBackend(c: Ctx): Backend {
  const s = c.job.surface;
  const home = c.d.env.ANDROID_HOME || c.d.env.ANDROID_SDK_ROOT;
  const emulator = home ? path.join(home, "emulator", "emulator") : "emulator";
  const adb = home ? path.join(home, "platform-tools", "adb") : "adb";
  // The lab's own emulator on its own port: every adb call names it, so no other device or emulator is touched.
  let serial = "";
  const a = (args: string[], o?: { timeoutMs?: number }) => c.run(adb, ["-s", serial, ...args], o);
  return {
    schemes: () => schemeList(s),
    async start() {
      const taken = (await c.d.exec(adb, ["devices"], { env: c.d.env, timeoutMs: 15_000 }).catch(() => ({ stdout: "" }))).stdout.toString();
      let port = 0;
      for (let i = 0; i < 50 && !port; i++) {
        const n = 5554 + 2 * Math.floor(Math.random() * 60);
        if (!taken.includes(`emulator-${n}`)) port = n;
      }
      if (!port) throw new Error("no free emulator port");
      serial = `emulator-${port}`;
      // -read-only: two tickets can run the same AVD at once.
      const emu = c.track(c.d.spawn(emulator, ["-avd", s.device, "-port", String(port), "-read-only", "-no-window", "-no-audio", "-no-boot-anim", "-no-snapshot-save"], { env: c.d.env, cwd: c.job.cwd }));
      await a(["wait-for-device"], { timeoutMs: c.job.readyTimeoutMs ?? 120_000 });
      await c.until("the emulator booted", async () => (await a(["shell", "getprop", "sys.boot_completed"])).stdout.toString().trim() === "1", emu, 600_000);
      await c.sh(s.start, { ANDROID_SERIAL: serial });
      if (s.ready) {
        await a(["shell", "monkey", "-p", s.ready, "-c", "android.intent.category.LAUNCHER", "1"]);
        await c.until("the app was in the foreground", async () => {
          const r = await a(["shell", "dumpsys", "window"]);
          return r.stdout.toString().split("\n").some((l) => l.includes("mCurrentFocus") && l.includes(s.ready));
        });
      }
    },
    async capture(view, scheme) {
      if (scheme !== "shown") await a(["shell", "cmd", "uimode", "night", scheme === "dark" ? "yes" : "no"]);
      if (view.target) await a(["shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", view.target]);
      for (const st of view.steps) {
        if (st.action === "click") { const [x, y] = coords(st.target); await a(["shell", "input", "tap", String(x), String(y)]); }
        else if (st.action === "type") await a(["shell", "input", "text", st.text.replace(/ /g, "%s")]);
        else if (st.action === "key") await a(["shell", "input", "keyevent", keycode(st.text || st.target)]);
        else if (st.action === "openUrl") await a(["shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", st.target]);
        else await c.d.sleep(Number(st.text || st.target) || 500);
      }
      await c.d.sleep(500);
      const r = await a(["exec-out", "screencap", "-p"]);
      if (r.code !== 0 || !r.stdout.length) throw new Error(`screencap failed: ${r.stderr.trim()}`);
      return r.stdout;
    },
    async stop() {
      // Only the lab's emulator; the adb server is the machine's and stays.
      if (serial) await c.d.exec(adb, ["-s", serial, "emu", "kill"], { env: c.d.env, timeoutMs: 15_000 }).catch(() => {});
    },
  };
}

// ---------- ios ----------
function iosBackend(c: Ctx): Backend {
  const s = c.job.surface;
  const sim = (args: string[], o?: { timeoutMs?: number }) => c.run("xcrun", ["simctl", ...args], o);
  let booted = false;
  return {
    schemes: () => schemeList(s),
    async start() {
      if (c.job.platform !== "darwin") throw new Error("iOS needs macOS");
      const b = await sim(["boot", s.device]);
      if (b.code === 0) booted = true;
      else if (!/Booted/i.test(b.stderr)) throw new Error(`could not boot the simulator ${s.device}: ${b.stderr.trim()}`);
      await sim(["bootstatus", s.device], { timeoutMs: 600_000 });
      await c.sh(s.start);
      if (s.ready) {
        const l = await sim(["launch", s.device, s.ready]);
        if (l.code !== 0) throw new Error(`could not launch ${s.ready}: ${l.stderr.trim()}`);
      }
    },
    async capture(view, scheme) {
      const bad = view.steps.find((st) => st.action !== "openUrl" && st.action !== "wait");
      if (bad) throw new Error(`an iOS step can't ${bad.action}: only openUrl and wait are supported`);
      if (scheme !== "shown") await sim(["ui", s.device, "appearance", scheme]);
      for (const url of [view.target, ...view.steps.filter((st) => st.action === "openUrl").map((st) => st.target)]) {
        if (url) await sim(["openurl", s.device, url]);
      }
      await c.d.sleep(500);
      const file = path.join(c.job.outDir, `.sim-${slug(view.name)}.png`);
      const r = await sim(["io", s.device, "screenshot", "--type=png", file]);
      if (r.code !== 0) throw new Error(`screenshot failed: ${r.stderr.trim()}`);
      return c.d.readFile(file);
    },
    async stop() {
      if (booted) await c.d.exec("xcrun", ["simctl", "shutdown", s.device], { env: c.d.env, timeoutMs: 30_000 }).catch(() => {});
      booted = false;
    },
  };
}

const BACKENDS: Record<Surface["kind"], (c: Ctx) => Backend> = {
  web: webBackend, terminal: terminalBackend, desktop: desktopBackend, android: androidBackend, ios: iosBackend,
};

/** Run one job. `stop` always runs, whatever happened; failures end up in the result, never thrown. */
export async function runJob(job: Job, d: Deps): Promise<Result> {
  const c = new Ctx(job, d);
  const shots: Shot[] = [];
  mkdirSync(job.outDir, { recursive: true });
  const kind = job.surface.kind;
  const backend = job.platform === "win32" ? undefined : BACKENDS[kind](c);
  let schemes = schemeListOf(job);
  const failAll = (error: string) => {
    for (const scheme of schemes) for (const v of job.views) shots.push({ view: v.name, scheme, error });
  };
  try {
    if (!backend) throw new Error("the visual check isn't supported on Windows");
    if (kind === "ios" && job.platform !== "darwin") throw new Error("iOS needs macOS");
    schemes = backend.schemes();
    await backend.start();
    for (const scheme of schemes) {
      for (const view of job.views) {
        try {
          c.check();
          const png = await backend.capture(view, scheme);
          const file = `${slug(view.name)}-${scheme}.png`;
          writeFileSync(path.join(job.outDir, file), png);
          shots.push({ view: view.name, scheme, file });
        } catch (e) {
          shots.push({ view: view.name, scheme, error: errMsg(e) });
        }
      }
    }
  } catch (e) {
    shots.length = 0;
    failAll(errMsg(e));
  } finally {
    await backend?.stop().catch(() => {});
    await c.stopAll();
  }
  const result: Result = { shots, log: c.log, notes: c.notes };
  writeFileSync(path.join(job.outDir, "result.json"), JSON.stringify(result, null, 2));
  return result;
}
const schemeListOf = (job: Job): (Scheme | "shown")[] => schemeList(job.surface);

// ---------- real deps ----------
function realDeps(signal: AbortSignal): Deps {
  const exec: Exec = (cmd, args, o = {}) =>
    new Promise((resolve) => {
      execFile(cmd, args, { cwd: o.cwd, env: o.env, timeout: o.timeoutMs, encoding: "buffer", maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
        const code = err ? (typeof (err as { code?: unknown }).code === "number" ? (err as unknown as { code: number }).code : 1) : 0;
        resolve({ code, stdout: stdout as Buffer, stderr: err && !(stderr as Buffer).length ? err.message : (stderr as Buffer).toString("utf8") });
      });
    });
  const spawn: Spawn = (cmd, args, o) => {
    const child = nodeSpawn(cmd, args, { cwd: o.cwd, env: o.env, detached: true, stdio: ["pipe", "pipe", "pipe"] });
    const proc: Proc = {
      pid: child.pid ?? 0,
      exitCode: null,
      exited: new Promise((res) => {
        child.on("exit", (code) => { proc.exitCode = code ?? 1; res(proc.exitCode); });
        child.on("error", () => { proc.exitCode = 127; res(127); });
      }),
      onData: (cb) => { child.stdout.on("data", cb); child.stderr.on("data", cb); },
      write: (s) => { child.stdin.write(s); },
      kill: (sig) => {
        try { process.kill(-proc.pid, sig); } catch { try { child.kill(sig); } catch { /* gone */ } }
      },
    };
    child.stdin.on("error", () => {});
    return proc;
  };
  return {
    exec, spawn, signal,
    env: process.env as Record<string, string>,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    ping: async (url) => { try { await fetch(url, { signal: AbortSignal.timeout(2000) }); return true; } catch { return false; } },
    readFile: (f) => readFileSync(f),
    launchBrowser: async () => {
      const { chromium } = await import("playwright-core");
      const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || process.env.https_proxy || process.env.http_proxy;
      const browser = await chromium.launch({ proxy: proxy ? { server: proxy, bypass: "localhost,127.0.0.1,[::1]" } : undefined });
      return {
        async newPage(o) {
          const ctx = await browser.newContext({ colorScheme: o.scheme, viewport: { width: o.width, height: o.height } });
          const page = await ctx.newPage();
          return {
            goto: async (url) => { await page.goto(url, { waitUntil: "load", timeout: 30_000 }); },
            click: async (t) => { await page.locator(t).first().click({ timeout: 10_000 }).catch(() => page.getByText(t).first().click({ timeout: 10_000 })); },
            type: async (t, text) => { if (t) await page.locator(t).first().fill(text, { timeout: 10_000 }); else await page.keyboard.type(text); },
            press: async (k) => { await page.keyboard.press(k); },
            setContent: async (html) => { await page.setContent(html); },
            screenshot: async () => page.screenshot({ fullPage: o.fullPage }),
          };
        },
        close: () => browser.close(),
      };
    },
  };
}

async function main(): Promise<void> {
  const jobFile = process.argv[2];
  if (!jobFile) throw new Error("usage: node driver.ts <job.json>");
  const job = JSON.parse(readFileSync(jobFile, "utf8")) as Job;
  const ac = new AbortController();
  // a SIGTERM (timeout) aborts the job; runJob's finally then stops everything it started
  process.on("SIGTERM", () => ac.abort());
  if (job.deadlineMs) setTimeout(() => ac.abort(), job.deadlineMs).unref();
  await runJob(job, realDeps(ac.signal));
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(errMsg(e)); process.exit(1); });
}
