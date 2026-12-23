import { PRODUCT_NAME } from "../../core/product.ts";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SandboxManager } from "@anthropic-ai/sandbox-runtime";
import { ENV_KEEP, realpathOr, runInSandbox, startSandbox, toolchainDirs } from "../../core/sandbox.ts";
import type { CheckResult } from "../../core/sandbox.ts";

/** Runs a ticket's check command in its worktree. Injected into the runner so tests can fake it. */
/** Runs a ticket's check in its worktree. repo: the ticket's repository, whose .git stays read-only. */
export type RunCheck = (command: string, worktree: string, repo: string, signal: AbortSignal) => Promise<CheckResult>;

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
