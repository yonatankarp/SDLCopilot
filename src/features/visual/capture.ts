/**
 * Runs the capture driver for one surface, in the check sandbox, on the ticket's branch ("head") or its base.
 * prerequisites() says what the machine lacks; the runner turns every failure into a note and never throws for one.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { labGit } from "../../core/git.ts";
import type { Ticket } from "../../core/store.ts";
import type { Surface, UiKind, View } from "./config.ts";
import type { Job, Result, Shot } from "./driver.ts";

/** The sandbox's paths and result, as the lab's sandbox (the composition root passes it in) takes and gives them. */
export interface SandboxPaths {
  denied: string[];
  worktree: string;
  checkHome: string;
  gitDir: string;
  readable: string[];
  tmp: string[];
  writable?: string[];
  readOnly?: string[];
}
export interface CheckResult {
  exitCode: number | null;
  output: string;
  timedOut: boolean;
  durationMs: number;
}

/** A look-up for a tool on this machine. The name "playwright-chromium" asks for the lab's browser. */
export type Which = (tool: string) => boolean;

/**
 * Why a kind of UI can't be captured on this machine, or undefined when it can.
 * screenAllowed: macOS Screen Recording permission (only asked for desktop on macOS).
 */
export function prerequisites(kind: UiKind, platform: NodeJS.Platform, which: Which, screenAllowed: boolean): string | undefined {
  if (platform === "win32") return "The visual check isn't supported on Windows, so it was skipped.";
  if (platform !== "darwin" && platform !== "linux") return `The visual check works on macOS and Linux, not ${platform}, so it was skipped.`;
  const chromium = "The lab's headless browser isn't installed. Install it with: npx playwright install chromium";
  switch (kind) {
    case "web":
    case "terminal":
      return which("playwright-chromium") ? undefined : chromium;
    case "desktop": {
      if (platform === "darwin") {
        return screenAllowed
          ? undefined
          : "Desktop captures need macOS Screen Recording permission for the app that runs the lab (your terminal). Grant it in System Settings › Privacy & Security › Screen Recording, then restart the lab.";
      }
      const missing = [["Xvfb", "xvfb"], ["xdotool", "xdotool"], ["import", "imagemagick"]].filter(([t]) => !which(t));
      return missing.length
        ? `Desktop captures on Linux need ${missing.map(([t]) => t).join(", ")}. On Debian/Ubuntu: sudo apt-get install ${missing.map(([, p]) => p).join(" ")}`
        : undefined;
    }
    case "android": {
      const missing = ["emulator", "adb"].filter((t) => !which(t));
      return missing.length
        ? `Android captures need the Android SDK (${missing.join(", ")} not found). Install Android Studio or the command-line tools, create an emulator image, and set ANDROID_HOME.`
        : undefined;
    }
    case "ios":
      if (platform !== "darwin") return "iOS views were skipped: iOS needs macOS.";
      return which("xcrun") ? undefined : "iOS captures need Xcode with an iOS simulator. Install Xcode from the App Store, then run: xcode-select --install";
  }
}

export interface CaptureRequest {
  surface: Surface;
  /** The views to capture; the surface's own when omitted. */
  views?: View[];
  /** The ticket's base commit: what "base" captures. */
  base: string;
  /** Where the driver writes its images and result.json. */
  outDir: string;
}
export interface CaptureOutcome {
  /** Set when the machine can't capture this kind: nothing ran. */
  skipped?: string;
  shots: Shot[];
  /** The end of the app's output (the driver's), plus the sandbox's, when something failed. */
  log: string;
  notes: string[];
  /** The capture as a whole failed: the app didn't build, start or get ready, or the driver died. */
  error?: string;
}
export type RunCapture = (ticket: Ticket, cfg: CaptureRequest, tree: "base" | "head", signal: AbortSignal) => Promise<CaptureOutcome>;

export interface CaptureDeps {
  platform: NodeJS.Platform;
  which: Which;
  screenAllowed: () => boolean;
  /** Runs the driver command in the sandbox. */
  run: (p: SandboxPaths, allowedDomains: string[], command: string, env: Record<string, string>, timeoutMs: number, signal: AbortSignal) => Promise<CheckResult>;
  git: (args: string[], cwd: string) => void;
  /** The folder holding driver.ts. */
  codeDir: string;
  /** The folder playwright-core loads from (the driver imports it); the lab's own install by default. */
  playwrightDir: string | undefined;
  /** The environment variables the sandbox lets through, and the folders a toolchain needs (the checks' own). */
  envKeep: string[];
  toolchainDirs: (env: NodeJS.ProcessEnv, home: string) => string[];
}

/** One desktop capture on a real macOS screen at a time, across every ticket in this process. */
let macScreenQueue: Promise<unknown> = Promise.resolve();
export function onMacScreen<T>(job: () => Promise<T>): Promise<T> {
  const result = macScreenQueue.then(job, job);
  macScreenQueue = result.catch(() => {});
  return result;
}

/** The folder `import("playwright-core")` resolves to from the lab's code (the sandbox must be able to read it). */
export function playwrightCoreDir(): string | undefined {
  try {
    return path.dirname(realpathOr(createRequire(import.meta.url).resolve("playwright-core/package.json")));
  } catch {
    return undefined;
  }
}

const MAX_LOG = 4000;
const tail = (s: string) => s.trim().slice(-MAX_LOG);

function browsersDir(home: string, platform: NodeJS.Platform): string {
  if (process.env.PLAYWRIGHT_BROWSERS_PATH && process.env.PLAYWRIGHT_BROWSERS_PATH !== "0") return process.env.PLAYWRIGHT_BROWSERS_PATH;
  return platform === "darwin" ? path.join(home, "Library", "Caches", "ms-playwright") : path.join(home, ".cache", "ms-playwright");
}

function realWhich(platform: NodeJS.Platform, home: string): Which {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? "";
  const dirs = [...(process.env.PATH ?? "").split(path.delimiter), ...(sdk ? [path.join(sdk, "emulator"), path.join(sdk, "platform-tools")] : [])].filter(Boolean);
  return (tool) => {
    if (tool === "playwright-chromium") {
      try {
        return fs.readdirSync(browsersDir(home, platform)).some((d) => d.startsWith("chromium"));
      } catch {
        return false;
      }
    }
    return dirs.some((d) => {
      try {
        fs.accessSync(path.join(d, tool), fs.constants.X_OK);
        return true;
      } catch {
        return false;
      }
    });
  };
}

function realScreenAllowed(): boolean {
  try {
    const out = execFileSync("osascript", ["-l", "JavaScript", "-e", 'ObjC.import("CoreGraphics"); $.CGPreflightScreenCaptureAccess()'], { encoding: "utf8", timeout: 10_000, stdio: ["ignore", "pipe", "ignore"] });
    return /^(true|1)$/.test(out.trim());
  } catch {
    return false;
  }
}

/**
 * A shot's file, if it is a PNG right in `outDir`. The app under test runs beside the driver and can write result.json
 * and the folder: a path elsewhere, or a link to your files, would have the server read and publish what it points at.
 */
function pngIn(outDir: string, s: Shot): Shot {
  const file = path.resolve(outDir, s.file!);
  try {
    if (fs.realpathSync.native(path.dirname(file)) === fs.realpathSync.native(outDir) && fs.lstatSync(file).isFile()) {
      const head = Buffer.alloc(8);
      const fd = fs.openSync(file, "r");
      try {
        fs.readSync(fd, head, 0, 8, 0);
      } finally {
        fs.closeSync(fd);
      }
      if (head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ...s, file };
    }
  } catch {} // missing: same answer
  const { file: _, ...rest } = s;
  return { ...rest, error: s.error ?? "The capture left no PNG image in its own folder for this view." };
}

export function createCaptureRunner(opts: { dataDir: string; allowedDomains: string[]; timeoutMs: number }, deps: Partial<CaptureDeps> = {}): RunCapture {
  const platform = deps.platform ?? process.platform;
  const home = realpathOr(os.homedir());
  const dataDir = realpathOr(opts.dataDir);
  const which = deps.which ?? realWhich(platform, home);
  const screenAllowed = deps.screenAllowed ?? realScreenAllowed;
  // Fails closed: without the sandbox's runner nothing runs.
  const run = deps.run ?? (async () => { throw new Error("No sandbox to capture in."); });
  const envKeep = deps.envKeep ?? [];
  const toolchainDirs = deps.toolchainDirs ?? (() => []);
  // The lab's git: hooks off (a checkout runs post-checkout, and a repo can point core.hooksPath at tracked files).
  const git = deps.git ?? ((args, cwd) => void labGit(cwd)(...args));
  const codeDir = deps.codeDir ?? path.dirname(fileURLToPath(import.meta.url));
  const playwrightDir = "playwrightDir" in deps ? deps.playwrightDir : playwrightCoreDir();
  const checkHome = path.join(dataDir, "check-home");
  const worktreeLocks = new Map<string, Promise<unknown>>();

  /** Base worktree under dataDir/visual/<id>/base-<sha>, removed after fn. One at a time per folder. */
  const withBase = async <T>(t: Ticket, sha: string, fn: (dir: string) => Promise<T>): Promise<T> => {
    const dir = path.join(dataDir, "visual", t.id, `base-${sha.slice(0, 12)}`);
    const job = async () => {
      fs.mkdirSync(path.dirname(dir), { recursive: true });
      try { git(["worktree", "remove", "--force", dir], t.repo); } catch {} // a leftover of a crash
      git(["worktree", "add", "--detach", dir, sha], t.repo);
      try {
        return await fn(realpathOr(dir));
      } finally {
        try { git(["worktree", "remove", "--force", dir], t.repo); } catch {}
        fs.rmSync(dir, { recursive: true, force: true });
      }
    };
    const prev = worktreeLocks.get(dir) ?? Promise.resolve();
    const result = prev.then(job, job);
    worktreeLocks.set(dir, result.catch(() => {}));
    return result;
  };

  const capture = async (t: Ticket, cfg: CaptureRequest, cwd: string, signal: AbortSignal): Promise<CaptureOutcome> => {
    const { surface } = cfg;
    const views = cfg.views ?? surface.views;
    fs.mkdirSync(cfg.outDir, { recursive: true });
    const outDir = realpathOr(cfg.outDir);
    const job: Job = {
      surface, views, cwd, outDir, platform,
      deadlineMs: Math.max(5_000, opts.timeoutMs - 15_000),
    };
    const jobFile = path.join(outDir, "job.json");
    fs.writeFileSync(jobFile, JSON.stringify(job));
    fs.rmSync(path.join(outDir, "result.json"), { force: true });

    const androidHome = path.join(home, ".android");
    // The ticket's own home (as its checks have, ticketHome); Gradle's stays shared, but not the scripts it runs.
    const own = path.join(checkHome, "homes", t.id);
    const gradleHome = path.join(checkHome, ".gradle");
    const env: Record<string, string> = {
      HOME: own,
      USERPROFILE: own,
      JDK_JAVA_OPTIONS: `-Duser.home=${own}`,
      GRADLE_USER_HOME: gradleHome,
      NODE_USE_ENV_PROXY: "1",
      TMPDIR: os.tmpdir(),
      CI: "true",
      PLAYWRIGHT_BROWSERS_PATH: browsersDir(home, platform),
    };
    for (const k of envKeep) if (process.env[k] !== undefined) env[k] = process.env[k]!;
    if (surface.kind === "android") env.ANDROID_AVD_HOME = path.join(androidHome, "avd");
    const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
    const paths: SandboxPaths = {
      denied: [home, dataDir],
      worktree: cwd,
      checkHome: own,
      gitDir: path.join(t.repo, ".git"),
      readable: [...toolchainDirs(process.env, home), codeDir, ...(playwrightDir ? [playwrightDir] : []), browsersDir(home, platform), androidHome, ...(sdk ? [sdk] : [])],
      tmp: [...new Set([realpathOr(os.tmpdir()), ...(fs.existsSync("/tmp") ? [realpathOr("/tmp")] : [])])],
      writable: [outDir, gradleHome, ...(surface.kind === "android" ? [path.join(androidHome, "avd")] : [])],
      readOnly: ["init.d", "init.gradle", "init.gradle.kts", "gradle.properties"].map((f) => path.join(gradleHome, f)),
    };
    fs.mkdirSync(own, { recursive: true });
    const quote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
    const command = `${quote(process.execPath)} ${quote(path.join(codeDir, "driver.ts"))} ${quote(jobFile)}`;
    const r = await run(paths, opts.allowedDomains, command, env, opts.timeoutMs, signal);

    let result: Result | undefined;
    try {
      result = JSON.parse(fs.readFileSync(path.join(outDir, "result.json"), "utf8")) as Result;
    } catch {}
    const failed = !result || result.shots.some((s) => s.error);
    // The sandbox's own output names denied hosts (AC18); the app's log comes from the driver.
    const log = [result?.log ?? "", failed || r.exitCode !== 0 ? r.output : ""].map(tail).filter(Boolean).join("\n").slice(-MAX_LOG * 2);
    const shots = (result?.shots ?? []).map((s) => (s.file ? pngIn(outDir, s) : s));
    const out: CaptureOutcome = { shots, log, notes: result?.notes ?? [] };
    if (!result) {
      out.error = r.timedOut ? `The capture ran past the time limit (${Math.round(opts.timeoutMs / 60_000)} min).` : `The capture driver failed (exit ${r.exitCode}) and wrote no result.`;
    }
    return out;
  };

  return async (ticket, cfg, tree, signal) => {
    const skipped = prerequisites(cfg.surface.kind, platform, which, cfg.surface.kind === "desktop" && platform === "darwin" ? screenAllowed() : true);
    if (skipped) return { skipped, shots: [], log: "", notes: [] };
    const go = async (): Promise<CaptureOutcome> => {
      try {
        return tree === "head"
          ? await capture(ticket, cfg, ticket.worktree, signal)
          : await withBase(ticket, cfg.base, (dir) => capture(ticket, cfg, dir, signal));
      } catch (e) {
        return { shots: [], log: "", notes: [], error: e instanceof Error ? e.message : String(e) };
      }
    };
    return cfg.surface.kind === "desktop" && platform === "darwin" ? onMacScreen(go) : go();
  };
}

function realpathOr(p: string): string {
  try {
    return fs.realpathSync.native(p);
  } catch {
    return p;
  }
}
