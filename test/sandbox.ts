// The real sandbox, shared by the tests of the core runtime (test/core/sandbox.test.ts) and of the checks that run in it.
import { after } from "node:test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SandboxManager } from "@anthropic-ai/sandbox-runtime";
import { ENV_KEEP, runInSandbox, startSandbox, type SandboxPaths } from "../src/core/sandbox.ts";
// The real sandbox, on whatever OS this runs. Skipped (and said so) where it can't start, e.g. Windows
// before its one-time install: the server refuses to start there too.
export const sbxError = await startSandbox([]).then(() => "", (e: Error) => e.message);
if (sbxError && process.env.REQUIRE_SANDBOX) throw new Error(sbxError); // CI: a skip would look like a pass
export const sbx = { skip: sbxError ? `no sandbox here: ${sbxError}` : false }; // node:test skips on "" too
export const darwin = process.platform === "darwin";
// Denied quickly by the sandbox, not by a timeout. macOS says EPERM; Linux has no network namespace at all.
export const DENIED = darwin ? /EPERM/ : /EPERM|EACCES|ENETUNREACH|ENOENT|EAI_AGAIN/;

after(() => SandboxManager.reset()); // its proxies would keep the test process alive

export const win = process.platform === "win32";

// On Windows checks run as another account, so a folder is private by its permissions, like your real profile.
// A temp folder isn't, so the tests make it so: only you, nothing inherited.
export function privateDir(prefix: string): string {
  const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  if (win) execFileSync("icacls", [dir, "/inheritance:r", "/grant:r", `${os.userInfo().username}:(OI)(CI)F`], { stdio: "ignore" });
  return dir;
}

// Checks run in bash or in cmd.exe (Windows), so each probe is a small Node script, written into the folder
// the check runs in and started as `node pN.cjs`: the same in both shells.
let probes = 0;
export function js(dir: string, code: string): string {
  const file = `p${++probes}.cjs`;
  fs.writeFileSync(path.join(dir, file), code);
  return `node ${file}`;
}
export const READ = (f: string) => `try { process.stdout.write(require("fs").readFileSync(${JSON.stringify(f)}, "utf8")) } catch (e) { console.log(e.message); process.exit(1) }`;
export const LIST = (d: string) => `try { console.log(require("fs").readdirSync(${JSON.stringify(d)}).join("\n")) } catch (e) { console.log(e.message); process.exit(1) }`;
export const WRITE = (...files: string[]) => `try { for (const f of ${JSON.stringify(files)}) require("fs").writeFileSync(f, "x") } catch (e) { console.log(e.message); process.exit(1) }`;
export const CONNECT = (target: string) => `require("net").connect(${target}).on("data", d => { console.log(String(d)); process.exit(0) }).on("error", e => { console.log(e.code); process.exit(1) })`;

export const keptEnv = Object.fromEntries(ENV_KEEP.flatMap((k) => (process.env[k] === undefined ? [] : [[k, process.env[k]!]])));

// A fake home with the folders a check may use, plus a secret it must not read.
export function fixture() {
  const home = privateDir("lab-sbx-");
  const dirs = { worktree: "worktrees/wt", checkHome: "check-home", gitDir: "repo/.git", tool: ".toolchain", tmp: "tmp" };
  for (const d of Object.values(dirs)) fs.mkdirSync(path.join(home, d), { recursive: true });
  fs.writeFileSync(path.join(home, "secret.txt"), "s3cret");
  fs.writeFileSync(path.join(home, dirs.tool, "tool.txt"), "tool");
  fs.writeFileSync(path.join(home, dirs.worktree, "code.txt"), "code");
  const p: SandboxPaths & { home: string } = {
    home,
    denied: [home],
    worktree: path.join(home, dirs.worktree),
    checkHome: path.join(home, dirs.checkHome),
    gitDir: path.join(home, dirs.gitDir),
    readable: [path.join(home, dirs.tool)],
    tmp: [path.join(home, dirs.tmp)],
  };
  const run = (command: string, o: { timeoutMs?: number; signal?: AbortSignal; domains?: string[] } = {}) =>
    runInSandbox(p, o.domains ?? [], command, { ...keptEnv, HOME: p.checkHome }, o.timeoutMs ?? 20_000, o.signal ?? new AbortController().signal);
  return { p, run, probe: (code: string) => js(p.worktree, code) };
}
