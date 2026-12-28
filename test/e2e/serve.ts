import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { startServer } from "../../src/app.ts";
import type { Gh } from "../../src/core/git.ts";
import { claude, type QueryFn } from "../../src/agents/claude/index.ts";
import { query as sdkQuery } from "@anthropic-ai/claude-agent-sdk";
import { createWorktree } from "../../src/core/worktree.ts";
import { startFakeModel } from "./fake-model.ts";

// The lab for the end-to-end tests: the real server and page, with a fake agent, a fake gh and checks that pass.
// With E2E_MODEL=1 only the model is fake: the real Agent SDK runs against fake-model.ts, and checks run in the
// real sandbox. One repo whose origin reads as GitHub (pushes land in a local bare repo), so tickets ship as pull
// requests. What gh was asked goes to gh-calls.jsonl, for the tests to read. Started by playwright.config.ts.

// Nothing here may reach your GitHub. The lab's gh is the fake below; this makes any real gh the agent might run
// (its Bash) fail its login instead of acting as you. Pushes go to the local bare repo (insteadOf, below).
Object.assign(process.env, { GH_TOKEN: "e2e-no-access", GITHUB_TOKEN: "e2e-no-access" });
fs.mkdirSync(process.env.E2E_DIR!, { recursive: true });
// The resolved path (macOS: /var is /private/var), as the lab stores a repo picked in the dialog: one repo, one path.
const dir = fs.realpathSync.native(process.env.E2E_DIR!);
const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=e2e", "-c", "user.email=e2e@example.invalid", ...args], { cwd, stdio: "pipe" });
// An hour ago, but never before today's midnight: the board's "Done this week" starts on Monday 00:00, so a run just
// after midnight on a Monday would date the seeded tickets into last week and hide them.
const seedTime = () => Math.max(Date.now() - 3_600_000, new Date().setHours(0, 0, 0, 0));
const repo = path.join(dir, "repos", "demo");
fs.mkdirSync(repo, { recursive: true });
git(dir, "init", "-q", "--bare", "-b", "main", "github.git");
git(repo, "init", "-q", "-b", "main");
fs.writeFileSync(path.join(repo, "math.js"), "export const add = (a, b) => a - b;\n");
// A JavaScript repo with a dependency (from a folder: no network), so each ticket installs it into its worktree.
fs.mkdirSync(path.join(repo, "dep"));
fs.writeFileSync(path.join(repo, "dep", "package.json"), '{"name":"dep","version":"1.0.0"}');
fs.writeFileSync(path.join(repo, "package.json"), '{"name":"demo","version":"1.0.0","type":"module","dependencies":{"dep":"file:dep"}}');
fs.writeFileSync(path.join(repo, ".gitignore"), "node_modules/\n");
execFileSync("npm", ["install", "--package-lock-only", "--offline", "--no-audit", "--no-fund"], { cwd: repo, stdio: "pipe", shell: process.platform === "win32" });
git(repo, "add", "-A");
git(repo, "commit", "-qm", "init");
git(repo, "remote", "add", "origin", "https://github.com/octo/demo.git");
git(repo, "config", `url.${path.join(dir, "github.git")}.insteadOf`, "https://github.com/octo/demo.git");
git(repo, "push", "-q", "origin", "main");
// A repo with no GitHub origin, for the tickets that merge locally (E2E_SEED).
const local = path.join(dir, "repos", "local");
if (process.env.E2E_SEED === "1") {
  fs.mkdirSync(local, { recursive: true });
  git(local, "init", "-q", "-b", "main");
  fs.writeFileSync(path.join(local, "math.js"), "export const add = (a, b) => a - b;\n");
  git(local, "add", "-A");
  git(local, "commit", "-qm", "init");
}

const result = (structured: unknown) => ({ type: "result", subtype: "success", result: "ok", structured_output: structured, total_cost_usd: 0.01, num_turns: 1, session_id: "e2e" });

/**
 * The agent: answers each phase by its output schema; the build fixes add(). Words in the request pick a test's path:
 * "[asks]" makes the spec ask two questions (and quote the answers, and the keyword, so the build sees it) and the build ask to run a command outside the sandbox; a follow-up "[also]" adds a file; a spec
 * revision (the feedback "Shorter, please") comes back shorter.
 */
const QUESTIONS = [
  { question: "Which operator?", header: "Operator", multiSelect: false, options: [{ label: "+", description: "add" }, { label: "-", description: "subtract" }] },
  { question: "Which files?", header: "Files", multiSelect: true, options: [{ label: "math.js", description: "" }, { label: "README.md", description: "" }, { label: "package.json", description: "" }] },
];

// E2E_DEMO=1 switches on the behaviours the demo recording needs (npm run demo). Unset, nothing here changes.
const demo = process.env.E2E_DEMO === "1";

const query: QueryFn = ({ prompt, options }) => (async function* () {
  const text = String(prompt);
  const props = (options.outputFormat as { schema?: { properties?: Record<string, unknown> } } | undefined)?.schema?.properties ?? {};
  const ask = (tool: string, input: Record<string, unknown>, toolUseID?: string) => options.canUseTool!(tool, input, { signal: options.abortController!.signal, toolUseID } as never);
  // What a plan login's CLI sends at the start of a run: the header's weekly figure.
  yield { type: "rate_limit_event", rate_limit_info: { status: "allowed", rateLimitType: "seven_day", unifiedWindows: { seven_day: { utilization: 0.19, resetsAt: Date.now() / 1000 + 3 * 86400 } } }, session_id: "s-e2e" } as never;
  if ("spec" in props) {
    if (text.includes("Shorter, please")) yield result({ spec: "## Problem\nadd() subtracts (revised)." }) as never;
    else if (text.includes("[asks]")) {
      const answer = await ask("AskUserQuestion", { questions: QUESTIONS });
      const answers = ((answer?.behavior === "allow" ? answer.updatedInput?.answers : undefined) ?? {}) as Record<string, string>;
      // The keyword stays in the spec: a spec-first build prompt holds only the spec and plan, so this is how the build knows to ask.
      yield result({ spec: `## Problem\nadd() subtracts. [asks]\n\n## Answers\nOperator: ${answers["Which operator?"] ?? "(none)"}\n\nFiles: ${answers["Which files?"] ?? "(none)"}\n\n## Acceptance criteria\nAC1: add(2, 3) is 5.` }) as never;
    } else {
      // A long spec (as real ones are) unless it was sent back: the revision is short.
      const long = Array.from({ length: 40 }, (_, i) => `AC${i + 2}: add(${i}, 1) is ${i + 1}.`).join("\n\n");
      yield result({ spec: `## Problem\nadd() subtracts.\n\n## Acceptance criteria\nAC1: add(2, 3) is 5.\n\n${long}` }) as never;
    }
  } else if ("links" in props) {
    // Suggested dependencies: one that closes a loop, as #6 already waits on #5.
    yield result({ links: [{ issue: "octo/demo#5", blockedBy: "octo/demo#6", reason: "The docs describe the fixed add()." }] }) as never;
  } else if ("written" in props) {
    yield result({ written: [] }) as never;
  } else if ("plan" in props) yield result({ plan: "## Steps\n1. Use + in add().\n\n## Decided without you\n\n- Kept add() in math.js.", checkCommand: "" }) as never;
  else if ("findings" in props) {
    // One row per acceptance criterion in the spec it was given: a skipped one would block (09d).
    const criteria = [...new Set(text.match(/\bAC\d+\b/g) ?? [])].map((id) => ({ id, status: "met", evidence: "math.js" }));
    yield result({ summary: "Matches the plan.", findings: [], criteria, tests: [] }) as never;
  }
  // The plan check: no verdict, so the plan waits for you (the tests approve it).
  // In the demo (E2E_DEMO=1) it passes, so the build starts without anyone approving the plan.
  else if ("problems" in props) {
    if (demo) {
      const ids = [...new Set(text.match(/\bAC\d+\b/g) ?? [])];
      yield result({ summary: "The plan covers every acceptance criterion.", criteria: ids.map((id) => ({ id, covered: true, how: "Step 1 and the tests." })), problems: [] }) as never;
    } else yield result(undefined) as never;
  } else {
    // The demo's builds take a while, so that several tickets build at once on screen.
    if (demo) await new Promise((r) => setTimeout(r, Number(process.env.E2E_BUILD_MS ?? 6000)));
    if (text.includes("[asks]")) {
      // As the SDK asks only for a command that leaves the sandbox: in it, Bash runs without asking.
      const input = { command: "touch built.txt", dangerouslyDisableSandbox: true };
      yield { type: "assistant", message: { content: [{ type: "text", text: "Mark the build as done for the check." }, { type: "tool_use", id: "tu-ask", name: "Bash", input }] }, parent_tool_use_id: null, session_id: "s-e2e" } as never;
      const run = await ask("Bash", input, "tu-ask");
      if (run?.behavior === "allow") fs.writeFileSync(path.join(options.cwd!, "built.txt"), "");
    }
    if (text.includes("[also]")) fs.writeFileSync(path.join(options.cwd!, "sub.js"), "export const sub = (a, b) => a - b;\n");
    else if (demo && text.includes("The pull request's CI failed")) fs.writeFileSync(path.join(options.cwd!, "math.js"), "export const add = (a, b) => Number(a) + Number(b);\n");
    else fs.writeFileSync(path.join(options.cwd!, "math.js"), "export const add = (a, b) => a + b;\n");
    yield result(undefined) as never;
  }
})();

const ISSUE = {
  number: 5, title: "Fix: add() subtracts", url: "https://github.com/octo/demo/issues/5", author: { login: "ana" }, labels: [],
  body: "### What happens\n\nadd(2, 3) returns -1.\n\n### What should happen\n\nadd(2, 3) returns 5.\n\n### Steps to reproduce\n\n_No response_\n\n### How often\n\nAlways\n\n### Error output\n\n```text\nTypeError: add is broken\n```\n\n### Constraints\n\n```\nKeep the signature.\n```",
  comments: [{ author: { login: "octo" }, authorAssociation: "OWNER", body: "Keep the signature." }],
};

// An issue no test starts a ticket from: it stays in the backlog.
const ISSUE_6 = {
  number: 6, title: "Docs: explain mul()", url: "https://github.com/octo/demo/issues/6", author: { login: "ana" }, labels: [{ name: "docs" }],
  body: "mul() has no doc comment.", comments: [],
};

// The backlog's GraphQL answer: #6 waits on #5 through GitHub's own "blocked by" link.
const backlogGraphql = () => JSON.stringify({ data: { repository: { issues: { nodes: [ISSUE, ISSUE_6].map((i) => ({
  ...i, createdAt: `2026-01-0${i.number}T00:00:00Z`, labels: { nodes: i.labels },
  blockedBy: { nodes: i === ISSUE_6 ? [{ number: 5, state: "OPEN", repository: { nameWithOwner: "octo/demo" } }] : [] },
})) } } } });
const isBacklogQuery = (args: string[]) => args[0] === "api" && args[1] === "graphql" && args.some((a) => a.includes("blockedBy")) && !args.some((a) => a.includes("issue(number"));

// One issue's blockers (a ticket from it): #7 is blocked by open #5; every other issue is in a repo without issue dependencies.
const isBlockersQuery = (args: string[]) => args[0] === "api" && args[1] === "graphql" && args.some((a) => a.includes("issue(number"));
const blockersGraphql = (args: string[]) => {
  const n = Number(args.find((a) => a.startsWith("number="))?.slice("number=".length));
  if (n !== 7) return JSON.stringify({ errors: [{ message: "Field 'blockedBy' doesn't exist on type 'Issue'" }] });
  return JSON.stringify({ data: { repository: { issue: { body: "", blockedBy: { nodes: [{ number: 5, title: "Fix: add() subtracts", url: "https://github.com/octo/demo/issues/5", state: "OPEN", repository: { nameWithOwner: "octo/demo" } }] } } } } });
};

const gh: Gh = async (args) => {
  fs.appendFileSync(path.join(dir, "gh-calls.jsonl"), `${JSON.stringify(args)}\n`);
  const [cmd, sub] = args;
  if (isBlockersQuery(args)) return blockersGraphql(args);
  if (isBacklogQuery(args)) return backlogGraphql();
  if (cmd === "issue" && sub === "view") return JSON.stringify(args[2] === "6" ? ISSUE_6 : ISSUE);
  if (cmd === "pr" && sub === "create") return "https://github.com/octo/demo/pull/1\n";
  if (cmd === "pr" && sub === "view") return args.includes("state") ? JSON.stringify({ state: "OPEN" }) : "OPEN\n"; // the poll can't read "OPEN\n": it does nothing
  return ""; // comments, labels
};

// The demo's gh: a pull request per ticket whose first CI run fails (on the first commit of a "Fix add()" ticket)
// and passes after the agent's fix; merging it makes it MERGED.
const prs = new Map<string, { branch: string; title: string; firstSha?: string; seen: Set<string>; merged: boolean }>();
let prCount = 0;
const CHECK = { __typename: "CheckRun", name: "test (ubuntu)", detailsUrl: "https://github.com/octo/demo/actions/runs/1/job/11" };
const demoGh: Gh = async (args) => {
  fs.appendFileSync(path.join(dir, "gh-calls.jsonl"), `${JSON.stringify(args)}\n`);
  const [cmd, sub] = args;
  const after = (flag: string) => args[args.indexOf(flag) + 1];
  if (isBlockersQuery(args)) return blockersGraphql(args);
  if (isBacklogQuery(args)) return backlogGraphql();
  if (cmd === "issue" && sub === "view") return JSON.stringify(args[2] === "6" ? ISSUE_6 : ISSUE);
  if (cmd === "pr" && sub === "create") {
    const url = `https://github.com/octo/demo/pull/${++prCount}`;
    prs.set(url, { branch: after("--head"), title: after("--title"), seen: new Set(), merged: false });
    return `${url}\n`;
  }
  if (cmd === "pr" && sub === "view") {
    const pr = prs.get(args[2]);
    const fields = after("--json") ?? "";
    if (!pr) return fields === "state" ? JSON.stringify({ state: "OPEN" }) : "OPEN\n";
    const state = pr.merged ? "MERGED" : "OPEN";
    if (!fields.includes("statusCheckRollup")) return JSON.stringify({ state });
    const sha = execFileSync("git", ["rev-parse", `refs/heads/${pr.branch}`], { cwd: path.join(dir, "github.git"), stdio: "pipe" }).toString().trim();
    pr.firstSha ??= sha;
    let check: Record<string, unknown>;
    if (!pr.seen.has(sha)) {
      pr.seen.add(sha);
      check = { ...CHECK, status: "IN_PROGRESS" };
    } else if (sha === pr.firstSha && /^Fix add\(\)/.test(pr.title)) check = { ...CHECK, status: "COMPLETED", conclusion: "FAILURE" };
    else check = { ...CHECK, status: "COMPLETED", conclusion: "SUCCESS" };
    return JSON.stringify({
      state, isDraft: false, mergeable: "MERGEABLE", mergeStateStatus: "CLEAN", headRefOid: sha, baseRefName: "main",
      reviewDecision: "", comments: [], reviews: [], statusCheckRollup: [check],
    });
  }
  if (cmd === "pr" && sub === "merge") {
    const pr = prs.get(args[2]);
    if (pr) pr.merged = true;
    return "";
  }
  if (cmd === "run" && sub === "view") return "FAIL math.test.js\n  add('2', 3): expected 5, received '23'\n";
  if (cmd === "api" && /\/pulls\/\d+\/files/.test(args[1] ?? "")) return "";
  if (cmd === "api") return "[]";
  return "";
};

const realSdk = process.env.E2E_MODEL === "1";
if (realSdk) {
  // The SDK's CLI reads these from the environment: the fake model, a key it accepts, and a config folder of its own
  // (no login, settings or sessions from your ~/.claude).
  const model = await startFakeModel();
  Object.assign(process.env, { ANTHROPIC_BASE_URL: model.url, ANTHROPIC_API_KEY: "sk-fake", CLAUDE_CONFIG_DIR: path.join(dir, "claude") });
  delete process.env.CLAUDE_CODE_OAUTH_TOKEN;
}
const { token } = await startServer({
  env: { ...process.env, CLAUDE_CONFIG_DIR: path.join(dir, "claude"), DATA_DIR: path.join(dir, "data"), REPO_ROOTS: path.join(dir, "repos"), PORT: process.env.E2E_PORT, PR_POLL_MIN: demo ? "0.05" : "60", MAX_PARALLEL: "3" },
  agent: claude(realSdk ? sdkQuery : query),
  gh: demo ? demoGh : gh,
  ...(!realSdk && { runCheck: async () => ({ exitCode: 0, output: "ok", timedOut: false, durationMs: 1 }) }),
});
fs.writeFileSync(path.join(dir, "token"), token!);

// Tickets in states the fake agent can't reach by itself, written straight into the database (one screen each).
// Their titles start with "Seed" and are only read by the tests that look for them (E2E_SEED=1).
if (process.env.E2E_SEED === "1") {
  const { openStore } = await import("../../src/core/store.ts");
  const store = openStore(path.join(dir, "data", "lab.db"));
  const model = { tier: "strong", effort: "high", model: "claude-opus" };
  const models = { spec: model, plan: model, build: model, review: model };
  let n = 0;
  const seed = (key: string, title: string, status: string, { prUrl = null as string | null, ci = undefined as { name: string; state: string }[] | undefined, items = (() => {}) as (add: (kind: string, text: string, meta?: Record<string, unknown>) => void) => void, checkCommand = "", real = false, repoPath = repo } = {}) => {
    const id = `t-seed-${key}`;
    // real: a worktree with a change in it, so the ship buttons have something to ship.
    const wt = real ? createWorktree(repoPath, path.join(dir, "wts"), id, title) : { branch: `lab/${key}`, worktree: path.join(dir, "worktrees", key) };
    if (real) fs.writeFileSync(path.join(wt.worktree, "math.js"), "export const add = (a, b) => a + b;\n");
    store.createTicket({
      id, repo: repoPath, title, prompt: title, models, status, phase: "build", branch: wt.branch, worktree: wt.worktree,
      sessionId: null, costUsd: 1.5, priorCostUsd: 0, createdAt: seedTime(),
    } as never);
    store.db.prepare("UPDATE tickets SET base_branch = 'main', pr_url = ?, check_command = ? WHERE id = ?").run(prUrl, checkCommand || null, id);
    const add = (kind: string, text: string, meta: Record<string, unknown> = {}) =>
      store.saveItem({ id: `${id}-${n++}`, ticketId: id, kind, text, meta, ts: Date.now() - 3_000_000 + n * 1000 } as never);
    add("run", "", { run: "build", model: "claude-opus", tier: "strong", effort: "high", costUsd: 1.5, durationMs: 90_000 });
    items(add);
    if (ci) store.db.prepare("INSERT INTO ship_ci (ticket_id, checks, read_at, draft) VALUES (?, ?, ?, 0)").run(id, JSON.stringify(ci), Date.now() - 120_000);
  };
  const pr = "https://github.com/octo/demo/pull/9";
  const reviewed = (add: (kind: string, text: string, meta?: Record<string, unknown>) => void) => {
    add("assistant", "Done.\n\n## Decided without you\n\n- Kept the signature of add().");
    add("check", "ok", { command: "npm test", passed: true, exitCode: 0, durationMs: 1000, fixRound: 0 });
    add("review", "No blocking findings.", { round: 1, blocking: 0, tier: "strong", effort: "high", model: "claude-opus", criteria: Array.from({ length: 14 }, (_, i) => ({ id: `AC${i + 1}`, status: "met", evidence: "math.js" })) });
  };
  seed("pr", "Seed PR open", "pr_open", { prUrl: pr, items: reviewed, ci: [{ name: "test (ubuntu)", state: "passed" }, { name: "test (macos)", state: "pending" }] });
  seed("unread", "Seed PR unread", "pr_open", { prUrl: pr, items: reviewed });
  seed("noci", "Seed PR no CI", "pr_open", { prUrl: pr, items: reviewed, ci: [] });
  seed("stuck", "Seed PR stuck", "pr_needs_you", { prUrl: pr, items: (add) => (reviewed(add), add("ship", "CI still fails on the same commit: the last fix pushed nothing new.", { url: pr, watch: "stuck", sha: "abc" })), ci: [{ name: "test (ubuntu)", state: "failed" }] });
  seed("ready", "Seed ready to merge", "done", { real: true, items: reviewed });
  seed("shipfail", "Seed ship failed", "ship_failed", { real: true, items: (add) => (reviewed(add), add("error", "Could not ship: push rejected", {})) });
  seed("local", "Seed ready local", "done", { real: true, repoPath: local, items: reviewed });
  seed("revfail", "Seed review failed", "review_failed", {
    items: (add) => {
      add("check", "ok", { command: "npm test", passed: true, exitCode: 0, durationMs: 1000, fixRound: 0 });
      add("review", "- **blocking** Negatives not handled: add(-1, 1) must be 0.", { round: 1, blocking: 1, tier: "strong", effort: "high", model: "claude-opus", criteria: [{ id: "AC1", status: "met", evidence: "math.js" }, { id: "AC2", status: "missing", evidence: "no test" }] });
    },
  });
  seed("blocked", "Seed plan blocked", "plan_review", { items: (add) => add("plan", "## Blocked\n\nThe Kotlin code isn't on main: it lives on claude/kotlin-dnd.\n\n## Goal\nKeep the fields.", { state: "pending", checkCommand: "npm test", tasks: [], blocker: "The Kotlin code isn't on main: it lives on claude/kotlin-dnd." }) });
  seed("split", "Seed split proposed", "split_review", { items: (add) => add("spec", "## Problem\nThe narration tool is missing.\n\n## Acceptance criteria\nAC1: it narrates.", { state: "pending", split: {
    reason: "Three deliverables that can each merge on their own, with 24 acceptance criteria between them.", keep: 1,
    parts: [
      { title: "Bot --avoid-endings flag", body: "The bot skips endings.\n\nAC1: with the flag, no run reaches an ending." },
      { title: "Narration tool", body: "A tool that narrates a scene.\n\nAC1: it narrates." },
      { title: "Store packing", body: "Pack the store.\n\nAC1: the store packs.", needsKept: true },
    ],
  } }) });
  seed("failed", "Seed failed", "failed", { items: (add) => add("error", "Something broke in the build", { costUsd: 0.1, turns: 3 }) });
  seed("interrupted", "Seed interrupted", "interrupted");
  seed("merged", "Seed merged", "merged", { prUrl: pr, items: reviewed });
  seed("renamed", "Seed renamed folder", "merged", { prUrl: pr, items: reviewed, repoPath: path.join(dir, "repos", "old-name") }); // a folder you renamed
  seed("queued", "Seed queued", "queued");
  seed("running", "Seed running", "running", { items: (add) => add("tool", "Bash: npm test", { tool: "Bash", toolUseId: "u1", input: { command: "npm test" } }) });
  // A merged ticket's retro, and the instruction proposal it opened (the retro feature's two screens).
  seed("retro", "Seed retro", "merged", { prUrl: pr, items: (add) => (reviewed(add), add("retro", "One rule: build test paths with path.join.", { costUsd: 0.02, proposed: 1, signals: 2 })) });
  const changes = [{ file: "CLAUDE.md", action: "append", find: "", text: "- Build test paths with path.join.", reason: "Windows CI failed on a slash", evidence: [{ ref: "CI failure on abc123", quote: "ENOENT a/b" }] }];
  seed("proposal", "Seed proposal", "proposal_review", { items: (add) => add("proposal", "## Proposed changes\n\n1. CLAUDE.md: append `- Build test paths with path.join.`", { state: "pending", changes }) });
  store.db.prepare("INSERT INTO retro_proposal (ticket_id, source_id, repo, changes) VALUES (?, ?, ?, ?)").run("t-seed-proposal", "t-seed-retro", repo, JSON.stringify(changes));
  seed("checks", "Seed checks failed", "checks_failed", {
    checkCommand: "npm test",
    items: (add) => add("check", Array.from({ length: 200 }, (_, i) => `output line ${i + 1}`).join("\n"), { command: "npm test", passed: false, exitCode: 1, durationMs: 2000, fixRound: 0 }),
  });
}

// A ticket shaped like #27 (about 300 items, a spec sent back once, a plan with 14 criteria), for the long-ticket test.
if (process.env.E2E_LONG_TICKET === "1") {
  const { openStore } = await import("../../src/core/store.ts");
  const store = openStore(path.join(dir, "data", "lab.db"));
  const model = { tier: "strong", effort: "high", model: "claude-opus" };
  const id = "t-long-0001";
  store.createTicket({
    id, repo, title: "Long ticket", prompt: "A long one.", models: { spec: model, plan: model, build: model, review: model }, status: "plan_review", phase: "plan",
    branch: "lab/long", worktree: path.join(dir, "worktrees", "long"), sessionId: null, costUsd: 12.34, priorCostUsd: 0, createdAt: seedTime(),
  } as never);
  let n = 0;
  const add = (kind: string, text: string, meta: Record<string, unknown> = {}) => store.saveItem({ id: `${id}-${n++}`, ticketId: id, kind, text, meta, ts: Date.now() - 3_000_000 + n * 1000 } as never);
  const criteria = Array.from({ length: 14 }, (_, i) => `- **AC${i + 1}.** criterion number ${i + 1}`).join("\n");
  add("run", "", { run: "spec", model: "claude-opus", costUsd: 0.5, durationMs: 40_000 });
  add("spec", "## Problem\nToo long.\n\n## Acceptance criteria\nAC1: one", { state: "revised", feedback: "Be shorter" });
  add("run", "", { run: "spec", model: "claude-opus", costUsd: 0.5, durationMs: 40_000 });
  add("spec", `## Problem\nToo long.\n\n## Acceptance criteria\n${criteria}`, { state: "approved" });
  add("run", "", { run: "plan", model: "claude-opus", costUsd: 1, durationMs: 90_000 });
  for (let i = 0; i < 60; i++) add("assistant", `Step ${i} of the plan.`); // more than a page of the conversation
  for (let i = 0; i < 250; i++) {
    add("tool", `Read file${i}.ts`, { tool: "Read", toolUseId: `u${i}`, input: { file: `file${i}.ts` } });
    add("tool_result", "ok", { toolUseId: `u${i}` });
  }
  for (let i = 0; i < 5; i++) add("run", "", { run: "build", model: "claude-opus", costUsd: 1, durationMs: 60_000 });
  for (let i = 0; i < 4; i++) add("check", "1 failed", { command: "npm test", passed: i === 3, exitCode: i === 3 ? 0 : 1, durationMs: 1000, fixRound: i });
  for (let i = 0; i < 2; i++) add("review", "finding", { round: i + 1, blocking: 0, criteria: [{ id: "AC1", status: "met", evidence: "x" }] });
  add("plancheck", "The plan misses a test.", { approved: false, passed: false });
  add("plan", `## Goal\nDo it.\n\n## Acceptance criteria\n${criteria}`, { state: "pending", checkCommand: "npm test" });
}
