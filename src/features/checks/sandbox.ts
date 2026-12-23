import { PRODUCT_NAME } from "../../core/product.ts";
import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SandboxManager, VENDORED_SRT_WIN_EXE, type SandboxRuntimeConfig } from "@anthropic-ai/sandbox-runtime";
import type { Options } from "@anthropic-ai/claude-agent-sdk";

export interface CheckResult {
  exitCode: number | null;
  output: string;
  timedOut: boolean;
  durationMs: number;
}

/** Runs a ticket's check command in its worktree. Injected into the runner so tests can fake it. */
/** Runs a ticket's check in its worktree. repo: the ticket's repository, whose .git stays read-only. */
export type RunCheck = (command: string, worktree: string, repo: string, signal: AbortSignal) => Promise<CheckResult>;

export interface SandboxPaths {
  denied: string[]; // unreadable: your home, and the lab's data folder wherever it lives
  worktree: string; // read + write
  checkHome: string; // read + write, used as HOME so build tools cache here, not in your real home (the ticket's own: ticketHome)
  gitDir: string; // read only: the worktree's .git file points here
  readable: string[]; // read only: toolchains that live in your home (~/.sdkman, ~/.nvm...)
  tmp: string[]; // read + write: temp folders
  writable?: string[]; // read + write: extra folders (Gradle's shared home, a capture's output folder, the Android AVDs)
  readOnly?: string[]; // never written, even inside a writable folder (the Gradle scripts every ticket's build runs)
}

const MAX_OUTPUT = 64_000;
/** How long a check has after SIGTERM (cancel, timeout) before SIGKILL. */
const KILL_GRACE_MS = 2_000;
// The runtime's own helpers (Linux runs vendor/seccomp/*/apply-seccomp inside the sandbox): readable even when the lab
// is installed in your home, which the sandbox denies. Before, a PATH entry in node_modules/.bin opened it by chance.
const RUNTIME_DIR = path.dirname(fs.realpathSync(createRequire(import.meta.url).resolve("@anthropic-ai/sandbox-runtime/package.json")));
// Only these reach the check. Everything else (API keys, tokens in your shell env) stays out.
// SDKMAN_*: where toolchains live (Gradle finds a project's JDK there). ANDROID_*: the Android SDK, for Android
// Gradle builds. The last lines: what Windows programs need.
// LOCALAPPDATA and ProgramData are for the runtime's Windows helper (srt-win), which keeps its write-grant records
// there; it gives the check the sandbox account's own LOCALAPPDATA, so yours never reaches it.
export const ENV_KEEP = [
  "PATH", "USER", "LOGNAME", "SHELL", "LANG", "LC_ALL", "LC_CTYPE", "TERM", "JAVA_HOME", "SDKMAN_DIR", "SDKMAN_CANDIDATES_DIR",
  "ANDROID_HOME", "ANDROID_SDK_ROOT",
  "SystemRoot", "SystemDrive", "windir", "ComSpec", "PATHEXT", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE",
  "LOCALAPPDATA", "ProgramData",
];

/**
 * What a check may touch, as a per-command policy for Anthropic's sandbox runtime, which enforces it with
 * each OS's own mechanism: Seatbelt on macOS, bubblewrap on Linux, a dedicated account on Windows.
 * Reads: everything except your home and the lab's data, minus the holes below. Writes: only the holes.
 */
export function sandboxPolicy(p: SandboxPaths): Partial<SandboxRuntimeConfig> {
  // Temp is readable anyway; re-allow it only where it sits in a denied folder (Windows keeps it in your profile).
  // Re-allowing it everywhere backfires: a denied folder inside an allowed one stays denied whole, worktree included.
  const tmpInDenied = p.tmp.filter((t) => p.denied.some((d) => isWithin(t, d)));
  return {
    filesystem: {
      denyRead: p.denied,
      allowRead: [p.worktree, p.checkHome, p.gitDir, RUNTIME_DIR, ...p.readable, ...(p.writable ?? []), ...tmpInDenied],
      allowWrite: [p.worktree, p.checkHome, ...(p.writable ?? []), ...p.tmp],
      denyWrite: [p.gitDir, ...(p.readOnly ?? [])], // even if the repo sits in a temp folder: whoever writes .git chooses what git runs
    },
  };
}

type Filesystem = NonNullable<SandboxRuntimeConfig["filesystem"]>;

/**
 * The policy for one check, split the way each OS can enforce it. macOS and Linux take the whole policy with
 * each command. On Windows the runtime grants reads and writes only when it starts (they become permissions on
 * disk, for one shared sandbox account), so there the grants are the start-up config and the command adds none.
 * Windows doesn't deny your home or the data folder: checks run as that other account, which can't read your
 * profile anyway (installed without the profile grant), and a deny on all of home would be written into every
 * file below it, at every check. Temp isn't granted either: the runtime gives each check a temp folder of its own.
 */
export function checkPolicy(platform: NodeJS.Platform, p: SandboxPaths): { session?: Filesystem; command: Partial<SandboxRuntimeConfig> } {
  if (platform !== "win32") return { command: sandboxPolicy(p) };
  return {
    session: { denyRead: [], allowRead: [p.worktree, p.checkHome, p.gitDir, ...p.readable], allowWrite: [p.worktree, p.checkHome], denyWrite: [p.gitDir] },
    command: {},
  };
}

/**
 * Every folder above the granted paths, drive root left out. On Windows a check runs as another account, and
 * Node (realpath) and others look at each folder on the way to a file: without "read attributes" on those, a
 * check in a private folder can't even start its script. The runtime grants that only with its profile grant.
 */
export function parentFolders(granted: string[], p: Pick<typeof path, "dirname"> = path): string[] {
  const out = new Set<string>();
  for (const g of granted) for (let d = p.dirname(g); p.dirname(d) !== d; d = p.dirname(d)) out.add(d);
  return [...out];
}

const attributesGranted = new Set<string>();
function grantParentAttributes(granted: string[]): void {
  for (const dir of parentFolders(granted)) {
    if (attributesGranted.has(dir)) continue;
    attributesGranted.add(dir);
    // (RA) on this folder only, not inherited: its name and dates, never its listing or contents. Folders we
    // don't own (C:\Users) fail here, and already let every user in.
    try { execFileSync("icacls", [dir, "/grant", "sandbox-runtime-users:(RA)"], { stdio: "ignore" }); } catch {}
  }
}

let started: string | null = null; // the network allowlist (and on Windows the grants) the runtime was started with
let trialPassed = false;
let exitsOnSignal = false;
let windowsQueue: Promise<unknown> = Promise.resolve();

/**
 * Runs one check under p. On Windows one check at a time: each one restarts the sandbox with its own grants,
 * so a check can write only its own worktree. Elsewhere checks run side by side, each with its own policy.
 */
// Checks running now: the sandbox is restarted (new allowed hosts) only when none is, so a running check is never cut off.
let busy = 0;
let idle: (() => void)[] = [];

export function runInSandbox(
  p: SandboxPaths,
  allowedDomains: string[],
  command: string,
  env: Record<string, string>,
  timeoutMs: number,
  signal: AbortSignal,
): Promise<CheckResult> {
  const { session, command: policy } = checkPolicy(process.platform, p);
  const run = async (): Promise<CheckResult> => {
    if (session) grantParentAttributes([p.worktree, p.checkHome, p.gitDir, ...p.readable]);
    const release = await startSandboxBusy(allowedDomains, session);
    try {
      // Cancelled while waiting its turn (Windows) or while the sandbox restarted: don't start it at all.
      if (signal.aborted) return { exitCode: null, output: "Cancelled before the check started.", timedOut: false, durationMs: 0 };
      return await runSandboxed(policy, command, p.worktree, env, timeoutMs, signal);
    } finally {
      release();
    }
  };
  if (process.platform !== "win32") return run();
  const result = windowsQueue.then(run);
  windowsQueue = result.catch(() => {});
  return result;
}

/**
 * Starts the sandbox runtime once per process (it runs the network proxies). Fails closed: on an OS it
 * doesn't support, or without its dependencies, this throws, and checks never run unsandboxed.
 * allowedDomains: hosts a check may reach (e.g. registry.npmjs.org); empty means no network at all.
 */
export function startSandbox(allowedDomains: string[], filesystem?: Filesystem): Promise<void> {
  return inTurn(() => startNow(allowedDomains, filesystem));
}

// Starts and restarts happen one at a time, in the order asked: with the hosts changeable while checks run, several
// checks may ask for the same new setup at once, and only the first may reset and initialize the runtime.
let turn: Promise<unknown> = Promise.resolve();
function inTurn<T>(f: () => Promise<T>): Promise<T> {
  const mine = turn.then(f);
  turn = mine.catch(() => {});
  return mine;
}

/** startSandbox, and the caller counts as running a check from that very moment (no restart can come between). Call the result when it ends. */
function startSandboxBusy(allowedDomains: string[], filesystem?: Filesystem): Promise<() => void> {
  return inTurn(async () => {
    await startNow(allowedDomains, filesystem);
    busy++;
    return () => { if (--busy === 0) idle.splice(0).forEach((r) => r()); };
  });
}

async function startNow(allowedDomains: string[], filesystem?: Filesystem): Promise<void> {
  const key = JSON.stringify({ allowedDomains, filesystem });
  if (started === key) return;
  if (!SandboxManager.isSupportedPlatform()) throw new Error(`Checks need a sandbox, and ${process.platform} isn't supported by it.`);
  if (started !== null) {
    while (busy > 0) await new Promise<void>((r) => idle.push(r)); // a check is running: wait for it
    if (started === key) return;
    await SandboxManager.reset();
  }
  started = null;
  // The dependency check reads the started config (on Windows, to find the helper), so it runs after initialize.
  const init = () => SandboxManager.initialize(
    {
      // Loopback for the check's own processes (Gradle's daemon and file locks). Linux ignores it: the
      // check gets its own network namespace, with a loopback of its own.
      network: { allowedDomains, deniedDomains: [], allowLocalBinding: true },
      filesystem: filesystem ?? { denyRead: [], allowWrite: [], denyWrite: [] },
      windows: { srtWin: { path: VENDORED_SRT_WIN_EXE } }, // the helper shipped in the npm package
    },
    undefined,
    // No macOS sandbox-log watcher: its `log stream --predicate` makes diagnosticd filter every log message on the
    // system, about a core even when idle. Its file denials aren't persisted, so they can't be read after a failure
    // either. Network refusals, the ones blockedHosts reads, come from the proxy and are still named.
    false,
  ).then(async () => (await SandboxManager.checkDependenciesAsync()).errors, (e: Error) => [e.message]);
  let errors = await init();
  // Windows: the first check after an install can create the sandbox account's profile and pass the runtime's
  // 30s limit (seen on fresh CI machines). Once the profile exists it's quick, so one more try settles it.
  if (process.platform === "win32" && errors.some((e) => /srt-win .* timed out after/.test(e))) {
    await SandboxManager.reset();
    errors = await init();
  }
  if (!errors.length && !trialPassed) {
    // The check above can pass while every command still fails (seen on Ubuntu 26.04: the namespace setup
    // dies). Run one trivial command now, so the server refuses to start instead of failing every ticket.
    // Once per process: on Windows the sandbox restarts for every check.
    const env: Record<string, string> = {};
    for (const k of ENV_KEEP) if (process.env[k] !== undefined) env[k] = process.env[k]!;
    const r = await runSandboxed({}, "exit 0", os.tmpdir(), env, 30_000, new AbortController().signal);
    if (r.exitCode !== 0) errors.push(`a trial command failed (exit ${r.exitCode}): ${r.output.trim().slice(0, 500)}`);
    else trialPassed = true;
  }
  if (errors.length) {
    await SandboxManager.reset();
    throw new Error(`The check sandbox can't start:\n- ${errors.join("\n- ")}\n${INSTALL_HINT}`);
  }
  started = key;
  if (!exitsOnSignal) {
    // The runtime cleans up on SIGINT/SIGTERM, and any handler replaces Node's default exit: Ctrl+C would
    // stop the proxies and leave the server running. So exit once its cleanup is done.
    exitsOnSignal = true;
    for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143]] as const)
      process.once(signal, () => void SandboxManager.reset().finally(() => process.exit(code)));
  }
}

const INSTALL_HINT =
  ({
    linux: "On Debian/Ubuntu: sudo apt-get install bubblewrap socat ripgrep (Ubuntu 24.04 also: sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0; 26.04 failed in our CI even with it)",
    // Without the profile grant: our policy denies your home anyway, and the grant would make it readable.
    win32: "On Windows, once per machine (one admin prompt): npx @anthropic-ai/sandbox-runtime windows-install --allow-loopback --skip-profile-grant",
  } as Record<string, string>)[process.platform] ?? "";

/**
 * The sandbox the agent's Bash runs in (the SDK's, built on the same runtime as the checks'). A command it allows
 * runs without asking: writes only in the worktree (minus readOnly files), reads the worktree, `readable` (the
 * repo's git data) and your toolchains but nothing else in your home, and reaches only allowedDomains.
 * unsandboxed: a command that needs more may ask to leave it (and then asks you); false: it simply fails.
 */
export function agentSandbox(o: { cwd: string; allowedDomains: string[]; env: NodeJS.ProcessEnv; home: string; readable?: string[]; readOnly?: string[]; writable?: string[]; unsandboxed: boolean }): Options["sandbox"] {
  return {
    enabled: true,
    failIfUnavailable: true, // no sandbox on this machine: the run fails instead of running commands unsandboxed
    autoAllowBashIfSandboxed: true,
    allowUnsandboxedCommands: o.unsandboxed,
    // allowLocalBinding, as the checks have it: Gradle's file locks and test servers listen on localhost.
    network: { strictAllowlist: true, allowedDomains: o.allowedDomains, allowLocalBinding: true },
    filesystem: {
      denyRead: [o.home],
      // git stops at a config file it can't read: yours (name, ignores, aliases) is readable, never writable.
      allowRead: [o.cwd, ...(o.readable ?? []), ...(o.writable ?? []), path.join(o.home, ".gitconfig"), path.join(o.home, ".config", "git"), ...toolchainDirs(o.env, o.home)],
      ...(o.writable?.length && { allowWrite: o.writable }),
      denyWrite: o.readOnly ?? [],
    },
    credentials: { preset: "standard" },
  };
}

/**
 * What `git add` and `git commit` on the ticket's branch write, so the agent commits inside the sandbox instead of asking
 * you (#274's ticket: ~5 asks). writable: the worktree's own git dir (index, logs), new objects, the branch's ref and its
 * lock, and the packed-refs lock (a commit takes it to delete leftover pseudo-refs; the lock can't replace packed-refs).
 * readOnly: what says where git's data and config are (commondir, gitdir, config.worktree), HEAD (it stays on the branch),
 * and existing history and alternates (objects/pack, objects/info). The repo's config, hooks, info and other branches
 * stay read-only: whoever writes those chooses what git runs, or moves your branches. Nothing for a repo's own checkout.
 * macOS only: Linux's sandbox (bubblewrap) can't grant one ref (it skips paths that don't exist yet, like the ref's lock,
 * and git can't rename onto a single bind-mounted file). There a commit still asks you.
 */
export function commitPaths(worktree: string, branch: string, platform: NodeJS.Platform = process.platform): { writable: string[]; readOnly: string[] } {
  if (platform !== "darwin") return { writable: [], readOnly: [] };
  let gitDir = "", common = "";
  try {
    [gitDir, common] = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"], { cwd: worktree, encoding: "utf8", stdio: "pipe" }).trim().split("\n").map(realpathOr);
  } catch {} // not a git checkout: nothing to commit
  if (gitDir === common) return { writable: [], readOnly: [] }; // its git dir is the repo's own: config and hooks included
  const ref = path.join(common, "refs", "heads", branch);
  return {
    writable: [gitDir, path.join(common, "objects"), ref, `${ref}.lock`, path.join(common, "logs", "refs", "heads", branch), path.join(common, "packed-refs.lock")],
    readOnly: [...["HEAD", "commondir", "gitdir", "config.worktree"].map((f) => path.join(gitDir, f)), path.join(common, "objects", "info"), path.join(common, "objects", "pack")],
  };
}

/**
 * The agent's Bash uses the checks' home for build tools (#274 ticket: 22 Gradle runs left the sandbox, each asking
 * you, because ~/.gradle is denied): Gradle's caches, wrapper and proxy login are the ones the checks keep warm.
 * The agent can already change the code the checks run, so sharing their caches gives it nothing new.
 */
export function buildToolEnv(checkHome: string, env: NodeJS.ProcessEnv, home = checkHome): Record<string, string> {
  return {
    GRADLE_USER_HOME: path.join(checkHome, ".gradle"),
    // Java takes user.home from the user database, not $HOME, and on macOS its temp folder from the OS, not $TMPDIR:
    // both in the ticket's home (the Kotlin compiler writes its .alive files to the temp folder).
    // Headless too: a desktop UI test would otherwise open its windows on your screen while the lab works.
    JDK_JAVA_OPTIONS: `${env.JDK_JAVA_OPTIONS ?? ""} -Duser.home=${home} -Djava.io.tmpdir=${path.join(home, "tmp")} -Djava.awt.headless=true`.trim(),
    // No shared Gradle or Kotlin daemon: one started in a ticket's sandbox can read only that ticket's worktree, so
    // another ticket's build in it fails ("does not contain a Gradle build"). Each run gets its own, in its sandbox.
    GRADLE_OPTS: `${env.GRADLE_OPTS ?? ""} -Dorg.gradle.daemon=false -Dorg.gradle.project.kotlin.compiler.execution.strategy=in-process`.trim(),
  };
}

/**
 * A ticket's own HOME, in the shared check-home: its checks and its agent's Bash write their dotfiles there. One
 * ticket's .npmrc, ~/.m2/settings.xml or shell rc file would otherwise run in every other ticket's checks.
 */
export function ticketHome(checkHome: string, worktree: string): string {
  return path.join(checkHome, "homes", path.basename(worktree)); // a worktree's folder is its ticket's id
}

/**
 * Gradle's home stays shared, so its caches stay warm: writable, but not the files Gradle runs in every build there.
 * shortcut: a ticket can still write Gradle's shared caches (a cached jar); give each ticket its own Gradle home if that matters.
 */
export function gradleShared(checkHome: string): { writable: string[]; readOnly: string[] } {
  const g = path.join(checkHome, ".gradle");
  return { writable: [g], readOnly: ["init.d", "init.gradle", "init.gradle.kts", "gradle.properties"].map((f) => path.join(g, f)) };
}

/**
 * The tool folders in your home of each PATH entry (and JAVA_HOME): a `bin` folder's install folder
 * (~/.nvm/versions/node/v26/bin → ~/.nvm/versions/node/v26, for its lib), any other entry itself. Never a folder
 * right in home: ~/Library/pnpm or ~/.local/bin must not open all of ~/Library or ~/.local (app data, keyrings).
 */
export function toolchainDirs(env: NodeJS.ProcessEnv, home: string): string[] {
  const dirs = new Set<string>();
  const depth = (p: string) => {
    const rel = path.relative(home, p);
    return !rel || rel.startsWith("..") || path.isAbsolute(rel) ? 0 : rel.split(path.sep).length;
  };
  for (const entry of [...(env.PATH ?? "").split(path.delimiter), env.JAVA_HOME ?? ""]) {
    if (!path.isAbsolute(entry)) continue;
    for (const p of [entry, realpathOr(entry)]) {
      if (!depth(p)) continue; // outside home (readable anyway), or home itself
      const parent = path.dirname(p);
      dirs.add(path.basename(p) === "bin" && depth(parent) > 1 ? parent : p);
    }
  }
  return [...dirs];
}

export async function createCheckRunner(opts: { dataDir: string; allowedDomains: string[]; timeoutMs: number }): Promise<RunCheck> {
  await startSandbox(opts.allowedDomains);
  const home = realpathOr(os.homedir());
  const dataDir = realpathOr(opts.dataDir);
  const checkHome = path.join(dataDir, "check-home");
  fs.mkdirSync(path.join(checkHome, "tmp"), { recursive: true }); // java.io.tmpdir (buildToolEnv)
  const env: Record<string, string> = {
    HOME: checkHome,
    USERPROFILE: checkHome,
    // Java takes user.home from the system user database, not $HOME. The sandbox owns JAVA_TOOL_OPTIONS (its
    // proxy agent goes there), so this goes in JDK_JAVA_OPTIONS, which the java launcher also reads.
    ...buildToolEnv(checkHome, {}),
    // Node's fetch ignores HTTP(S)_PROXY unless told, and the proxy is the only way out of the sandbox.
    NODE_USE_ENV_PROXY: "1",
    TMPDIR: os.tmpdir(),
    CI: "true",
  };
  for (const k of ENV_KEEP) if (process.env[k] !== undefined) env[k] = process.env[k]!;
  writeGradleProxyAuth(env.GRADLE_USER_HOME);
  const sdk = env.ANDROID_HOME ?? env.ANDROID_SDK_ROOT; // usually ~/Library/Android/sdk: in your home, so denied unless named
  const paths = {
    denied: [home, dataDir], // the data folder holds lab.db, the token hash and other tickets' worktrees
    checkHome,
    readable: [...toolchainDirs(process.env, home), ...(sdk ? [sdk] : [])],
    // This process's own temp folder (on macOS not all of /private/var/folders: other apps' caches live there).
    tmp: [...new Set([realpathOr(os.tmpdir()), ...(fs.existsSync("/tmp") ? [realpathOr("/tmp")] : [])])],
  };
  // On Windows the check starts from the sandbox account's own env: only PATH and the proxy settings come
  // across, not this env. So ours go into the command itself (cmd.exe). HOME stays the account's own profile.
  const ours = process.platform === "win32" ? (["CI", "GRADLE_USER_HOME", "JDK_JAVA_OPTIONS", "GRADLE_OPTS"] as const).map((k) => `set "${k}=${env[k]}" && `).join("") : "";
  const gradle = gradleShared(checkHome);
  return (command, worktree, repo, signal) => {
    // shortcut: on Windows the sandbox's grants are fixed when it starts, so tickets there share one HOME, as before.
    const own = process.platform === "win32" ? checkHome : ticketHome(checkHome, worktree);
    fs.mkdirSync(path.join(own, "tmp"), { recursive: true }); // java.io.tmpdir (buildToolEnv)
    const ticketEnv = { ...env, HOME: own, USERPROFILE: own, ...buildToolEnv(checkHome, {}, own) };
    return runInSandbox({ ...paths, checkHome: own, ...gradle, worktree, gitDir: path.join(repo, ".git") }, opts.allowedDomains, ours + command, ticketEnv, opts.timeoutMs, signal);
  };
}

/** Runs one command under the policy. startSandbox must have run. */
export async function runSandboxed(
  policy: Partial<SandboxRuntimeConfig>,
  command: string,
  cwd: string,
  env: Record<string, string>,
  timeoutMs: number,
  signal: AbortSignal,
): Promise<CheckResult> {
  const startedAt = Date.now();
  const commandId = randomBytes(16).toString("base64url"); // names this run's proxy refusals in its output
  // The runtime returns its own env too: a copy of this whole process's environment, secrets included.
  // We use ours. The proxy settings it needs are part of the command line it builds.
  const { argv } = await SandboxManager.wrapWithSandboxArgv(command, undefined, policy, signal, cwd, { commandId });
  return new Promise((resolve) => {
    let output = "";
    let timedOut = false;
    // detached: on macOS and Linux the check gets its own process group, so killing it kills what it started.
    const child = spawn(argv[0], argv.slice(1), { cwd, env, detached: process.platform !== "win32", stdio: ["ignore", "pipe", "pipe"] });
    const append = (chunk: Buffer) => {
      output += chunk.toString();
      if (output.length > MAX_OUTPUT) output = output.slice(-MAX_OUTPUT);
    };
    child.stdout.on("data", append);
    child.stderr.on("data", append);
    let hard: ReturnType<typeof setTimeout> | undefined;
    const group = (sig: NodeJS.Signals) => {
      try {
        process.kill(-child.pid!, sig);
      } catch {} // already gone
    };
    // SIGTERM first, so what the check started can stop its own children (the visual driver its app server). Then
    // SIGKILL, and stop reading: a grandchild that left the group (setsid) can hold the output open long after.
    const kill = () => {
      if (!child.pid || hard) return;
      if (process.platform === "win32") return void spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      group("SIGTERM");
      hard = setTimeout(() => {
        group("SIGKILL");
        child.stdout.destroy();
        child.stderr.destroy();
      }, KILL_GRACE_MS);
    };
    const timer = setTimeout(() => {
      timedOut = true;
      kill();
    }, timeoutMs);
    signal.addEventListener("abort", kill, { once: true });
    const done = (exitCode: number | null, extra = "") => {
      clearTimeout(timer);
      clearTimeout(hard);
      signal.removeEventListener("abort", kill);
      SandboxManager.cleanupAfterCommand();
      // On failure, name the sandbox's denials, so the fixing agent doesn't take a blocked download for a bug
      // in the code. A passing check's denials are harmless noise (tools probing what they may not read).
      const all = output + extra;
      const shown = exitCode === 0 ? all : SandboxManager.annotateStderrWithSandboxFailures(commandId, all);
      resolve({ exitCode, output: shown.slice(-MAX_OUTPUT), timedOut, durationMs: Date.now() - startedAt });
    };
    child.on("error", (err) => done(null, `\nCould not start the check: ${err.message}`));
    child.on("close", (code) => done(code));
  });
}

const BLOCKED = /not on the allow list|CONNECT tunnel failed, response 403/;

/**
 * A failed check that failed because the sandbox's proxy refused a host: the hosts it named (the URL in the refused
 * line or the few before it, or the sandbox's own denial lines), [] when it can't tell which. null: nothing refused.
 * Only a tool's own report of the refusal counts: a denial in the sandbox's notes alone is often harmless (npm's
 * update check), and the check may have failed for a real reason.
 */
export function blockedHosts(output: string): string[] | null {
  const lines = output.replace(/<sandbox_violations>[\s\S]*?<\/sandbox_violations>/g, "").split("\n");
  const hit = lines.flatMap((l, i) => (BLOCKED.test(l) ? [i] : []));
  if (!hit.length) return null;
  const hosts = new Set<string>();
  for (const i of hit) {
    const url = lines.slice(Math.max(0, i - 3), i + 1).reverse().join("\n").match(/https?:\/\/([\w.-]+)/);
    if (url) hosts.add(url[1]);
  }
  for (const m of output.matchAll(/deny network-outbound ([\w.-]+):\d+/g)) hosts.add(m[1]);
  return [...hosts];
}

/** Lines that say the check command couldn't start at all, before any test ran. */
const CANT_START = [/does not contain a Gradle build/, /command not found/, /npm (?:ERR!|error) Missing script/, /cd: .*no such file or directory/i, /Unable to locate a Java Runtime|JAVA_HOME is not set/];

/**
 * The line saying the check command couldn't start (a missing build, script or program), or null: it ran and failed.
 * Exit 126 (not executable) and 127 (not found) are the shell's own, for any language; the patterns are known tools' words.
 */
export function cantStart(output: string, exitCode: number | null = null): string | null {
  const lines = output.replace(/<sandbox_violations>[\s\S]*?<\/sandbox_violations>/g, "").split("\n");
  const known = lines.find((l) => CANT_START.some((re) => re.test(l)))?.trim();
  if (known) return known;
  if (exitCode !== 126 && exitCode !== 127) return null;
  const last = lines.map((l) => l.trim()).filter(Boolean).at(-1);
  return last ?? `exit code ${exitCode}: ${exitCode === 127 ? "a program wasn't found" : "a program can't be run"}`;
}

/**
 * Gradle's HTTP client takes proxy credentials only from system properties, not from the Authenticator the
 * sandbox's Java agent installs, so dependency downloads would get "407 Proxy Authentication Required".
 * The token is the one every check already gets in HTTPS_PROXY, and it changes on each start: rewritten here.
 */
function writeGradleProxyAuth(gradleHome: string): void {
  const token = SandboxManager.getProxyAuthToken();
  if (!token) return;
  fs.mkdirSync(gradleHome, { recursive: true });
  const props = ["http", "https"].flatMap((p) => [`systemProp.${p}.proxyUser=srt.gradle`, `systemProp.${p}.proxyPassword=${token}`]);
  fs.writeFileSync(path.join(gradleHome, "gradle.properties"), `# Written by ${PRODUCT_NAME} at startup: the check sandbox's proxy login.\n${props.join("\n")}\n`);
}

const isWithin = (p: string, root: string) => {
  const rel = path.relative(root, p);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
};

function realpathOr(p: string): string {
  try {
    return fs.realpathSync.native(p);
  } catch {
    return p;
  }
}
