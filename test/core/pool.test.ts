import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import type { QueryFn } from "../../src/core/runner.ts";
import { openStore, type Ticket } from "../../src/core/store.ts";
import { createTicket, makeLab, MODELS, msg, result } from "../lab.ts";
import { commitPaths } from "../../src/features/checks/sandbox.ts";

/** A lab whose runs each wait until the test lets them finish (or ask you something). */
function pool(maxParallel: number, n: number) {
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const started: string[] = [];
  const finish = new Map<string, () => void>();
  const asks = new Map<string, () => void>();
  const query: QueryFn = ({ options }) => (async function* () {
    const id = options.cwd!.split("/").pop()!;
    started.push(id);
    yield msg({ type: "system", subtype: "init", session_id: id });
    // Parks on a question when the test asks for one, then waits to be let go.
    await new Promise<void>((go) => asks.set(id, go));
    if (id.endsWith("ask")) await options.canUseTool!("Bash", { command: "make" }, { signal: options.abortController!.signal } as never);
    await new Promise<void>((go) => finish.set(id, go));
    if (options.abortController!.signal.aborted) throw new Error("aborted");
    yield result(0);
  })();
  const lab = makeLab({ store, events, query, maxParallel });
  const ids = Array.from({ length: n }, (_, i) => `t-${i + 1}`);
  for (const id of ids) {
    createTicket(store, { id, repo: "/tmp/repo", baseBranch: "main", prUrl: null, title: id, prompt: "p", models: MODELS, status: "queued", phase: "build", branch: `agent/${id}`, worktree: `/tmp/wt/${id}`, sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 });
  }
  const statusIs = (id: string, s: string) => new Promise<void>((resolve) => events.on("ticket", (t: Ticket) => t.id === id && t.status === s && resolve()));
  const tick = () => new Promise((r) => setTimeout(r, 10));
  return { store, lab, ids, started, finish, asks, statusIs, tick };
}

test("runs up to maxParallel tickets at once; finishing one starts the next", async () => {
  const { lab, ids, started, asks, finish, statusIs, tick, store } = pool(3, 4);
  for (const id of ids) lab.enqueue(id, "p");
  await tick();
  assert.deepEqual(started, ["t-1", "t-2", "t-3"]);
  assert.equal(store.getTicket("t-4")!.status, "queued");

  const done = statusIs("t-2", "done");
  asks.get("t-2")!();
  await tick();
  finish.get("t-2")!();
  await done;
  await tick();
  assert.deepEqual(started, ["t-1", "t-2", "t-3", "t-4"]);
});

test("a run waiting for your answer frees its slot", async () => {
  const { lab, started, asks, statusIs, tick, store } = pool(1, 0);
  for (const id of ["t-ask", "t-2"]) {
    createTicket(store, { id, repo: "/tmp/repo", baseBranch: "main", prUrl: null, title: id, prompt: "p", models: MODELS, status: "queued", phase: "build", branch: `agent/${id}`, worktree: `/tmp/wt/${id}`, sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 });
    lab.enqueue(id, "p");
  }
  await tick();
  assert.deepEqual(started, ["t-ask"]);
  const needs = statusIs("t-ask", "needs_input");
  asks.get("t-ask")!();
  await needs;
  await tick();
  assert.deepEqual(started, ["t-ask", "t-2"]);
});

test("cancel stops only its own ticket", async () => {
  const { lab, ids, asks, finish, statusIs, tick, store } = pool(2, 2);
  for (const id of ids) lab.enqueue(id, "p");
  await tick();
  const cancelled = statusIs("t-1", "cancelled");
  assert.ok(lab.cancel("t-1"));
  asks.get("t-1")!();
  await tick();
  finish.get("t-1")!();
  await cancelled;
  assert.equal(store.getTicket("t-2")!.status, "running");
  const done = statusIs("t-2", "done");
  asks.get("t-2")!();
  await tick();
  finish.get("t-2")!();
  await done;
});

test("the agent's Bash: sandboxed in the build, test files read-only in a fix run, none in the plan", async () => {
  const { execFileSync } = await import("node:child_process");
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "lab-sandbox-")));
  const [repo, wt] = [path.join(tmp, "repo"), path.join(tmp, "wt")];
  fs.mkdirSync(path.join(repo, "test"), { recursive: true });
  fs.writeFileSync(path.join(repo, "math.js"), "");
  fs.writeFileSync(path.join(repo, "test", "math.test.js"), "");
  execFileSync("git", ["init", "-q"], { cwd: repo });
  execFileSync("git", ["add", "."], { cwd: repo });
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init"], { cwd: repo });
  execFileSync("git", ["worktree", "add", "-q", "-b", "agent/t-1", wt], { cwd: repo }); // a ticket's worktree, as the lab makes it
  fs.writeFileSync(path.join(wt, "test", "new.test.js"), ""); // the build's new test, not committed yet
  const [git, gitDir] = [path.join(repo, ".git"), path.join(repo, ".git", "worktrees", "wt")];

  const store = openStore(":memory:");
  const events = new EventEmitter();
  const calls: Options[] = [];
  const query: QueryFn = ({ options }) => (calls.push(options), (async function* () { yield result(0); })());
  const checkHome = "/data/check-home";
  const lab = makeLab({ store, events, query, agentSandbox: { allowedDomains: ["registry.npmjs.org"], env: { PATH: "" }, home: "/Users/me", checkHome } });
  createTicket(store, { id: "t-1", repo, baseBranch: "main", prUrl: null, title: "t", prompt: "p", models: MODELS, status: "queued", phase: "build", branch: "agent/t-1", worktree: wt, sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 });
  const settled = () => new Promise<void>((resolve) => events.on("ticket", (t: Ticket) => ["done", "failed", "plan_review"].includes(t.status) && resolve()));

  let s = settled();
  lab.enqueue("t-1", "p");
  await s;
  const build = calls[0].sandbox!;
  assert.equal(build.autoAllowBashIfSandboxed, true);
  assert.equal(build.allowUnsandboxedCommands, true, "a command that leaves the sandbox asks you");
  assert.deepEqual(build.network?.allowedDomains, ["registry.npmjs.org"]);
  assert.deepEqual(build.filesystem?.denyRead, ["/Users/me"]);
  assert.ok(build.filesystem?.allowRead?.includes(wt) && build.filesystem.allowRead.includes(git));
  // The agent commits in the sandbox (ticket #274: ~5 asks): its git dir, new objects and its own branch's ref.
  const mac = process.platform === "darwin"; // elsewhere a commit still asks: see commitPaths
  const commit = !mac ? [] : [gitDir, `${git}/objects`, `${git}/refs/heads/agent/t-1`, `${git}/refs/heads/agent/t-1.lock`, `${git}/logs/refs/heads/agent/t-1`, `${git}/packed-refs.lock`];
  // Gradle runs in the sandbox on the checks' caches, instead of leaving it for ~/.gradle (ticket #274: 22 asks).
  assert.deepEqual(build.filesystem?.allowWrite, [checkHome, ...commit]);
  // Never what decides what git runs or where its data is, HEAD, other branches, or existing history.
  const gitReadOnly = !mac ? [] : [`${gitDir}/HEAD`, `${gitDir}/commondir`, `${gitDir}/gitdir`, `${gitDir}/config.worktree`, `${git}/objects/info`, `${git}/objects/pack`];
  assert.deepEqual(build.filesystem?.denyWrite, [path.join(wt, ".git"), ...gitReadOnly], "the worktree's .git file says where git runs: never writable");
  assert.deepEqual(commitPaths(wt, "agent/t-1", "linux"), { writable: [], readOnly: [] }, "bubblewrap can't grant one ref");
  for (const p of build.filesystem!.allowWrite!)
    for (const never of [`${git}/config`, `${git}/hooks`, `${git}/info`, `${git}/refs/heads/main`, `${git}/refs/heads/agent/t-2`, `${git}/packed-refs`])
      assert.ok(!isWithinPath(never, p), `${never} is writable through ${p}`);
  assert.ok(build.filesystem?.allowRead?.includes(checkHome));
  assert.equal(calls[0].env?.GRADLE_USER_HOME, path.join(checkHome, ".gradle"));
  assert.equal(calls[0].env?.JDK_JAVA_OPTIONS, `-Duser.home=${checkHome} -Djava.io.tmpdir=${path.join(checkHome, "tmp")} -Djava.awt.headless=true`, "headless: no test windows on your screen");
  assert.match(calls[0].env?.GRADLE_OPTS ?? "", /-Dorg\.gradle\.daemon=false .*kotlin\.compiler\.execution\.strategy=in-process/, "no daemon shared across tickets' sandboxes");
  assert.equal(calls[0].env?.PATH, process.env.PATH, "the rest of the lab's environment stays");

  s = settled();
  lab.enqueue("t-1", "fix", { resume: true, fix: true });
  await s;
  assert.deepEqual(calls[1].sandbox!.filesystem?.denyWrite?.toSorted(), [...[".git", "test/math.test.js", "test/new.test.js"].map((f) => path.join(wt, f)), ...gitReadOnly].toSorted());

  s = settled();
  lab.enqueue("t-1", "plan", { phase: "plan" });
  await s;
  assert.equal(calls[2].sandbox, undefined, "the plan has no Bash");
  assert.equal(calls[2].env?.GRADLE_USER_HOME, process.env.GRADLE_USER_HOME, "nor the build tools' env");
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("a sandboxed command the SDK's own check flagged (a sed with `\\]`) runs without asking; one that leaves the sandbox asks", { skip: process.platform === "win32" && "the SDK doesn't auto-allow sandboxed Bash on Windows" }, async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const wt = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "lab-sandbox-")));
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const decisions: unknown[] = [];
  const query: QueryFn = ({ options }) => (async function* () {
    const ask = (input: Record<string, unknown>) => options.canUseTool!("Bash", input, { signal: options.abortController!.signal, toolUseID: "t", decisionReason: "contains a backslash-escaped character" } as never);
    // Ticket t-mxkwetx2-e10f asked you for this one.
    decisions.push(await ask({ command: `sed -i 's/"Done"\\] as const/"In review"] as const/' src/core/statuses.ts` }));
    decisions.push(await ask({ command: "git fetch origin", dangerouslyDisableSandbox: true })); // still the safe-network rule
    decisions.push(await ask({ command: "curl example.com", dangerouslyDisableSandbox: true }));
    yield result(0);
  })();
  const lab = makeLab({ store, events, query, agentSandbox: { allowedDomains: [], env: { PATH: "" }, home: "/Users/me" } });
  createTicket(store, { id: "t-1", repo: wt, baseBranch: "main", prUrl: null, title: "t", prompt: "p", models: MODELS, status: "queued", phase: "build", branch: "agent/t-1", worktree: wt, sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 });
  const asked = new Promise<string>((resolve) => events.on("item", (i: { kind: string; id: string }) => i.kind === "request" && resolve(i.id)));
  lab.enqueue("t-1", "p");
  lab.answer(await asked, { allow: false });
  await new Promise<void>((resolve) => events.on("ticket", (t: Ticket) => ["done", "failed"].includes(t.status) && resolve()));
  assert.equal((decisions[0] as { behavior: string }).behavior, "allow");
  assert.equal((decisions[1] as { behavior: string }).behavior, "allow", "a safe network command runs outside without asking");
  assert.equal((decisions[2] as { behavior: string }).behavior, "deny", "leaving the sandbox still asks you");
  assert.equal(store.listItems("t-1").filter((i) => i.kind === "request").length, 1);
  fs.rmSync(wt, { recursive: true, force: true });
});

const isWithinPath = (p: string, root: string) => p === root || p.startsWith(root + "/");

test("proof: the agent's sandboxed Bash can't read the repo's .git/config (a remote URL can hold a token)", async () => {
  const { execFileSync } = await import("node:child_process");
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "lab-sandbox-")));
  const [repo, wt] = [path.join(tmp, "repo"), path.join(tmp, "wt")];
  fs.mkdirSync(repo);
  fs.writeFileSync(path.join(repo, "a.js"), "");
  execFileSync("git", ["init", "-q"], { cwd: repo });
  execFileSync("git", ["add", "."], { cwd: repo });
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init"], { cwd: repo });
  execFileSync("git", ["worktree", "add", "-q", "-b", "agent/t-1", wt], { cwd: repo });
  const config = path.join(repo, ".git", "config");
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const calls: Options[] = [];
  const query: QueryFn = ({ options }) => (calls.push(options), (async function* () { yield result(0); })());
  const lab = makeLab({ store, events, query, agentSandbox: { allowedDomains: [], env: { PATH: "" }, home: "/Users/me" } });
  createTicket(store, { id: "t-1", repo, baseBranch: "main", prUrl: null, title: "t", prompt: "p", models: MODELS, status: "queued", phase: "build", branch: "agent/t-1", worktree: wt, sessionId: null, checkCommand: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 });
  const settled = new Promise<void>((resolve) => events.on("ticket", (t: Ticket) => ["done", "failed"].includes(t.status) && resolve()));
  lab.enqueue("t-1", "p");
  await settled;
  const fsys = calls[0].sandbox!.filesystem!;
  const readable = fsys.allowRead!.some((p) => config === p || config.startsWith(p + "/"));
  const denied = (fsys.denyRead ?? []).some((p) => config === p || config.startsWith(p + "/")) && !readable;
  assert.ok(!readable || denied, `${config} is readable through ${fsys.allowRead!.filter((p) => config.startsWith(p + "/"))}`);
  fs.rmSync(tmp, { recursive: true, force: true });
});
