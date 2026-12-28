import { execFileSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import { once } from "node:events";
import os from "node:os";
import path from "node:path";
import { startServer } from "../../../src/app.ts";
import { claude, type QueryFn } from "../../../src/agents/claude/index.ts";
import { openStore } from "../../../src/core/store.ts";
import { createWorktree } from "../../../src/core/worktree.ts";
import { until } from "../../lab.ts";
import { SETUP_PROMPT, SETUP_TITLE } from "../../../src/features/tickets/setup.ts";

test("a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-moved-")));
  const roots = path.join(dir, "repos");
  const old = path.join(roots, "old");
  const renamed = path.join(roots, "new");
  fs.mkdirSync(old, { recursive: true });
  const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();
  git(old, "init", "-q");
  git(old, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first");
  const wt = createWorktree(old, path.join(dir, "worktrees"), "t-1", "Old ticket");
  const env = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: roots, PORT: "", PR_POLL_MIN: "60" };
  fs.mkdirSync(env.DATA_DIR);
  const store = openStore(path.join(env.DATA_DIR, "lab.db"));
  const model = { tier: "strong", effort: "high", model: "m" };
  store.createTicket({ id: "t-1", repo: old, title: "Old ticket", prompt: "x", models: { build: model }, status: "merged", phase: "build", ...wt, sessionId: null, costUsd: 0, priorCostUsd: 0, createdAt: Date.now() } as never);
  store.db.close();
  fs.renameSync(old, renamed);

  const { server, call } = await serve(env);
  try {
    assert.deepEqual((await (await call("GET", "/api/tickets")).json()).missingRepos, [old]);
    // A folder that is still there is not moved: that would take tickets off a repo that exists.
    assert.equal((await call("POST", "/api/repos/moved", { from: renamed, to: renamed })).status, 409);
    const moved = await call("POST", "/api/repos/moved", { from: old, to: renamed });
    assert.deepEqual(await moved.json(), { moved: 1, repaired: true });
    const after = await (await call("GET", "/api/tickets")).json();
    assert.deepEqual(after.missingRepos, []);
    assert.equal(after.tickets[0].repo, renamed);
    assert.equal(path.resolve(git(wt.worktree, "rev-parse", "--git-common-dir")), path.join(renamed, ".git")); // the worktree works again
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test("the server answers while git is slow: creating a ticket doesn't hold up other requests", async () => {
  // In Git for Windows' sh a backslash escapes, so the hook and hooksPath get forward slashes.
  const sh = (p: string) => p.replaceAll("\\", "/");
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-slowgit-")));
  const repo = path.join(dir, "repos", "big");
  fs.mkdirSync(repo, { recursive: true });
  const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: "pipe" }).trim();
  git("init", "-q");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first");
  // A checkout that takes a second, as a big repo's worktree add does (re-roll: about 2 s).
  fs.mkdirSync(path.join(dir, "hooks"));
  fs.writeFileSync(path.join(dir, "hooks", "post-checkout"), `#!/bin/sh\ntouch '${sh(path.join(dir, "checkout-started"))}'\nsleep 1\n`, { mode: 0o755 });
  git("config", "core.hooksPath", sh(path.join(dir, "hooks")));
  const env = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: path.join(dir, "repos"), PORT: "", PR_POLL_MIN: "60" };
  fs.mkdirSync(env.DATA_DIR);
  const { server, call } = await serve(env);
  try {
    const started = Date.now();
    const order: string[] = [];
    const create = call("POST", "/api/tickets", { repo, prompt: "Fix add" }).then((r) => (order.push("created"), r));
    // Asked once the checkout runs: a blocked server answers it only after the ticket is made.
    await until(() => fs.existsSync(path.join(dir, "checkout-started")), "the checkout to start");
    const list = call("GET", "/api/tickets").then((r) => (order.push("listed"), r));
    assert.equal((await list).status, 200);
    assert.equal((await create).status, 201);
    assert.ok(Date.now() - started >= 1000, "the checkout took its second");
    assert.deepEqual(order, ["listed", "created"], "the list came back while git ran");
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test("sync git chains block the event loop when each git call is slow (a loaded CI runner)", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-slowspawn-")));
  const repo = path.join(dir, "repos", "big");
  fs.mkdirSync(repo, { recursive: true });
  const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: "pipe" }).trim();
  git("init", "-q");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first");
  // Every git call takes 60 ms more, as a spawn does on a busy 2-core runner (run 51312171725 stalled 2277 ms).
  const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
  fs.mkdirSync(path.join(dir, "bin"));
  fs.writeFileSync(path.join(dir, "bin", "git"), `#!/bin/sh\nsleep 0.06\nexec ${real} "$@"\n`, { mode: 0o755 });
  const env = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: path.join(dir, "repos"), PORT: "", PR_POLL_MIN: "60" };
  fs.mkdirSync(env.DATA_DIR);
  const { server, call } = await serve(env);
  const pathWas = process.env.PATH;
  process.env.PATH = `${path.join(dir, "bin")}${path.delimiter}${pathWas}`;
  try {
    let last = Date.now();
    let stalled = 0;
    const tick = setInterval(() => ((stalled = Math.max(stalled, Date.now() - last)), (last = Date.now())), 5);
    assert.equal((await call("POST", "/api/tickets", { repo, prompt: "Fix add" })).status, 201);
    clearInterval(tick);
    // Async git would leave the loop free between calls: no gap near one call's 60 ms times the chain's length.
    assert.ok(stalled < 300, `the server stalled ${stalled} ms: a chain of sync git calls (audit commit, baseCommit, context) ran back to back`);
  } finally {
    process.env.PATH = pathWas;
    server.close();
    server.closeAllConnections();
  }
});

/** The real server on a free port, with a fake agent (`query`, default: one that says nothing), and a caller. */
async function serve(env: Record<string, string>, query: QueryFn = (() => (async function* () {})()) as unknown as QueryFn) {
  const free = net.createServer().listen(0, "127.0.0.1");
  await once(free, "listening");
  env.PORT = String((free.address() as net.AddressInfo).port);
  await new Promise((done) => free.close(done));
  const log = console.log;
  console.log = () => {};
  const { server, token } = await startServer({ env, agent: claude(query), gh: async () => "", runCheck: async () => ({ exitCode: 0, output: "", timedOut: false, durationMs: 0 }) }).finally(() => (console.log = log));
  const call = (method: string, url: string, body?: unknown) =>
    fetch(`http://127.0.0.1:${env.PORT}${url}`, { method, headers: { "X-SDLCopilot-Token": token!, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { server, call, token: token! };
}

test("a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-base-")));
  const repo = path.join(dir, "repos", "game");
  fs.mkdirSync(repo, { recursive: true });
  const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8", stdio: "pipe" }).trim();
  git(repo, "init", "-q", "-b", "main");
  // The move rebases, which commits: with no identity of its own it needs yours, and the check sandbox's HOME has none (2096).
  git(repo, "config", "user.name", "t");
  git(repo, "config", "user.email", "t@t");
  git(repo, "commit", "-q", "--allow-empty", "-m", "first");
  git(repo, "checkout", "-q", "-b", "kotlin");
  fs.writeFileSync(path.join(repo, "Story.kt"), "class Story\n");
  git(repo, "add", "Story.kt");
  git(repo, "commit", "-q", "-m", "kotlin");
  git(repo, "checkout", "-q", "main");
  const kotlin = git(repo, "rev-parse", "kotlin");
  const env: Record<string, string> = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: path.join(dir, "repos"), PORT: "", PR_POLL_MIN: "60" };
  fs.mkdirSync(env.DATA_DIR);
  const store = openStore(path.join(env.DATA_DIR, "lab.db"));
  const model = { tier: "strong", effort: "high", model: "m" };
  const ticket = (id: string, status: string) => {
    const wt = createWorktree(repo, path.join(dir, "worktrees"), id, `Ticket ${id}`);
    store.createTicket({ id, repo, title: `Ticket ${id}`, prompt: "x", models: { plan: model, build: model }, status, phase: status === "plan_review" ? "plan" : "build", ...wt, sessionId: "s-1", costUsd: 0, priorCostUsd: 0, createdAt: Date.now() } as never);
    store.saveItem({ id: `p-${id}`, ticketId: id, kind: "plan", text: "## Blocked\n\nNo Kotlin here.", meta: { state: "pending", blocker: "No Kotlin here." }, ts: 1 });
    return wt;
  };
  const wt = ticket("t-1", "plan_review");
  fs.mkdirSync(path.join(wt.worktree, "docs", "agentic"), { recursive: true });
  fs.writeFileSync(path.join(wt.worktree, "docs", "agentic", "intent.md"), "# Intent\n");
  git(wt.worktree, "add", "-A");
  git(wt.worktree, "commit", "-q", "-m", "sdlcopilot: ticket created");
  ticket("t-2", "done");
  store.db.close();

  const prompts: string[] = [];
  const query = ((o: { prompt: string }) => (prompts.push(o.prompt), (async function* () {})())) as unknown as QueryFn;
  const { server, call } = await serve(env, query);
  try {
    assert.equal((await call("POST", "/api/tickets/t-1/plan", { approve: true })).status, 409, "a blocked plan can't be approved");
    assert.equal((await call("POST", "/api/tickets/t-1/base", { branch: "nope" })).status, 400, "a branch that isn't there");
    assert.equal((await call("POST", "/api/tickets/t-2/base", { branch: "kotlin" })).status, 409, "built already: it stays where it is");
    assert.equal((await call("POST", "/api/tickets/t-1/base", { branch: "kotlin" })).status, 202);

    assert.equal(git(wt.worktree, "rev-parse", "HEAD~1"), kotlin, "the ticket's own commit now sits on kotlin");
    assert.equal(git(wt.worktree, "log", "-1", "--format=%s"), "sdlcopilot: ticket created");
    assert.ok(fs.existsSync(path.join(wt.worktree, "Story.kt")), "the code it needs is there");
    const detail = await (await call("GET", "/api/tickets/t-1")).json();
    assert.equal(detail.ticket.baseBranch, "kotlin", "its pull request targets kotlin");
    assert.ok(detail.items.some((i: { kind: string; text: string }) => i.kind === "setup" && /start from kotlin/.test(i.text)));
    assert.equal(detail.items.find((i: { kind: string }) => i.kind === "plan").meta.state, "changes_requested");
    await until(() => prompts.length > 0, "the plan run");
    assert.match(prompts[0] ?? "", /now starts from kotlin[\s\S]*write the plan again/, "planned again, on the new branch");
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test("a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-start-")));
  const upstream = path.join(dir, "upstream"); // stands in for GitHub
  const repo = path.join(dir, "repos", "game");
  fs.mkdirSync(upstream, { recursive: true });
  const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8", stdio: "pipe" }).trim();
  git(upstream, "init", "-q", "-b", "main");
  git(upstream, "commit", "-q", "--allow-empty", "-m", "first");
  git(dir, "clone", "-q", upstream, repo);
  git(repo, "checkout", "-q", "-b", "creation-look"); // re-roll's checkout, 1527 commits behind
  fs.mkdirSync(path.join(upstream, "kotlin"));
  fs.writeFileSync(path.join(upstream, "kotlin", "Story.kt"), "class Story\n");
  git(upstream, "add", "-A");
  git(upstream, "commit", "-q", "-m", "kotlin");
  const env: Record<string, string> = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: path.join(dir, "repos"), PORT: "", PR_POLL_MIN: "60" };
  fs.mkdirSync(env.DATA_DIR);

  const { server, call } = await serve(env);
  try {
    const res = await call("POST", "/api/tickets", { repo, prompt: "Port the story tool to Kotlin" });
    assert.equal(res.status, 201, await res.clone().text());
    const { id } = await res.json();
    const detail = await (await call("GET", `/api/tickets/${id}`)).json();
    assert.equal(detail.ticket.baseBranch, "main", "its pull request targets main, not creation-look");
    assert.ok(fs.existsSync(path.join(detail.ticket.worktree, "kotlin", "Story.kt")), "fetched first: main's newest code is there");
    assert.equal(git(repo, "branch", "--show-current"), "creation-look", "your checkout is left as it was");
    const setup = detail.items.filter((i: { kind: string }) => i.kind === "setup").map((i: { text: string }) => i.text);
    assert.match(setup[0] ?? "", /Started from origin\/main, fetched just now: your checkout is on creation-look/);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test("a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-setup-")));
  const repo = path.join(dir, "repos", "rusty");
  fs.mkdirSync(repo, { recursive: true });
  execFileSync("git", ["init", "-q"], { cwd: repo });
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first"], { cwd: repo });
  const env = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: path.join(dir, "repos"), PORT: "", PR_POLL_MIN: "60" };
  fs.mkdirSync(env.DATA_DIR);
  const { server, call } = await serve(env);
  try {
    const res = await call("POST", "/api/tickets", { repo, setup: true });
    assert.equal(res.status, 201);
    const t = await res.json();
    assert.equal(t.title, SETUP_TITLE);
    assert.equal(t.prompt, SETUP_PROMPT);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test("after GitHub's default branch is renamed, a new ticket starts from the new default branch", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-rename-")));
  const upstream = path.join(dir, "upstream"); // stands in for GitHub
  const repo = path.join(dir, "repos", "game");
  fs.mkdirSync(upstream, { recursive: true });
  const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8", stdio: "pipe" }).trim();
  git(upstream, "init", "-q", "-b", "main");
  git(upstream, "commit", "-q", "--allow-empty", "-m", "first");
  git(dir, "clone", "-q", upstream, repo);
  git(repo, "checkout", "-q", "-b", "feature"); // not on the default branch: the lab starts from origin's
  git(upstream, "branch", "-m", "main", "trunk"); // the default branch is renamed on GitHub
  fs.writeFileSync(path.join(upstream, "New.kt"), "class New\n");
  git(upstream, "add", "-A");
  git(upstream, "commit", "-q", "-m", "on trunk");
  const env: Record<string, string> = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: path.join(dir, "repos"), PORT: "", PR_POLL_MIN: "60" };
  fs.mkdirSync(env.DATA_DIR);
  const { server, call } = await serve(env);
  try {
    const res = await call("POST", "/api/tickets", { repo, prompt: "Add a thing" });
    assert.equal(res.status, 201, await res.clone().text());
    const { id } = await res.json();
    const detail = await (await call("GET", `/api/tickets/${id}`)).json();
    assert.equal(detail.ticket.baseBranch, "trunk", "origin/HEAD still names the old main");
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test("a new ticket's Planner decides: on unless turned off, and on with Auto-approve", async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "sdlcopilot-decides-")));
  const repo = path.join(dir, "repos", "big");
  fs.mkdirSync(repo, { recursive: true });
  const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: "pipe" }).trim();
  git("init", "-q");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first");
  const env = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: path.join(dir, "repos"), PORT: "", PR_POLL_MIN: "60" };
  fs.mkdirSync(env.DATA_DIR);
  const { server, call } = await serve(env);
  try {
    const asks = async (extra: Record<string, unknown>) => {
      const res = await call("POST", "/api/tickets", { repo, prompt: "Fix add", ...extra });
      assert.equal(res.status, 201);
      return (await res.json()).plannerAsks;
    };
    assert.equal(await asks({}), false, "no field (the API): the planner decides");
    assert.equal(await asks({ issue: 12 }), false, "the body an issue auto-start sends");
    assert.equal(await asks({ plannerDecides: false }), true, "turned off in the dialog");
    assert.equal(await asks({ plannerDecides: false, autoApprove: true }), false, "Auto-approve asks nobody");
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

/** A lab with one ticket of a given status in a repo of its own, as a restart finds it. */
function restingTicket(prefix: string, status: string, extra: Record<string, string> = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
  const repo = path.join(dir, "repos", "app");
  fs.mkdirSync(repo, { recursive: true });
  execFileSync("git", ["init", "-q"], { cwd: repo });
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "first"], { cwd: repo });
  const env: Record<string, string> = { DATA_DIR: path.join(dir, "data"), REPO_ROOTS: path.join(dir, "repos"), PORT: "", PR_POLL_MIN: "60", ...extra };
  fs.mkdirSync(env.DATA_DIR);
  const store = openStore(path.join(env.DATA_DIR, "lab.db"));
  const wt = createWorktree(repo, path.join(dir, "worktrees"), "t-1", "Ticket");
  const model = { tier: "balanced", effort: "medium", model: "m" };
  store.createTicket({ id: "t-1", repo, title: "Ticket", prompt: "x", models: { build: model }, status, phase: "build", ...wt, sessionId: "s-1", costUsd: 2, priorCostUsd: 0, createdAt: Date.now() } as never);
  store.db.close();
  return env;
}

test("proof: two follow-ups sent at once start one run, not two", async () => {
  const env = restingTicket("sdlcopilot-twice-", "failed");
  const prompts: string[] = [];
  const query = ((o: { prompt: string }) => (prompts.push(o.prompt), (async function* () {})())) as unknown as QueryFn;
  const { server, token } = await serve(env, query);
  try {
    // Both requests' headers first, their bodies a moment later: as two quick clicks on a slow link arrive.
    const post = (prompt: string) => {
      const body = JSON.stringify({ prompt });
      const req = http.request({ host: "127.0.0.1", port: Number(env.PORT), method: "POST", path: "/api/tickets/t-1/messages", headers: { "X-SDLCopilot-Token": token, "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) } });
      req.flushHeaders();
      const status = new Promise<number>((resolve, reject) => req.on("response", (res) => (res.resume(), resolve(res.statusCode!))).on("error", reject));
      return { send: () => req.end(body), status };
    };
    const a = post("first");
    const b = post("second");
    await new Promise((r) => setTimeout(r, 100));
    a.send();
    b.send();
    const statuses = (await Promise.all([a.status, b.status])).sort();
    await until(() => prompts.length > 0, "run started for the accepted follow-up (no run started)");
    // Then give a second run 300 ms to show (a negative wait, so it has to be a time).
    for (let i = 0; i < 30 && prompts.length < 2; i++) await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(statuses, [202, 409], `answers ${statuses}; runs started: ${prompts.length}`);
    assert.equal(prompts.length, 1);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test("proof: Continue on a ticket at its cost cap still works after a restart", async () => {
  const env = restingTicket("sdlcopilot-cap-", "cost_cap", { MAX_TICKET_USD: "1" });
  const { server, call } = await serve(env);
  try {
    const res = await call("POST", "/api/tickets/t-1/continue");
    assert.equal(res.status, 202, await res.clone().text());
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
