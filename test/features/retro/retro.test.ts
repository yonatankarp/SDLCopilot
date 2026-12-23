import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openStore, type Item } from "../../../src/core/store.ts";
import type { Gh } from "../../../src/core/git.ts";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import type { QueryFn } from "../../../src/core/runner.ts";
import { retro, validate } from "../../../src/features/retro/index.ts";
import { readInstructions } from "../../../src/features/retro/instructions.ts";
import { frictionOf, redact } from "../../../src/features/retro/record.ts";
import { shipping } from "../../../src/features/ship/index.ts";
import { openTicket } from "../../../src/features/tickets/index.ts";
import { baseRef } from "../../../src/features/tickets/repos.ts";
import { createTicket, makeLab, msg, until } from "../../lab.ts";

const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { cwd, encoding: "utf8", stdio: "pipe" }).trim();
const write = (dir: string, file: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};

const change = (over: Record<string, unknown> = {}) => ({
  file: "CLAUDE.md", action: "append", find: "", text: "- Build test paths with path.join: Windows CI failed on a slash.", reason: "Windows paths broke CI",
  evidence: [{ ref: "CI failure on abc123", quote: "windows-latest: ENOENT a/b, fixed with path.join" }], ...over,
});

function setup(o: { github?: boolean; claude?: string | null; enabled?: boolean; answer?: () => unknown; throws?: boolean } = {}) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-retro-")));
  const bare = path.join(root, "github.git");
  git(root, "init", "-q", "--bare", "-b", "main", bare);
  const repo = path.join(root, "repo");
  fs.mkdirSync(repo);
  git(repo, "init", "-q", "-b", "main");
  write(repo, "a.js", "x\n");
  if (o.claude !== null) write(repo, "CLAUDE.md", o.claude ?? "# Repo\n\n- Run `npm test` before committing.\n");
  write(repo, ".claude/skills/deploy/SKILL.md", "# deploy\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "init");
  if (o.github) {
    git(repo, "remote", "add", "origin", "https://github.com/octo/repo.git");
    git(repo, "config", `url.${bare}.insteadOf`, "https://github.com/octo/repo.git");
    git(repo, "push", "-q", "origin", "main");
  }
  const store = openStore(":memory:");
  const prompts: string[] = [];
  let answer = o.answer ?? (() => ({ summary: "One rule.", changes: [change()] }));
  const options: Options[] = [];
  const query: QueryFn = ({ prompt, options: opts }) => (async function* () {
    prompts.push(prompt);
    options.push(opts);
    if (o.throws) throw new Error("model unavailable");
    yield msg({ type: "result", subtype: "success", result: "", total_cost_usd: 0.02, num_turns: 1, session_id: "s", structured_output: answer() });
  })();
  const bodies: string[] = [];
  const gh: Gh = async (args) => {
    if (args[0] === "pr" && args[1] === "create") {
      bodies.push(args[args.indexOf("--body") + 1]);
      return "https://github.com/octo/repo/pull/9\n";
    }
    return "";
  };
  const repos = { roots: [], clones: path.join(root, "clones"), extra: [] };
  const wts = path.join(root, "wts");
  let open: Parameters<typeof retro>[0]["open"] = () => { throw new Error("not ready"); };
  const lab = makeLab({ store, query, more: [
    shipping({ gh, diff: (t) => execFileSync("git", ["diff", "HEAD", "--stat"], { cwd: t.worktree, encoding: "utf8" }), pollMin: 0 }),
    retro({ enabled: o.enabled ?? true, query, open: (x) => open(x), readInstructions, baseRef: (r) => baseRef(r, repos) }),
  ] });
  open = async (x) => (await openTicket({ lab, repos, worktreeRoot: wts }, x)).ticket;
  createTicket(store, { id: "t-src", repo, title: "Fix add", prompt: "add() subtracts.", status: "done", branch: "b", worktree: path.join(root, "gone") });
  const add = (kind: string, text: string, meta: Record<string, unknown> = {}, id = "t-src") => lab.addItem(id, { kind, text, meta });
  const ci = () => add("ship", "CI failed (windows): the agent fixes it.", { watch: "ci", sha: "abc123", run: true });
  // A retro ends with a retro or error item on its ticket, then a proposal item if it proposed something. Its model
  // call starts as the status changes; one that started is waited for to its end, however long opening the
  // proposal's worktree takes (seconds on Windows or a loaded machine).
  const ends = (id: string) => store.listItems(id).filter((i) => i.kind === "retro" || (i.kind === "error" && i.meta.retro));
  const proposalItems = () => store.listTickets().flatMap((t) => store.listItems(t.id)).filter((i) => i.kind === "proposal").length;
  const merge = async (id = "t-src") => {
    const [asked, ended, proposed] = [prompts.length, ends(id).length, proposalItems()];
    lab.core.setStatus(id, "merged");
    await new Promise((r) => setImmediate(r));
    if (prompts.length === asked) return; // no retro started
    await until(() => ends(id).length > ended && (!ends(id).at(-1)!.meta.proposed || proposalItems() > proposed), `${id}'s retro`, 30_000);
  };
  /** After a revise: the proposal is back for your decision. */
  const revised = (id: string) => until(() => store.getTicket(id)!.status === "proposal_review", "the revised proposal", 30_000);
  const proposals = () => store.listTickets().filter((t) => t.id !== "t-src");
  const proposal = () => proposals()[0];
  const itemsOf = (id: string) => store.listItems(id);
  const post = async (id: string, body: Record<string, unknown>) => {
    const route = lab.routes().find((r) => r.method === "POST" && (r.path as RegExp).test(`/api/tickets/${id}/proposal`))!;
    return route.handle({ req: (async function* () { yield Buffer.from(JSON.stringify(body)); })() as never, params: [id], url: new URL("http://x") } as never);
  };
  return { root, bare, repo, store, lab, prompts, options, bodies, add, ci, merge, revised, proposals, proposal, itemsOf, post, setAnswer: (f: () => unknown) => (answer = f), git };
}

const item = (kind: string, meta: Record<string, unknown> = {}, text = "t"): Item => ({ id: Math.random().toString(), ticketId: "x", kind, text, meta, ts: 0 });

test("frictionOf: clean record → []", () => {
  assert.deepEqual(frictionOf([item("user", {}, "do it"), item("check", { passed: true }), item("review", { findings: [] }), item("spec", { state: "approved" }), item("user", {}, "Approved the spec.")]), []);
});

test("frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each", () => {
  const s = frictionOf([
    item("user", {}, "first prompt"),
    item("spec", { state: "changes_requested", feedback: "more detail" }),
    item("user", {}, "more detail"),
    item("user", {}, "Approved the spec."),
    item("request", { tool: "AskUserQuestion", state: "answered" }),
    item("request", { tool: "AskUserQuestion", state: "pending" }),
    item("check", { passed: false, fixRound: 1 }),
    item("review", { round: 1, findings: [{ severity: "blocking", file: "a", title: "t", detail: "d" }] }),
    item("ship", { run: true, watch: "ci", sha: "abc" }),
    item("ship", { run: true, watch: "comments" }),
    item("ship", { run: true, watch: "conflict" }),
    item("ship", { watch: "ci" }),
    item("user", {}, "also do X"),
  ]);
  assert.deepEqual(s.map((x) => x.kind), ["sentback", "question", "check", "review", "ci", "comments", "conflict", "followup"]);
  assert.equal(s[4].ref, "CI failure on abc");
});

test("merged with friction starts one retro (AC1)", async () => {
  const s = setup();
  s.add("review", "r", { round: 1, findings: [{ severity: "blocking", file: "a.js", title: "t", detail: "d" }] });
  process.env.LAB_TEST_TOKEN = "secret";
  await s.merge().finally(() => delete process.env.LAB_TEST_TOKEN);
  assert.equal(s.prompts.length, 1);
  assert.equal(s.itemsOf("t-src").filter((i) => i.kind === "retro").length, 1);
  // The run's guards: no secrets in its env, no MCP servers but ours, the per-run budget.
  const o = s.options[0];
  assert.equal(o.strictMcpConfig, true);
  assert.deepEqual(o.mcpServers, {});
  assert.equal(o.maxBudgetUsd, 0.1);
  assert.ok(o.env && !("LAB_TEST_TOKEN" in o.env), "secrets stay out of its env");
  assert.deepEqual(o.tools, []);
});

test("merged without friction: no query, no cost, no ticket (AC2)", async () => {
  const s = setup();
  await s.merge();
  assert.equal(s.prompts.length, 0);
  assert.equal(s.store.getTicket("t-src")!.costUsd, 0);
  assert.equal(s.proposals().length, 0);
});

test("RETRO=off: no query on merge (AC3)", async () => {
  const s = setup({ enabled: false });
  s.ci();
  await s.merge();
  assert.equal(s.prompts.length, 0);
});

test("pr_closed / cancelled: no retro (AC4)", async () => {
  const s = setup();
  s.ci();
  for (const st of ["pr_closed", "cancelled", "failed", "interrupted"]) s.lab.core.setStatus("t-src", st);
  await new Promise((r) => setImmediate(r)); // a retro's model call starts as the status changes
  assert.equal(s.prompts.length, 0);
});

test("merged proposal ticket: no retro (AC5)", async () => {
  const s = setup();
  s.ci();
  await s.merge();
  const p = s.proposal();
  s.add("ship", "CI failed", { watch: "ci", sha: "def", run: true }, p.id);
  await s.merge(p.id);
  assert.equal(s.prompts.length, 1);
});

test("CI-fix evidence shown with file, text, reason, CI ref (AC6) and cost is logged (R21)", async () => {
  const s = setup();
  s.ci();
  await s.merge();
  const p = s.proposal();
  assert.equal(p.status, "proposal_review");
  assert.match(p.title, /^Instructions from: Fix add/);
  const text = s.itemsOf(p.id).find((i) => i.kind === "proposal")!.text;
  for (const part of ["CLAUDE.md", "path.join", "Windows paths broke CI", "CI failure on abc123", "t-src"]) assert.ok(text.includes(part), part);
  assert.ok(s.store.spentSince(0) >= 0.02);
  assert.equal(s.lab.view(p).retroSource, "t-src");
});

test("validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir (AC7, AC17)", () => {
  const inst = readInstructions(setup().repo, "HEAD");
  const sig = [{ ref: "CI failure on abc123" }];
  const mk = (n: number, over: Record<string, unknown> = {}) => change({ text: `- rule ${n}`, ...over });
  assert.equal(validate([1, 2, 3, 4, 5].map((n) => mk(n)), inst, [], sig).length, 3);
  for (const file of ["src/x.ts", "~/.claude/CLAUDE.md", "../x", "/etc/x", ".claude/skills/new/SKILL.md", ".claude/settings.json"]) assert.equal(validate([mk(1, { file })], inst, [], sig).length, 0, file);
  assert.equal(validate([mk(1, { file: ".claude/skills/deploy/SKILL.md" })], inst, [], sig).length, 1);
  assert.equal(validate([mk(1, { evidence: [] })], inst, [], sig).length, 0);
  assert.equal(validate([mk(1, { evidence: [{ ref: "review finding 9", quote: "q" }] })], inst, [], sig).length, 0);
  assert.equal(validate([mk(1, { text: "a\n".repeat(9) })], inst, [], sig).length, 0);
});

test("validate drops text already in CLAUDE.md (AC8)", () => {
  const inst = readInstructions(setup().repo, "HEAD");
  assert.equal(validate([change({ text: "Run `npm test`  before committing." })], inst, [], [{ ref: "CI failure on abc123" }]).length, 0);
});

test("validate drops text pending in another proposal for the same repo (AC9)", async () => {
  const s = setup();
  s.ci();
  await s.merge();
  assert.equal(s.proposals().length, 1);
  s.lab.core.setStatus("t-src", "interrupted");
  s.add("ship", "CI failed again", { watch: "ci", sha: "def456", run: true });
  await s.merge();
  assert.equal(s.proposals().length, 1, "the same rule is not proposed twice");
  assert.match(s.prompts[1], /do not repeat these[\s\S]*path\.join/i);
  assert.equal(s.itemsOf("t-src").filter((i) => i.kind === "retro").at(-1)!.meta.proposed, 0);
});

test("empty changes → retro item \"Proposed nothing.\", no ticket (AC10)", async () => {
  const s = setup({ answer: () => ({ summary: "", changes: [] }) });
  s.ci();
  await s.merge();
  assert.equal(s.itemsOf("t-src").find((i) => i.kind === "retro")!.text, "Proposed nothing.");
  assert.equal(s.proposals().length, 0);
});

test("reject → proposal_rejected, files unchanged (AC11)", async () => {
  const s = setup();
  s.ci();
  await s.merge();
  const p = s.proposal();
  await s.post(p.id, { decision: "reject" });
  assert.equal(s.store.getTicket(p.id)!.status, "proposal_rejected");
  assert.match(fs.readFileSync(path.join(s.repo, "CLAUDE.md"), "utf8"), /^# Repo\n\n- Run `npm test` before committing\.\n$/);
  assert.equal(s.git(s.repo, "status", "--porcelain"), "");
});

test("revise with \"drop change 2\" → new proposal item without it, back in proposal_review (AC12)", async () => {
  const s = setup({ answer: () => ({ summary: "", changes: [change({ text: "- one" }), change({ text: "- two" })] }) });
  s.ci();
  await s.merge();
  const p = s.proposal();
  assert.equal(s.store.getTicket(p.id)!.status, "proposal_review");
  s.setAnswer(() => ({ summary: "", changes: [change({ text: "- one" })] }));
  await s.post(p.id, { decision: "revise", feedback: "drop change 2" });
  await s.revised(p.id);
  assert.equal(s.store.getTicket(p.id)!.status, "proposal_review");
  const last = s.itemsOf(p.id).findLast((i) => i.kind === "proposal")!;
  assert.ok(last.text.includes("- one") && !last.text.includes("- two"));
  assert.match(s.prompts.at(-1)!, /drop change 2/);
});

test("approve on GitHub repo → only instruction files changed, PR body contains evidence, base unchanged (AC13)", async () => {
  const s = setup({ github: true });
  s.ci();
  await s.merge();
  const p = s.proposal();
  await s.post(p.id, { decision: "approve" });
  await until(() => s.store.getTicket(p.id)!.status === "pr_open", "the proposal's PR", 30_000);
  assert.equal(s.store.getTicket(p.id)!.status, "pr_open");
  const branch = s.store.getTicket(p.id)!.branch;
  assert.equal(git(s.bare, "diff", "--name-only", "main", branch), "CLAUDE.md");
  assert.match(s.bodies[0], /windows-latest: ENOENT/);
  assert.equal(git(s.bare, "show", "main:CLAUDE.md"), "# Repo\n\n- Run `npm test` before committing.");
});

test("approve on local repo → status done, base unchanged until ship() (AC14)", async () => {
  const s = setup();
  s.ci();
  await s.merge();
  const p = s.proposal();
  await s.post(p.id, { decision: "approve" });
  assert.equal(s.store.getTicket(p.id)!.status, "done");
  assert.doesNotMatch(fs.readFileSync(path.join(s.repo, "CLAUDE.md"), "utf8"), /path\.join/);
  assert.match(fs.readFileSync(path.join(p.worktree, "CLAUDE.md"), "utf8"), /path\.join/);
});

test("redact: token in CI log absent from prompt record and from proposal (AC15)", async () => {
  const token = "ghp_abcdefghijklmnopqrstuvwxyz0123456789";
  assert.equal(redact(`x ${token} y`), "x [redacted] y");
  assert.equal(redact("sha 0123456789abcdef0123456789abcdef01234567"), "sha 0123456789abcdef0123456789abcdef01234567");
  assert.equal(redact("API_KEY=hunter2 and Bearer abc.def"), "API_KEY=[redacted] and [redacted]");
  const s = setup({ answer: () => ({ summary: "", changes: [change({ text: `- never set ${token}`, evidence: [{ ref: "CI failure on abc123", quote: `log: ${token}` }] })] }) });
  s.add("ship", `CI failed: ${token}`, { watch: "ci", sha: "abc123", run: true });
  await s.merge();
  assert.ok(!s.prompts[0].includes(token));
  const text = s.itemsOf(s.proposal().id).find((i) => i.kind === "proposal")!.text;
  assert.ok(!text.includes(token) && text.includes("[redacted]"));
});

test("query throws → source stays merged, error item with meta.retro, no proposal (AC16)", async () => {
  const s = setup({ throws: true });
  s.ci();
  await s.merge();
  assert.equal(s.store.getTicket("t-src")!.status, "merged");
  assert.equal(s.proposals().length, 0);
  const err = s.itemsOf("t-src").find((i) => i.kind === "error")!;
  assert.equal(err.meta.retro, true);
  assert.match(err.text, /model unavailable/);
});

test("no CLAUDE.md → append creates it (R19)", async () => {
  const s = setup({ claude: null });
  s.ci();
  await s.merge();
  const p = s.proposal();
  await s.post(p.id, { decision: "approve" });
  assert.match(fs.readFileSync(path.join(p.worktree, "CLAUDE.md"), "utf8"), /^- Build test paths/);
});

test("a proposal ticket builds like any ticket: a later ship run is a build run, not the tool-less retro phase", async () => {
  const s = setup();
  s.ci();
  await s.merge();
  const p = s.proposal();
  assert.equal(p.phase, "build");
  await s.post(p.id, { decision: "approve" });
  assert.equal(s.store.getTicket(p.id)!.phase, "build");
  const before = s.options.length;
  s.lab.enqueue(p.id, "CI failed: fix it", { resume: true, label: "fix CI" }); // as ship's CI run does
  const run = await until(() => s.options[before], "the fix run");
  assert.ok(Array.isArray(run.tools) && run.tools.length > 0, "with tools");
  assert.equal(run.outputFormat, undefined, "no retro JSON output");
});

test("a revision that proposes nothing keeps the previous changes, pending with buttons, in proposal_review", async () => {
  const s = setup();
  s.ci();
  await s.merge();
  const p = s.proposal();
  s.setAnswer(() => ({ summary: "", changes: [] }));
  await s.post(p.id, { decision: "revise", feedback: "drop everything" });
  await s.revised(p.id);
  const items = s.itemsOf(p.id);
  assert.match(items.findLast((i) => i.kind === "error")!.text, /proposed nothing/);
  const last = items.findLast((i) => i.kind === "proposal")!;
  assert.equal(last.meta.state, "pending", "the UI shows the buttons on a pending item");
  assert.match(last.text, /path\.join/);
  // and the user can still decide
  await s.post(p.id, { decision: "reject" });
  assert.equal(s.store.getTicket(p.id)!.status, "proposal_rejected");
});

test("a model failure during revision also returns to a pending proposal", async () => {
  const s = setup();
  s.ci();
  await s.merge();
  const p = s.proposal();
  s.setAnswer(() => { throw new Error("boom"); });
  await s.post(p.id, { decision: "revise", feedback: "x" });
  await s.revised(p.id);
  assert.equal(s.itemsOf(p.id).findLast((i) => i.kind === "proposal")!.meta.state, "pending");
});
