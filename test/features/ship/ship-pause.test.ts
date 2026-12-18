import type { FeatureFactory } from "../../../src/core/feature.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openStore, type Item } from "../../../src/core/store.ts";
import { ARTIFACTS_ROOT } from "../../../src/features/artifacts/artifacts.ts";
import { issues } from "../../../src/features/issues/index.ts";
import { shipping } from "../../../src/features/ship/index.ts";
import { decisions, fileStats } from "../../../src/features/ship/ship.ts";
import { type Gh, githubOrigin } from "../../../src/core/git.ts";
import { branchOf } from "../../../src/features/tickets/repos.ts";
import { createTicket, makeLab, MODELS, result, type TestTicket } from "../../lab.ts";
import { createWorktree, reviewDiff } from "../../../src/core/worktree.ts";
import type { QueryFn } from "../../../src/core/runner.ts";
import { ciCounts, type Check, type Comment } from "../../../src/features/ship/watch.ts";

const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { cwd, encoding: "utf8", stdio: "pipe" }).trim();
const tmp = () => fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-ship-")));
const write = (dir: string, file: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};

/**
 * A repo whose origin reads as GitHub, while pushes land in a local bare repo (insteadOf rewrites the URL). A
 * hooks folder that the repo tracks, like .githooks: once the agent edits it, its files would be the hooks.
 */
function setup(opts: { github?: boolean; issue?: number; query?: QueryFn; maxPrRuns?: number; abortMerge?: (worktree: string) => void; more?: FeatureFactory[]; maxTicketUsd?: number; costUsd?: number; ciWatchMin?: number } = {}) {
  const root = tmp();
  const bare = path.join(root, "github.git");
  git(root, "init", "-q", "--bare", "-b", "main", bare);
  const repo = path.join(root, "repo");
  fs.mkdirSync(repo);
  git(repo, "init", "-q", "-b", "main");
  write(repo, "math.js", "export const add = (a, b) => a - b;\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "init");
  if (opts.github !== false) {
    git(repo, "remote", "add", "origin", "https://github.com/octo/repo.git");
    git(repo, "config", `url.${bare}.insteadOf`, "https://github.com/octo/repo.git");
    git(repo, "push", "-q", "origin", "main");
  }
  git(repo, "config", "core.hooksPath", ".githooks");
  const marker = path.join(root, "hook-ran");
  const { branch, worktree } = createWorktree(repo, path.join(root, "wts"), "t-1", "Fix add");
  for (const hook of ["pre-commit", "post-commit", "pre-push", "post-merge"]) {
    write(worktree, `.githooks/${hook}`, `#!/bin/sh\necho ${hook} >> "${marker}"\n`);
    fs.chmodSync(path.join(worktree, ".githooks", hook), 0o755);
  }
  const store = openStore(":memory:");
  const ticket: TestTicket = { statusSince: 0,
    id: "t-1", repo, baseBranch: branchOf(repo, "HEAD"), prUrl: null, title: "Fix add", prompt: "add() subtracts.", models: MODELS,
    status: "done", phase: "build", branch, worktree, sessionId: "s", checkCommand: "", costUsd: opts.costUsd ?? 0, priorCostUsd: 0, createdAt: 0,
  };
  createTicket(store, ticket);
  const items: Pick<Item, "kind" | "text" | "meta">[] = [];
  const calls: string[][] = [];
  // GitHub, as far as the lab reads it: the PR (its head is what was pushed to the bare repo), line comments, logs.
  const pr = { state: "OPEN", isDraft: false, mergeable: "MERGEABLE", mergeStateStatus: "CLEAN", baseRefName: "main", statusCheckRollup: [] as Check[], comments: [] as Comment[], reviews: [] as Comment[] };
  const lines: Comment[] = [];
  let mergeFails = "";
  let readyFails = "";
  let clock = 0;
  /** The CI of commits on GitHub (REST shape), the parent each has, and where each branch points. */
  const commits: Record<string, { runs: any[]; statuses: any[]; parent?: string }> = {};
  const heads: Record<string, string> = {};
  const opened: { repo: string; title: string; prompt: string; body: Record<string, unknown>; status: string; phase: string }[] = [];
  const gh: Gh = async (args) => {
    calls.push(args);
    if (args[0] === "issue" || args[0] === "label") return "";
    if (args[0] === "pr" && args[1] === "create") return "Creating pull request…\nhttps://github.com/octo/repo/pull/7\n";
    if (args[0] === "pr" && args[1] === "view") return JSON.stringify({ ...pr, mergeCommit: { oid: "m1" }, headRefOid: git(bare, "rev-parse", `refs/heads/${branch}`) });
    if (args[0] === "pr" && args[1] === "ready") {
      if (readyFails) throw Object.assign(new Error("gh failed"), { stderr: readyFails });
      return "";
    }
    if (args[0] === "api" && /\/commits\/[^/]+\/check-runs\?/.test(args[1])) return JSON.stringify({ check_runs: commits[args[1].split("/commits/")[1].split("/")[0]]?.runs ?? [] });
    if (args[0] === "api" && /\/commits\/[^/]+\/status\?/.test(args[1])) return JSON.stringify({ statuses: commits[args[1].split("/commits/")[1].split("/")[0]]?.statuses ?? [] });
    if (args[0] === "api" && /\/commits\/[^/?]+$/.test(args[1])) {
      const ref = args[1].split("/commits/")[1];
      const sha = heads[ref] ?? ref;
      return JSON.stringify({ sha, parents: commits[sha]?.parent ? [{ sha: commits[sha].parent }] : [] });
    }
    if (args[0] === "api" && args[1].endsWith("/check-runs/33")) return JSON.stringify({ output: { title: "1 new alert including 1 high severity security vulnerability", summary: "### New alerts in code changed by this pull request" } });
    if (args[0] === "api" && args[1].endsWith("/check-runs/33/annotations"))
      return JSON.stringify([{ path: "src/report.js", start_line: 64, annotation_level: "failure", title: "Incomplete string escaping or encoding", message: "This does not escape backslash characters in the input." }]);
    if (args[0] === "api") return JSON.stringify(lines);
    if (args[0] === "run") return "Run npm test\n  not ok 1 - add\n  Error: expected 5, got -1\n";
    if (args[0] === "pr" && args[1] === "merge") {
      if (mergeFails) throw Object.assign(new Error("gh failed"), { stderr: mergeFails });
      pr.state = "MERGED";
      return "";
    }
    throw new Error(`unexpected gh ${args.join(" ")}`);
  };
  const events = new EventEmitter();
  events.on("item", (it: Item) => items.push(it));
  const lab = makeLab({ store, events, query: opts.query, maxTicketUsd: opts.maxTicketUsd, more: [
    shipping({ gh, diff: (t) => reviewDiff(t.repo, t.worktree, "HEAD", undefined, [ARTIFACTS_ROOT]), pollMin: 0, maxPrRuns: opts.maxPrRuns, abortMerge: opts.abortMerge, ciWatchMin: opts.ciWatchMin, now: () => clock,
      open: (x) => {
        opened.push(x);
        const id = `t-fail-${opened.length}`;
        createTicket(store, { id, repo: x.repo, title: x.title, prompt: x.prompt, models: MODELS, status: x.status, phase: x.phase as "build", branch: "", worktree: x.repo, sessionId: null, checkCommand: "", costUsd: 0, priorCostUsd: 0, createdAt: 0 } as TestTicket);
        return store.getTicket(id)!;
      } }),
    ...(opts.issue ? [issues({ gh, allowed: () => true })] : []),
    ...(opts.more ?? []),
  ] });
  if (opts.issue) lab.created(store.getTicket("t-1")!, { baseBranch: ticket.baseBranch!, body: { issue: opts.issue } });
  type Shipper = { hold: (id: string, on: boolean) => Promise<void>; ciOf: (id: string) => { checks: unknown[]; readAt: number; draft: boolean } | null; afterDone: (id: string) => void; ship: (id: string) => Promise<void>; poll: () => Promise<void> };
  const shipper = lab.feature<Shipper>("ship")!;
  const settled = async () => {
    for (let i = 0; i < 100 && store.getTicket("t-1")!.status === "shipping"; i++) await new Promise((r) => setTimeout(r, 20));
  };
  /** Until the ticket rests (an agent run, checks, ship): the ticket's status then. */
  const rested = async () => {
    for (let i = 0; i < 200 && !["pr_open", "pr_needs_you", "ship_failed", "failed", "merged"].includes(store.getTicket("t-1")!.status); i++) await new Promise((r) => setTimeout(r, 20));
    return store.getTicket("t-1")!.status;
  };
  /** main moves on GitHub: a commit pushed from your checkout. */
  const mainMoves = (file: string, text: string) => {
    write(repo, file, text);
    git(repo, "add", "-A");
    git(repo, "commit", "-qm", `main: ${file}`);
    git(repo, "push", "-q", "origin", "main");
  };
  return {
    root, bare, repo, worktree, branch, marker, store, lab, items, calls, shipper, settled, rested, pr, lines, mainMoves, commits, heads, opened,
    tick: (ms: number) => (clock += ms),
    setPrState: (s: string) => (pr.state = s), failMerge: (why: string) => (mergeFails = why), failReady: (why: string) => (readyFails = why),
  };
}

function agent(act: (cwd: string) => void = () => {}) {
  const prompts: string[] = [];
  const query: QueryFn = ({ prompt, options }) => (async function* () {
    prompts.push(prompt);
    act(options.cwd!);
    yield result(0.01);
  })();
  return { prompts, query };
}

/** A ticket whose PR is open, with its change pushed. */
async function opened(opts: Parameters<typeof setup>[0] = {}) {
  const s = setup(opts);
  write(s.worktree, "math.js", "export const add = (a, b) => a + b; // the ticket\n");
  s.shipper.afterDone("t-1");
  await s.settled();
  assert.equal(s.store.getTicket("t-1")!.status, "pr_open");
  return s;
}
const runs = (s: ReturnType<typeof setup>) => s.items.filter((i) => i.kind === "ship" && i.meta.run).length;
const merges = (s: ReturnType<typeof setup>) => s.calls.filter((c) => c[0] === "pr" && c[1] === "merge");
const PASSED: Check = { __typename: "CheckRun", name: "ubuntu", status: "COMPLETED", conclusion: "SUCCESS" };
const run = (name: string, conclusion: string | null, extra: Record<string, unknown> = {}) => ({ name, status: conclusion ? "completed" : "in_progress", conclusion, details_url: `https://github.com/octo/repo/actions/runs/9/job/${name === "test (windows)" ? 77 : 78}`, ...extra });
const noteOf = (s: ReturnType<typeof setup>, outcome: string) => s.items.filter((i) => i.kind === "ship" && i.meta.watch === "base-ci" && i.meta.outcome === outcome);
const watchRows = (s: ReturnType<typeof setup>) => s.store.db.prepare("SELECT * FROM ship_base_watch").all() as Record<string, any>[];
/** The lab merges the PR (all green); the merge commit is m1, its parent p0. */
async function labMerged(opts: Parameters<typeof setup>[0] = {}) {
  const s = await opened(opts);
  s.pr.statusCheckRollup = [PASSED];
  s.commits.p0 = { runs: [run("test (windows)", "success"), run("test (linux)", "success")], statuses: [] };
  s.commits.m1 = { runs: [], statuses: [], parent: "p0" };
  await s.shipper.poll();
  assert.equal(s.store.getTicket("t-1")!.status, "merged");
  return s;
}

/** An open failure ticket for a base branch, as an earlier lab merge left it. */
function redBase(s: ReturnType<typeof setup>, opts: { base?: string; repo?: string; sha?: string } = {}) {
  const repo = opts.repo ?? s.store.getTicket("t-1")!.repo;
  createTicket(s.store, { id: "t-red", repo, title: "CI failed", prompt: "p", models: MODELS, status: "base_red", phase: "build", branch: "", worktree: repo, sessionId: null, checkCommand: "", costUsd: 0, priorCostUsd: 0, createdAt: 0 } as TestTicket);
  s.store.db.prepare("INSERT INTO ship_base_watch (ticket_id, repo, base, pr_url, merged_at, merge_sha, state, failure_ticket) VALUES ('t-old', ?, ?, 'https://github.com/octo/repo/pull/1', 0, ?, 'failed', 't-red')")
    .run(repo, opts.base ?? "main", opts.sha ?? "m0");
}
const pausedNotes = (s: ReturnType<typeof setup>) => s.items.filter((i) => i.kind === "ship" && i.meta.watch === "paused");
test("a paused PR still gets a review-comment run", async () => {
  const a = agent();
  const s = await opened({ query: a.query });
  redBase(s);
  s.pr.statusCheckRollup = [PASSED];
  s.lines.push({ id: 1, user: { login: "octo" }, author_association: "OWNER", body: "Rename it" });
  await s.shipper.poll();
  assert.equal(await s.rested(), "pr_open");
  assert.equal(a.prompts.length, 1);
  assert.match(a.prompts[0], /Rename it/);
  assert.equal(merges(s).length, 0);
  assert.equal(pausedNotes(s).length, 0, "the comment run came before the pause");
});

test("a watch that gave up starts no pause: no failed row, no ticket, no pause note", async () => {
  const s = await labMerged();
  s.tick(121 * 60_000);
  await s.shipper.poll();
  assert.equal(watchRows(s)[0].state, "gave_up");
  assert.equal((s.store.db.prepare("SELECT COUNT(*) AS n FROM ship_base_watch WHERE state = 'failed'").get() as { n: number }).n, 0);
  assert.equal(s.opened.length, 0);
  assert.equal(s.items.filter((i) => i.meta.watch === "paused").length, 0);
});

test("an older merge passing neither ends a failed merge's pause nor clears a row still watched", async () => {
  const s = await labMerged();
  const repo = s.store.getTicket("t-1")!.repo;
  redBase(s); // an earlier failed, uncleared row for the same branch
  s.store.db.prepare("INSERT INTO ship_base_watch (ticket_id, repo, base, pr_url, merged_at, merge_sha, state) VALUES ('t-b', ?, 'main', 'u', 0, 'm2', 'watching')").run(repo);
  s.commits.m1.runs = [run("test (linux)", "success")];
  await s.shipper.poll();
  const cleared = (id: string) => (s.store.db.prepare("SELECT cleared_at FROM ship_base_watch WHERE ticket_id = ?").get(id) as { cleared_at: number | null }).cleared_at;
  assert.equal(watchRows(s).find((r) => r.ticket_id === "t-1")!.state, "passed");
  assert.equal(cleared("t-old"), null, "an older commit passing can't end a failure's pause");
  assert.equal(cleared("t-b"), null, "a watched row isn't stamped, so its later failure still pauses");
});
