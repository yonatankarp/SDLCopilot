import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { createWorktree, reviewDiff } from "../../../src/core/worktree.ts";
import { openStore, type Ticket } from "../../../src/core/store.ts";
import type { Gh } from "../../../src/core/git.ts";
import { ARTIFACTS_ROOT, recordArtifacts } from "../../../src/features/artifacts/artifacts.ts";
import type { CheckResult, RunCheck } from "../../../src/features/checks/sandbox.ts";
import { shipping } from "../../../src/features/ship/index.ts";
import { createTicket, isReview, makeLab, MODELS, msg, PASS, PLAN, verdict } from "../../lab.ts";

export const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "commit.gpgsign=false", "-c", "user.name=t", "-c", "user.email=t@x", ...args], { cwd, encoding: "utf8", stdio: "pipe" }).trim();

export const ok = (text: string, cost = 0.1) => msg({ type: "result", subtype: "success", result: text, total_cost_usd: cost, num_turns: 1, session_id: `s-${randomUUID()}` });
export const limit = (cost = 0.1) => msg({ type: "result", subtype: "error_max_turns", total_cost_usd: cost, num_turns: 5, session_id: "s-limit" });

export const until = async (pred: () => boolean, what: string) => {
  for (let i = 0; i < 300 && !pred(); i++) await new Promise((r) => setTimeout(r, 20));
  if (!pred()) throw new Error(`timed out waiting for ${what}`);
};

export interface Options2 {
  checks?: CheckResult[];
  /** Overrides what an item's run returns: (item, options, nth fresh run of the item). */
  run?: (item: number, o: Options, nth: number) => ReturnType<typeof ok> | undefined;
  noChange?: number[];
  /** Items whose first run starts and then never ends (a server restart, a long run). */
  hang?: number[];
  review?: boolean;
  ship?: boolean;
  /** Runs at once (default: the lab's). */
  parallel?: number;
  maxFixRounds?: number;
}

/**
 * A real repo with a real worktree and the real audit commits; a plan of `n` items waiting for approval; a fake agent
 * that writes one file per item (and one more for a fix or a message) and a fake check runner.
 */
export function scenario(n: number, o: Options2 = {}) {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-items-")));
  const bare = path.join(root, "github.git");
  git(root, "init", "-q", "--bare", "-b", "main", bare);
  const repo = path.join(root, "repo");
  fs.mkdirSync(repo);
  git(repo, "init", "-q", "-b", "main");
  fs.writeFileSync(path.join(repo, "README.md"), "x");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "base");
  git(repo, "remote", "add", "origin", "https://github.com/octo/repo.git");
  git(repo, "config", `url.${bare}.insteadOf`, "https://github.com/octo/repo.git");
  git(repo, "push", "-q", "origin", "main");
  const base = git(repo, "rev-parse", "HEAD");
  const { branch, worktree } = createWorktree(repo, path.join(root, "wts"), "t-1", "Big");

  const store = openStore(":memory:");
  const events = new EventEmitter();
  const prompts: string[] = [];
  const calls: Options[] = [];
  const fresh = new Map<number, number>();
  const hang = new Set(o.hang ?? []);
  let lastItem = 0;
  const query = ({ prompt, options }: { prompt: string; options: Options }) => {
    prompts.push(prompt);
    calls.push(options);
    return (async function* (): AsyncGenerator<SDKMessage> {
      if (isReview(options)) return yield verdict([]);
      if (prompt === "HOLD") await new Promise(() => {});
      const asked = /Do only item (\d+)/.exec(prompt);
      const item = asked ? Number(asked[1]) : lastItem;
      lastItem = item;
      const nth = asked ? (fresh.set(item, (fresh.get(item) ?? 0) + 1), fresh.get(item)!) : 0;
      if (asked && !(o.noChange ?? []).includes(item)) fs.writeFileSync(path.join(worktree, `f${item}.txt`), `${item}`);
      if (!asked) fs.writeFileSync(path.join(worktree, `extra${prompts.length}.txt`), "x");
      if (asked && hang.has(item)) {
        yield msg({ type: "assistant", message: { content: [{ type: "text", text: "working" }] }, session_id: `s-hang-${item}` });
        await new Promise(() => {});
      }
      yield o.run?.(item, options, nth) ?? ok(`Did item ${item}.\n\n## Decided without you\n- chose ${item}`);
    })();
  };
  const commands: string[] = [];
  const answers = [...(o.checks ?? [])];
  const runCheck: RunCheck = async (command) => (commands.push(command), answers.shift() ?? PASS);
  const diffs: string[] = [];
  const prCalls: string[][] = [];
  const gh: Gh = async (args) => {
    prCalls.push(args);
    if (args[0] === "pr" && args[1] === "create") return "https://github.com/octo/repo/pull/7\n";
    if (args[0] === "pr" && args[1] === "view") return JSON.stringify({ state: "OPEN", isDraft: false, mergeable: "MERGEABLE", mergeStateStatus: "CLEAN", baseRefName: "main", statusCheckRollup: [], comments: [], reviews: [], headRefOid: git(bare, "rev-parse", `refs/heads/${branch}`) });
    if (args[0] === "api") return "[]";
    return "";
  };
  const mkLab = (parallel = o.parallel) => makeLab({
    store, events, query, runCheck, maxParallel: parallel, maxFixRounds: o.maxFixRounds,
    record: recordArtifacts as never,
    review: o.review ? { maxRounds: 1, diff: async (t: Ticket) => { const d = await reviewDiff(t.repo, t.worktree, base, undefined, [ARTIFACTS_ROOT]); diffs.push(d); return d; } } : undefined,
    more: o.ship ? [shipping({ gh, diff: (t) => reviewDiff(t.repo, t.worktree, base, undefined, [ARTIFACTS_ROOT]), pollMin: 0 })] : [],
  });
  const lab = mkLab();
  const tasks = Array.from({ length: n }, (_, i) => ({ n: i + 1, title: `Step ${i + 1}`, does: "does", criteria: ["AC1"], checkCommand: `check ${i + 1}` }));
  createTicket(store, { statusSince: 0, id: "t-1", repo, baseBranch: "main", title: "Big", prompt: "p", models: MODELS, status: "plan_review", phase: "plan", branch, worktree, sessionId: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 } as Ticket);
  lab.addItem("t-1", { kind: "plan", text: PLAN, meta: { state: "pending", checkCommand: "full", tasks } });
  /** Another ticket whose run never ends: with parallel 1 it keeps t-1's queued run from starting. */
  const blocker = () => {
    createTicket(store, { statusSince: 0, id: "t-2", repo, baseBranch: "main", title: "Other", prompt: "p", models: MODELS, status: "queued", phase: "build", branch, worktree, sessionId: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 } as Ticket);
    lab.enqueue("t-2", "HOLD");
  };
  const status = () => store.getTicket("t-1")!.status;
  const view = (l = lab) => l.view(store.getTicket("t-1")!) as Record<string, any>;
  const log = () => git(worktree, "log", "--format=%s", `${base}..HEAD`).split("\n").filter(Boolean);
  const trail = () => { const d = path.join(worktree, ARTIFACTS_ROOT); return fs.existsSync(d) ? d : null; };
  const tasksMd = () => { const d = trail(); const f = d && fs.readdirSync(d).map((x) => path.join(d, x, "tasks.md")).find((x) => fs.existsSync(x)); return f ? fs.readFileSync(f, "utf8") : null; };
  return { blocker, root, repo, worktree, base, store, events, lab, mkLab, prompts, calls, commands, diffs, prCalls, status, view, log, tasksMd, until: (p: () => boolean, w: string) => until(p, w), branch };
}
