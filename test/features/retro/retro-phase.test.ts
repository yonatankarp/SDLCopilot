import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { openStore, type Item } from "../../../src/core/store.ts";
import type { Gh } from "../../../src/core/git.ts";
import type { QueryFn } from "../../../src/core/runner.ts";
import { retro, validate } from "../../../src/features/retro/index.ts";
import { readInstructions } from "../../../src/features/retro/instructions.ts";
import { frictionOf, redact } from "../../../src/features/retro/record.ts";
import { shipping } from "../../../src/features/ship/index.ts";
import { openTicket } from "../../../src/features/tickets/index.ts";
import { baseRef } from "../../../src/features/tickets/repos.ts";
import { createTicket, makeLab, MODELS, msg } from "../../lab.ts";

const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { cwd, encoding: "utf8", stdio: "pipe" }).trim();
const write = (dir: string, file: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), text);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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
  const seen: { tools?: unknown; schema?: unknown }[] = [];
  const query: QueryFn = ({ prompt, options }) => (async function* () {
    seen.push({ tools: options.tools, schema: options.outputFormat });
    prompts.push(prompt);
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
  createTicket(store, { id: "t-src", repo, title: "Fix add", prompt: "add() subtracts.", models: MODELS, status: "done", phase: "build", branch: "b", worktree: path.join(root, "gone"), sessionId: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 });
  const add = (kind: string, text: string, meta: Record<string, unknown> = {}, id = "t-src") => lab.addItem(id, { kind, text, meta });
  const ci = () => add("ship", "CI failed (windows): the agent fixes it.", { watch: "ci", sha: "abc123", run: true });
  const merge = async (id = "t-src", wait = 150) => {
    lab.core.setStatus(id, "merged");
    for (let i = 0; i < wait / 10; i++) await sleep(10);
  };
  const proposals = () => store.listTickets().filter((t) => t.id !== "t-src");
  const proposal = () => proposals()[0];
  const itemsOf = (id: string) => store.listItems(id);
  const post = async (id: string, body: Record<string, unknown>) => {
    const route = lab.routes().find((r) => r.method === "POST" && (r.path as RegExp).test(`/api/tickets/${id}/proposal`))!;
    return route.handle({ req: (async function* () { yield Buffer.from(JSON.stringify(body)); })() as never, params: [id], url: new URL("http://x") } as never);
  };
  return { seen, root, bare, repo, store, lab, prompts, bodies, add, ci, merge, proposals, proposal, itemsOf, post, setAnswer: (f: () => unknown) => (answer = f), git };
}

test("a proposal ticket builds like any ticket: a later ship run is a build run, not the tool-less retro phase", async () => {
  const s = setup();
  s.ci();
  await s.merge();
  const p = s.proposal();
  assert.equal(p.phase, "build");
  await s.post(p.id, { decision: "approve" });
  assert.equal(s.store.getTicket(p.id)!.phase, "build");
  const before = s.seen.length;
  s.lab.enqueue(p.id, "CI failed: fix it", { resume: true, label: "fix CI" }); // as ship's CI run does
  for (let i = 0; i < 100 && s.seen.length === before; i++) await sleep(10);
  const run = s.seen[before];
  assert.ok(run, "a run started");
  assert.ok(Array.isArray(run.tools) ? run.tools.length > 0 : run.tools !== undefined, "with tools");
  assert.notDeepEqual(run.tools, []);
  assert.equal(run.schema, undefined, "no retro JSON output");
});
