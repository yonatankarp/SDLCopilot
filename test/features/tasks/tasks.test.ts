import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import { openStore, type Ticket } from "../../../src/core/store.ts";
import type { CheckResult, RunCheck } from "../../../src/features/checks/sandbox.ts";
import { renderVerification } from "../../../src/features/checks/index.ts";
import { noteOf, renderProgress, type Row } from "../../../src/features/tasks/tasks.ts";
import { createTicket, FAIL, makeLab, MODELS, msg, PASS, PLAN } from "../../lab.ts";

const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "commit.gpgsign=false", "-c", "user.name=t", "-c", "user.email=t@x", ...args], { cwd, encoding: "utf8" }).trim();

const ok = (text: string, cost = 0.1) => msg({ type: "result", subtype: "success", result: text, total_cost_usd: cost, num_turns: 1, session_id: `s-${randomUUID()}` });
const limit = msg({ type: "result", subtype: "error_max_turns", total_cost_usd: 0.1, num_turns: 5, session_id: "s-limit" });

/** A real repo as the worktree, a plan with `n` items waiting for approval, and a fake agent that writes a file per item. */
function scenario(n: number, { checks = [] as CheckResult[], run = undefined as ((item: number, o: Options, nth: number) => ReturnType<typeof ok> | undefined) | undefined, noChange = [] as number[] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tasks-"));
  git(dir, "init", "-q", "-b", "main");
  fs.writeFileSync(path.join(dir, "README.md"), "x");
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "base");
  const store = openStore(":memory:");
  const events = new EventEmitter();
  const prompts: string[] = [];
  const calls: Options[] = [];
  const seen = new Map<number, number>();
  const query = ({ prompt, options }: { prompt: string; options: Options }) => {
    prompts.push(prompt);
    calls.push(options);
    return (async function* () {
      const item = Number(/Do only item (\d+)/.exec(prompt)?.[1] ?? /item (\d+)/.exec(String(options.resume ?? ""))?.[1] ?? 0);
      if (item && !options.resume) {
        seen.set(item, (seen.get(item) ?? 0) + 1);
        if (!noChange.includes(item)) fs.writeFileSync(path.join(dir, `f${item}.txt`), `${item}`);
      }
      yield (run?.(item, options, seen.get(item) ?? 0) ?? ok(`Did item ${item}.\n\n## Decided without you\n- chose ${item}`));
    })();
  };
  const commands: string[] = [];
  const answers = [...checks];
  const runCheck: RunCheck = async (command) => (commands.push(command), answers.shift() ?? PASS);
  const recorded: string[] = [];
  const lab = makeLab({ store, events, query, runCheck, record: (_s, _id, m) => void recorded.push(m) });
  const tasks = Array.from({ length: n }, (_, i) => ({ n: i + 1, title: `Step ${i + 1}`, does: "does", criteria: ["AC1"], checkCommand: `check ${i + 1}` }));
  const t: Ticket = { statusSince: 0, id: "t-1", repo: dir, title: "Big", prompt: "p", models: MODELS, status: "plan_review", phase: "plan", branch: "main", worktree: dir, sessionId: null, costUsd: 0, priorCostUsd: 0, createdAt: 0 } as Ticket;
  createTicket(store, t);
  lab.addItem("t-1", { kind: "plan", text: PLAN, meta: { state: "pending", checkCommand: "full", tasks } });
  const settled = (...s: string[]) => new Promise<void>((resolve) => events.on("ticket", (x: Ticket) => s.includes(x.status) && x.id === "t-1" && resolve()));
  return { dir, store, lab, prompts, calls, commands, recorded, events, settled, view: () => lab.view(store.getTicket("t-1")!) as Record<string, any>, log: () => git(dir, "log", "--format=%s").split("\n") };
}

test("two items build in one run as today", async () => {
  const s = scenario(2);
  const done = s.settled("done");
  s.lab.reviewPlan("t-1", true, "");
  await done;
  assert.equal(s.prompts.length, 1, "one build run");
  assert.deepEqual(s.commands, ["full"]);
  assert.deepEqual(s.log(), ["base"]);
  assert.equal(s.view().taskProgress, null);
  assert.ok(!s.prompts[0].includes("<tasks>"));
});

test("four items: four fresh sessions, item checks, four commits, full check once, review sees all", async () => {
  const s = scenario(4);
  const done = s.settled("done");
  s.lab.reviewPlan("t-1", true, "");
  await done;
  const builds = s.calls.filter((c) => !(c.outputFormat as any)?.schema);
  assert.equal(builds.length, 4);
  assert.ok(builds.every((c) => c.resume === undefined), "each item in a fresh session");
  assert.deepEqual(s.commands, ["check 1", "check 2", "check 3", "check 4", "full"]);
  assert.deepEqual(s.log().slice(0, 4), [1, 2, 3, 4].map((n) => `sdlcopilot: t-1 item ${n}/4: Step ${n}`).reverse());
  assert.deepEqual(git(s.dir, "ls-files").split("\n").sort(), ["README.md", "f1.txt", "f2.txt", "f3.txt", "f4.txt"]);
  assert.ok(s.prompts[1].includes("Do only item 2: Step 2") && s.prompts[1].includes("Did item 1."), "progress carries the earlier note");
  const scopes = s.store.listItems("t-1").filter((i) => i.kind === "check").map((i) => i.meta.scope);
  assert.deepEqual(scopes, ["item 1", "item 2", "item 3", "item 4", "full check"]);
  const md = renderVerification(s.store.getTicket("t-1")!, s.store.listItems("t-1"))!;
  assert.match(md, /\| item 2 \|/);
  assert.match(md, /\| full check \|/);
  assert.ok(s.recorded.includes("item 4 of 4 done"));
  assert.ok(Math.abs(s.store.getTicket("t-1")!.costUsd - 0.4) < 1e-9, "cost sums the four runs");
});

test("item 3 check fails: a fix in its session, then item 4", async () => {
  const s = scenario(5, { checks: [PASS, PASS, FAIL, PASS] });
  const stopped = s.settled("done");
  s.lab.reviewPlan("t-1", true, "");
  await stopped;
  const fix = s.calls.findIndex((c) => c.resume !== undefined);
  assert.ok(fix > 0, "a fix run resumed item 3's session");
  assert.match(s.prompts[fix], /expected 5, got -1/);
  assert.deepEqual(s.commands.slice(0, 5), ["check 1", "check 2", "check 3", "check 3", "check 4"]);
  assert.ok(s.log().includes("sdlcopilot: t-1 item 3/5: Step 3"));
});

test("fix rounds exhausted: checks_failed, stopped at item 3 of 5", async () => {
  const s = scenario(5, { checks: [PASS, PASS, FAIL, FAIL, FAIL, FAIL] });
  s.store.db.prepare("SELECT 1").get();
  const stopped = s.settled("checks_failed");
  s.lab.reviewPlan("t-1", true, "");
  await stopped;
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(s.view().taskProgress, { n: 3, total: 5, title: "Step 3", stopped: true });
  assert.ok(s.recorded.includes("stopped at item 3 of 5"));
  assert.equal(s.log().length, 3, "items 1 and 2 are committed, 3 is not");
});

test("MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4", async () => {
  const s = scenario(6, { run: (item, o) => (item === 4 && !o.resume ? limit : undefined) });
  const failed = s.settled("failed");
  s.lab.reviewPlan("t-1", true, "");
  await failed;
  await new Promise((r) => setTimeout(r, 20));
  const fours = s.prompts.filter((p) => p.includes("Do only item 4"));
  assert.equal(fours.length, 2, "the run and one continuation");
  assert.match(fours[1], /Continue it\./);
  assert.ok(s.calls.every((c) => c.resume === undefined));
  assert.equal(s.view().taskProgress.stopped, true);
  assert.equal(s.view().taskProgress.n, 4);
  const before = s.log();
  // Your message resumes the same item; items 1 to 3 don't run again.
  const done = s.settled("checks_failed", "done");
  s.lab.enqueue("t-1", "Try again, smaller.", { resume: true });
  await done;
  assert.ok(s.prompts.some((p) => p === "Try again, smaller."), "the message is item 4's next run");
  assert.equal(s.prompts.filter((p) => p.includes("Do only item 1")).length, 1);
  assert.deepEqual(s.log().slice(-before.length), before, "earlier commits are unchanged");
  assert.ok(s.commands.includes("check 4"));
});

test("an item with no changes is done with no commit; tasks.md says so", async () => {
  const s = scenario(3, { noChange: [2] });
  const done = s.settled("done");
  s.lab.reviewPlan("t-1", true, "");
  await done;
  assert.equal(s.log().length, 3, "base + items 1 and 3");
  const rows = s.store.db.prepare("SELECT n, state, commit_sha FROM ticket_tasks ORDER BY n").all() as any[];
  assert.deepEqual(rows.map((r) => [r.state, r.commit_sha === null]), [["done", false], ["done", true], ["done", false]]);
});

test("noteOf and renderProgress", () => {
  assert.equal(noteOf("First paragraph.\n\nSecond."), "First paragraph.");
  assert.equal(noteOf("x".repeat(400)).length, 301);
  assert.match(noteOf("Did it.\n\n## Decided without you\n- chose A\n- chose B"), /Did it\.\n\n## Decided without you\n- chose A\n- chose B/);
  const rows: Row[] = [
    { n: 1, title: "A", state: "done", commit: "abcdef123456", check: "passed", note: "Did A.", continued: false },
    { n: 2, title: "B", state: "done", commit: null, check: "none", note: "", continued: false },
    { n: 3, title: "C", state: "in_progress", commit: null, check: null, note: "", continued: false },
  ];
  const md = renderProgress({ title: "T" } as Ticket, rows, 3)!;
  assert.match(md, /Progress: 2 of 3 done/);
  assert.match(md, /\| 1 \| A \| done \| abcdef1 \| passed \|/);
  assert.match(md, /\| 2 \| B \| done \| no changes \| none \|/);
  assert.match(md, /\| 3 \| C \| in progress \| - \| - \|/);
  assert.match(md, /### Item 1: A\n\nDid A\./);
});

test("renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row", () => {
  const rows: Row[] = [{ n: 1, title: "a\\|b | c\\", state: "pending", commit: null, check: null, note: "", continued: false }];
  const md = renderProgress({ title: "T" } as Ticket, rows, 1)!;
  assert.ok(md.includes("| 1 | a\\\\\\|b \\| c\\\\ | pending |"), md);
});
