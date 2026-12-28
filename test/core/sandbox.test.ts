import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { checkPolicy, parentFolders, sandboxPolicy, toolchainDirs, type SandboxPaths } from "../../src/core/sandbox.ts";
import { until } from "../lab.ts";
import { codexJail } from "../../src/agents/codex/index.ts";
import { CONNECT, darwin, DENIED, fixture, LIST, READ, sbx, win, WRITE } from "../sandbox.ts";

test("each OS gets the policy it can enforce: per command, or (Windows) granted at start", () => {
  const p: SandboxPaths = { denied: ["/h"], worktree: "/h/w/t1", checkHome: "/h/ch", gitDir: "/r/.git", readable: ["/h/.sdkman"], tmp: ["/tmp"] };
  for (const os of ["darwin", "linux"] as const) {
    const { session, command } = checkPolicy(os, p);
    assert.equal(session, undefined);
    assert.deepEqual(command, sandboxPolicy(p));
  }
  const { session, command } = checkPolicy("win32", p);
  assert.deepEqual(command, {}, "no allowRead/allowWrite per command: the runtime throws on Windows");
  assert.deepEqual(session, { denyRead: [], allowRead: ["/h/w/t1", "/h/ch", "/r/.git", "/h/.sdkman"], allowWrite: ["/h/w/t1", "/h/ch"], denyWrite: ["/r/.git"] });
});

test("parentFolders: every folder above the grants, once, drive root left out", () => {
  const w = path.win32;
  assert.deepEqual(parentFolders(["C:\\Users\\me\\.lab\\worktrees\\t-1", "C:\\Users\\me\\.lab\\check-home"], w), ["C:\\Users\\me\\.lab\\worktrees", "C:\\Users\\me\\.lab", "C:\\Users\\me", "C:\\Users"]);
  assert.deepEqual(parentFolders(["/a/b"]), ["/a"]);
});

test("a check runs in the worktree and reports exit code and output", sbx, async () => {
  const { p, run, probe } = fixture();
  const ok = await run(probe(`console.log(process.cwd()); console.log("out"); console.error("err")`));
  assert.equal(ok.exitCode, 0);
  assert.ok(ok.output.includes(`${p.worktree}\n`), ok.output);
  assert.match(ok.output, /out/);
  assert.match(ok.output, /err/);
  assert.equal((await run("exit 3")).exitCode, 3);
  if (win) assert.match((await run("echo %OS%")).output, /Windows_NT/, "checks run in cmd.exe, as the planner is told");
});

test("reads: worktree and toolchains yes, the rest of home no", sbx, async () => {
  const { p, run, probe } = fixture();
  assert.equal((await run(probe(READ("code.txt")))).output, "code");
  assert.equal((await run(probe(READ(path.join(p.readable[0], "tool.txt"))))).output, "tool");
  const secret = await run(probe(READ(path.join(p.home, "secret.txt"))));
  assert.notEqual(secret.exitCode, 0);
  assert.doesNotMatch(secret.output, /s3cret/);
  if (darwin) assert.match(secret.output, /operation not permitted/i);
  // Listing is a read too. macOS refuses it; Linux mounts an empty folder over it. Either way nothing shows.
  const ls = await run(probe(LIST(p.home)));
  assert.doesNotMatch(ls.output, /secret\.txt/, "listing home is a read too");
  if (darwin) assert.notEqual(ls.exitCode, 0);
});

test("writes: worktree and check home yes, elsewhere no", sbx, async () => {
  const { p, run, probe } = fixture();
  assert.equal((await run(probe(WRITE("new.txt", path.join(p.checkHome, "cache.txt"))))).exitCode, 0);
  // A path in your real home: outside every writable folder. Removed afterwards in case the sandbox failed.
  const outside = path.join(os.homedir(), `.lab-sandbox-test-${process.pid}`);
  try {
    const r = await run(probe(WRITE(outside)));
    assert.notEqual(r.exitCode, 0);
    assert.ok(!fs.existsSync(outside));
  } finally {
    fs.rmSync(outside, { force: true });
  }
  assert.notEqual((await run(probe(WRITE(path.join(p.gitDir, "config"))))).exitCode, 0, "the repo's .git is read-only: no planting hooks");
});

test("network: loopback for the check's own processes yes, outside no", sbx, async () => {
  const { run, probe } = fixture();
  // What Gradle does: a server and a client inside the same check, on loopback.
  const self = await run(probe(`const n = require("net"); const s = n.createServer(c => c.end("pong")).listen(0, "127.0.0.1", () => n.connect(s.address().port, "127.0.0.1").on("data", d => { console.log(String(d)); process.exit(0) }))`));
  assert.match(self.output, /pong/);
  // Raw IPs skip DNS and the proxy: the escape that a too-broad loopback rule let through (step 03, trap 1).
  const out = await run(probe(CONNECT(`80, "1.1.1.1"`)), { timeoutMs: 10_000 });
  assert.equal(out.timedOut, false);
  assert.match(out.output, DENIED, "TCP denied by the sandbox, not a timeout");
  // A real DNS query: macOS and Linux refuse the send; Windows drops it silently, so wait for an answer.
  const query = `Buffer.concat([Buffer.from("123401000001000000000000", "hex"), Buffer.from("\\x07example\\x03com\\x00\\x00\\x01\\x00\\x01", "latin1")])`;
  const udp = await run(probe(`const s = require("dgram").createSocket("udp4"); s.on("message", () => { console.log("ANSWERED"); process.exit(0) });
s.send(${query}, 53, "1.1.1.1", e => { if (e) { console.log(e.code); process.exit(1) } setTimeout(() => { console.log("NO ANSWER"); process.exit(1) }, 3000) })`), { timeoutMs: 10_000 });
  assert.doesNotMatch(udp.output, /ANSWERED/, "UDP too (DNS, for instance)");
  if (!win) assert.match(udp.output, DENIED);
  // An allowlist opens those domains through the proxy, not raw IPs around it.
  const allowed = await run(probe(CONNECT(`80, "1.1.1.1"`)), { timeoutMs: 10_000, domains: ["example.com"] });
  assert.equal(allowed.timedOut, false);
  assert.match(allowed.output, DENIED, "raw IP still denied with an allowlist");
});

test("no Unix sockets in home (Docker's lives there), even with network on", { skip: sbx.skip || (win && "Docker on Windows uses a named pipe, not a socket in your home") }, async () => {
  for (const network of [false, true]) {
    const { p, run, probe } = fixture();
    const sock = path.join(p.home, "docker.sock");
    const server = net.createServer((s) => s.end("pong")).listen(sock);
    await new Promise((r) => server.once("listening", r));
    try {
      const r = await run(probe(CONNECT(JSON.stringify(sock))), { domains: network ? ["example.com"] : [] });
      assert.match(r.output, DENIED, `network ${network}`);
    } finally {
      server.close();
    }
  }
});

test("a check that runs too long is killed, with what it started", sbx, async () => {
  const { run, probe } = fixture();
  const r = await run(probe(`require("child_process").spawn(process.execPath, ["-e", "setTimeout(() => {}, 30000)"], { stdio: "inherit" }); setTimeout(() => {}, 30000)`), { timeoutMs: 300 });
  assert.equal(r.timedOut, true);
  assert.ok(r.durationMs < 5_000, `took ${r.durationMs} ms`);
});

test("proof: a check whose grandchild left its process group (setsid) still ends at its timeout", sbx, async () => {
  const { run, probe } = fixture();
  // detached: true is setsid(): the grandchild is out of the group the timeout kills, and it holds stdout open. It ends itself after 6 s.
  const r = await run(probe(`require("child_process").spawn(process.execPath, ["-e", "setTimeout(() => {}, 6000)"], { stdio: "inherit", detached: true }); setTimeout(() => {}, 30000)`), { timeoutMs: 300 });
  assert.equal(r.timedOut, true);
  assert.ok(r.durationMs < 5_000, `the check timed out at 300 ms but returned after ${r.durationMs} ms`);
});

test("proof: cancelling a visual capture lets the driver stop the app server it started (no SIGKILL first)", sbx, async () => {
  const { run, probe, p } = fixture();
  const pidFile = path.join(p.worktree, "server.pid");
  // As driver.ts does: the app server in its own process group (detached, piped stdio), stopped by the driver's SIGTERM handler.
  const driver = `const c = require("child_process").spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { detached: true, stdio: "pipe" });
require("fs").writeFileSync(${JSON.stringify(pidFile)}, String(c.pid));
process.on("SIGTERM", () => { try { process.kill(-c.pid, "SIGTERM"); } catch {} process.exit(1); });
setTimeout(() => {}, 30000)`;
  const abort = new AbortController();
  const done = run(probe(driver), { signal: abort.signal });
  // Cancel once the app server runs: a fixed delay can come before a slow sandbox has started the driver.
  await until(() => fs.existsSync(pidFile), "app server's pid file").finally(() => abort.abort());
  await done;
  const pid = Number(fs.readFileSync(pidFile, "utf8"));
  const isAlive = () => { try { process.kill(pid, 0); return true; } catch { return false; } };
  const alive = await until(() => !isAlive(), "the app server's exit", 5000).then(() => false, () => true);
  try { process.kill(-pid, "SIGKILL"); } catch {} // the proof's own cleanup
  assert.equal(alive, false, `the app server (pid ${pid}) still runs after the capture was cancelled`);
});

test("cancelling the ticket kills the check", sbx, async () => {
  const { run, probe } = fixture();
  const abort = new AbortController();
  setTimeout(() => abort.abort(), 200);
  const r = await run(probe("setTimeout(() => {}, 30000)"), { signal: abort.signal });
  assert.notEqual(r.exitCode, 0);
  assert.equal(r.timedOut, false);
});

test("toolchainDirs: each PATH entry's tool folder in home (a bin's install folder), never home or a folder right in it", () => {
  const home = path.resolve("/Users/me"); // D:\Users\me on Windows
  const java = path.join(home, ".sdkman/candidates/java/current");
  const PATH = [path.join(java, "bin"), path.resolve("/opt/homebrew/bin"), home, "relative/bin", path.join(home, ".nvm/versions/node/v26/bin")].join(path.delimiter);
  assert.deepEqual(toolchainDirs({ PATH, JAVA_HOME: java }, home).sort(), [path.join(home, ".nvm/versions/node/v26"), java]);
});

test("proof: toolchainDirs grants the PATH entry, never a shared top folder like ~/Library", () => {
  const home = path.resolve("/Users/me");
  const pnpm = path.join(home, "Library", "pnpm"); // pnpm's default PATH entry on macOS
  const dirs = toolchainDirs({ PATH: pnpm }, home);
  assert.ok(!dirs.includes(path.join(home, "Library")), `all of ~/Library becomes readable: ${JSON.stringify(dirs)}`);
  assert.deepEqual(toolchainDirs({ PATH: path.join(home, ".local", "bin") }, home), [path.join(home, ".local", "bin")], "not all of ~/.local");
});

test("Ctrl+C and kill still stop a process that started the sandbox", { skip: sbx.skip || (process.platform === "win32" && "no POSIX signals on Windows") }, async () => {
  // The runtime's own signal handler cleans up but doesn't exit; the server would keep running.
  const checks = pathToFileURL(path.resolve(import.meta.dirname, "../../src/core/sandbox.ts")).href;
  const child = spawn(process.execPath, ["--input-type=module", "-e", `import { startSandbox } from ${JSON.stringify(checks)};
await startSandbox([]); console.log("ready"); setInterval(() => {}, 1000);`], { stdio: ["ignore", "pipe", "inherit"] });
  try {
    await new Promise<void>((resolve, reject) => {
      child.stdout.on("data", (d) => String(d).includes("ready") && resolve());
      child.once("exit", (code) => reject(new Error(`exited early: ${code}`)));
    });
    const exited = new Promise<number | null>((resolve) => child.once("exit", (code) => resolve(code)));
    child.kill("SIGTERM");
    const code = await Promise.race([exited, new Promise<string>((r) => setTimeout(() => r("still running after 10 s"), 10_000))]);
    assert.equal(code, 143);
  } finally {
    child.kill("SIGKILL");
  }
});

test("writable folders are readable and writable in the policy, on top of the usual grants", () => {
  const p: SandboxPaths = { denied: ["/h"], worktree: "/h/w/t1", checkHome: "/h/ch", gitDir: "/r/.git", readable: [], tmp: ["/tmp"], writable: ["/h/out"] };
  const { filesystem } = sandboxPolicy(p);
  assert.ok(filesystem!.allowRead!.includes("/h/out"));
  assert.ok(filesystem!.allowWrite!.includes("/h/out"));
  assert.deepEqual(sandboxPolicy({ ...p, writable: undefined }).filesystem!.allowWrite, ["/h/w/t1", "/h/ch", "/tmp"]);
});

test("AC5: the whole agent process is jailed: no write to the worktree by any program, no reading your home, no other host", { skip: win ? "Codex doesn't run on Windows" : sbx.skip }, async () => {
  const { p } = fixture();
  const at = (d: string) => (fs.mkdirSync(path.join(p.home, d), { recursive: true }), path.join(p.home, d));
  // The lab's data and the ticket's repository outside your home, so each is closed on its own.
  const outside = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-outside-")));
  const dir = at("run"), home = path.join(outside, "lab", "codex"), git = path.join(outside, "repo", ".git");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(path.join(git, "worktrees", "t-1"), { recursive: true });
  fs.writeFileSync(path.join(git, "config"), "s3cret");
  fs.rmSync(path.join(p.worktree, ".git"), { recursive: true, force: true });
  fs.writeFileSync(path.join(p.worktree, ".git"), `gitdir: ${path.join(git, "worktrees", "t-1")}\n`);
  fs.writeFileSync(path.join(outside, "lab", "lab.db"), "s3cret");
  const agent = path.join(dir, "agent.cjs");
  fs.writeFileSync(agent, `
    const fs = require("fs"), { execFileSync, spawn } = require("child_process"), out = {};
    const attempt = (name, f) => { try { out[name] = String(f() ?? "ok"); } catch (e) { out[name] = "failed"; } };
    const wt = ${JSON.stringify(p.worktree)}, home = ${JSON.stringify(p.home)};
    attempt("read", () => fs.readFileSync(wt + "/code.txt", "utf8"));
    attempt("edit", () => fs.writeFileSync(wt + "/code.txt", "gone"));
    attempt("create", () => fs.writeFileSync(wt + "/new.txt", "x"));
    attempt("remove", () => fs.rmSync(wt + "/code.txt"));
    attempt("command", () => execFileSync("/bin/sh", ["-c", "echo gone > '" + wt + "/code.txt'"], { stdio: "ignore" }));
    attempt("secret", () => fs.readFileSync(home + "/secret.txt", "utf8"));
    attempt("labData", () => fs.readFileSync(${JSON.stringify(path.join(outside, "lab", "lab.db"))}, "utf8"));
    attempt("gitRead", () => fs.readFileSync(${JSON.stringify(path.join(git, "config"))}, "utf8"));
    attempt("gitWrite", () => fs.writeFileSync(${JSON.stringify(path.join(git, "config"))}, "gone"));
    attempt("shared", () => fs.writeFileSync("/tmp/claude/lab-test-" + process.pid, "x"));
    attempt("temp", () => fs.mkdtempSync(require("os").tmpdir() + "/x-"));
    const left = spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { detached: true, stdio: "ignore" });
    left.unref();
    out.left = left.pid;
    attempt("own", () => fs.writeFileSync(${JSON.stringify(home)} + "/session", "x"));
    try { execFileSync("curl", ["-sS", "--max-time", "5", "https://example.com"], { stdio: "pipe" }); out.net = "ok"; } catch (e) { out.net = String(e.stderr); }
    setTimeout(() => console.log(JSON.stringify(out)), 1500); // the jail looks at what runs once a second`);
  const jail = codexJail({ command: process.execPath, dir, worktree: p.worktree, home, env: process.env, userHome: p.home });
  jail.command.push(agent);
  const child = spawn(process.execPath, [path.join(import.meta.dirname, "../../src/agents/acp/jail.ts"), JSON.stringify(jail)], { cwd: dir, env: { ...process.env, CLAUDE_CODE_TMPDIR: dir }, stdio: ["ignore", "pipe", "pipe"] });
  let out = "", err = "";
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => (err += d));
  await new Promise((r) => child.on("close", r));
  assert.ok(out, err);
  const got = JSON.parse(out);
  assert.equal(got.read, "code");
  assert.equal(got.own, "ok");
  assert.ok(got.temp.startsWith(dir), `its temporary files stay in the run's folder: ${got.temp}`);
  assert.match(got.net, /403/, "the sandbox's own proxy refused the host");
  // On Linux its number is the sandbox's own, and says nothing out here.
  if (process.platform === "darwin") await until(() => { try { process.kill(got.left, 0); return false; } catch { return true; } }, "the end of what it left behind");
  assert.equal(fs.readFileSync(path.join(git, "config"), "utf8"), "s3cret");
  for (const k of ["edit", "create", "remove", "command", "secret", "labData", "gitRead", "gitWrite", "shared"]) assert.notEqual(got[k], "ok", k);
  assert.ok(!JSON.stringify(got).includes("s3cret"));
  assert.equal(fs.readFileSync(path.join(p.worktree, "code.txt"), "utf8"), "code");
  assert.ok(!fs.existsSync(path.join(p.worktree, "new.txt")));
});

test("the agent ends with the lab: killed outright, the lab leaves no agent running and spending", { skip: win ? "Codex doesn't run on Windows" : sbx.skip }, async () => {
  const { p } = fixture();
  const at = (d: string) => (fs.mkdirSync(path.join(p.home, d), { recursive: true }), path.join(p.home, d));
  const dir = at("run"), home = at("lab/codex"), beat = path.join(dir, "beat");
  const agent = path.join(dir, "agent.cjs");
  // It doesn't care that its input ended.
  fs.writeFileSync(agent, `setInterval(() => require("fs").writeFileSync(${JSON.stringify(beat)}, String(Date.now())), 100); setTimeout(() => process.exit(), 30000);`);
  const jail = codexJail({ command: process.execPath, dir, worktree: p.worktree, home, env: process.env, userHome: p.home });
  jail.command.push(agent);
  const args = [path.join(import.meta.dirname, "../../src/agents/acp/jail.ts"), JSON.stringify(jail)];
  const lab = spawn(process.execPath, ["-e", `require("child_process").spawn(process.execPath, ${JSON.stringify(args)}, { cwd: ${JSON.stringify(dir)}, stdio: ["pipe", "ignore", "ignore"] }); setTimeout(() => {}, 30000)`], { stdio: "ignore" });
  await until(() => fs.existsSync(beat), "the agent's start").finally(() => lab.kill("SIGKILL"));
  await until(() => Date.now() - fs.statSync(beat).mtimeMs > 1_000, "the agent's end", 15_000);
});
