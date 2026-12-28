import { test } from "node:test";
import assert from "node:assert/strict";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import { type QueryFn } from "../../../src/agents/claude/index.ts";
import { openStore, type Ticket } from "../../../src/core/store.ts";
import { issues } from "../../../src/features/issues/index.ts";
import { keywords, normPath, pathsIn, rank, STOP_WORDS, type Stored } from "../../../src/features/memory/match.ts";
import { memory } from "../../../src/features/memory/index.ts";
import { retro } from "../../../src/features/retro/index.ts";
import { shipping } from "../../../src/features/ship/index.ts";
import { createTicket, makeLab, msg, result, until } from "../../lab.ts";

const REPO = "/repo";
type Over = Partial<Ticket> & { prompt?: string };

function setup() {
  const store = openStore(":memory:");
  let on = true;
  const changed: Record<string, string[]> = {};
  const prompts: (string | undefined)[] = [];
  const query: QueryFn = ({ options }: { options: Options }) => {
    prompts.push(options.systemPrompt as string | undefined);
    return (async function* () {
      yield msg({ type: "system", subtype: "init", session_id: "s-1", tools: [], skills: [], slash_commands: [], mcp_servers: [], model: "m" });
      yield result(0.01);
    })();
  };
  const settings = { get enabled() { return on; }, changedFiles: async (t: Ticket) => changed[t.id] ?? [] };
  const lab = makeLab({
    store, query,
    more: [
      shipping({ gh: async () => "", diff: () => "", pollMin: 0 }),
      issues({ gh: async () => "", allowed: () => true }),
      retro({ enabled: false, open: () => { throw new Error("no"); }, readInstructions: () => ({ files: [] }) as never, baseRef: () => "main" }),
      memory(settings),
    ],
  });
  const mem = (async () => memory(settings)(lab.core))();
  const sys = (p: string | undefined) => (typeof p === "string" ? p : JSON.stringify(p ?? ""));

  const merged = async (id: string, repo: string, title: string, files: string[], items: { kind: string; text: string; meta?: Record<string, unknown> }[], status = "merged", over: Over = {}) => {
    createTicket(store, { id, repo, title, status: "done", worktree: `/wt/${id}`, ...over });
    for (const i of items) lab.addItem(id, { kind: i.kind, text: i.text, meta: i.meta ?? {} } as never);
    changed[id] = files;
    await (await mem).on!.settled!(id, "done");
    lab.core.setStatus(id, status);
  };
  const review = (file: string, title: string, round = 1, detail = "detail") => ({ kind: "review", text: "review", meta: { round, findings: [{ severity: "blocking", file, title, detail }] } });
  const recall = async (ticket: Ticket, phase: string, job: Record<string, unknown> = {}) => {
    const m = await mem;
    return (await m.session!({ ticket, phase: { name: phase }, job: { ticketId: ticket.id, prompt: "", counters: {}, ...job }, fresh: true } as never))?.instructions ?? "";
  };
  const open = (id: string, over: Over = {}) => {
    createTicket(store, { id, repo: REPO, title: "Some work", prompt: "do it", worktree: `/wt/${id}`, ...over });
    return store.getTicket(id)!;
  };
  const run = async (id: string, over: Over = {}, plan?: string) => {
    createTicket(store, { id, repo: REPO, title: "Some work", prompt: "do it", worktree: `/wt/${id}`, status: "queued", phase: "build", ...over });
    if (plan) lab.addItem(id, { kind: "plan", text: plan, meta: {} } as never);
    const before = prompts.length;
    lab.enqueue(id, "go");
    await until(() => store.getTicket(id)!.status === "done", `${id} done`);
    const added = (store.listItems(id).filter((i) => i.kind === "run").at(-1)?.meta.loaded as { added: { feature: string }[] } | undefined)?.added ?? [];
    return { system: sys(prompts.at(-1)), ran: prompts.length > before, added };
  };
  const rows = () => store.db.prepare("SELECT * FROM memory_item ORDER BY id").all() as Record<string, unknown>[];
  return { store, lab, mem, merged, review, recall, open, run, rows, setOn: (v: boolean) => { on = v; } };
}

test("AC1: a merged ticket's review finding reaches a later build session in the same repo that touches the same file", async () => {
  const s = setup();
  await s.merged("t-a", REPO, "Upload retry", [], [s.review("src/a.ts", "Retry loop never stops", 1, "the loop ignores the limit")]);
  const r = await s.run("t-b", { title: "Other thing" }, "## Goal\nChange `src/a.ts` now.");
  assert.match(r.system, /Retry loop never stops/);
  assert.match(r.system, /t-a/);
  assert.match(r.system, /review round 1/);
  assert.ok(r.added.some((a) => a.feature === "memory"));
});

test("AC2: another repo or unrelated files: no memory section, no \"Added by memory\"", async () => {
  const s = setup();
  await s.merged("t-a", REPO, "Upload retry", ["src/a.ts"], [s.review("src/a.ts", "Retry loop never stops")]);
  const c = await s.run("t-c", { repo: "/other" }, "Change src/a.ts");
  assert.doesNotMatch(c.system, /Notes from past merged tickets/);
  assert.ok(!c.added.some((a) => a.feature === "memory"));
  s.store.db.prepare("DELETE FROM memory_item WHERE ticket_id = 't-a'").run();
  await s.merged("t-a2", REPO, "Upload retry", ["src/a.ts"], [s.review("src/a.ts", "Retry loop never stops")]);
  const d = await s.run("t-d", { title: "Other", prompt: "retry the thing" }, "Change src/b.ts");
  assert.doesNotMatch(d.system, /Notes from past merged tickets/);
  assert.ok(!d.added.some((a) => a.feature === "memory"));
});

test("AC3: a security finding, a CI fix run and a failed check are each recalled with kind and reference", async () => {
  const s = setup();
  await s.merged("t-a", REPO, "T", ["src/a.ts"], [
    { kind: "security", text: "sec", meta: { round: 1, findings: [{ severity: "blocking", file: "src/a.ts", title: "Injection", exploit: "a branch name runs a command" }] } },
    { kind: "ship", text: "CI failed: lint", meta: { run: true, watch: "ci", sha: "abc" } },
    { kind: "check", text: "1 test failed", meta: { passed: false, command: "npm test", fixRound: 1 } },
  ]);
  const out = await s.recall(s.open("t-b", { prompt: "edit src/a.ts" }), "build");
  assert.match(out, /Security finding[^\n]*security round 1 finding 1/);
  assert.match(out, /CI fix[^\n]*CI failure on abc/);
  assert.match(out, /Failed check[^\n]*check \(fix round 1\)/);
});

test("AC4: eight matches give exactly 5 path matches, each naming its source; a later fix session also gets at most 5", async () => {
  const s = setup();
  await s.merged("t-a", REPO, "Upload", ["src/a.ts"], [
    ...Array.from({ length: 6 }, (_, n) => s.review("src/a.ts", `Finding number ${n}`)),
  ]);
  await s.merged("t-k", REPO, "Quiet logs", ["src/z.ts"], [
    { kind: "user", text: "first" },
    { kind: "user", text: "Please make the flaky uploader retry quietly" },
    { kind: "user", text: "Also the flaky uploader retry logging" },
  ]);
  assert.ok(s.rows().some((r) => r.ticket_id === "t-k"), "keyword-only items are stored");
  const t = s.open("t-b", { prompt: "Fix flaky uploader retry in src/a.ts" });
  const out = await s.recall(t, "build");
  const numbered = out.split("\n").filter((l) => /^\d+\. /.test(l));
  assert.equal(numbered.length, 5);
  for (const l of numbered) assert.match(l, /^\d\. Review finding from ticket t-a .*\(review round 1 finding \d\)/);
  assert.doesNotMatch(out, /ticket t-k/);
  const again = await s.recall(t, "build", { fix: true });
  assert.ok(again.split("\n").filter((l) => /^\d+\. /.test(l)).length <= 5);
});

test("AC5: cancelled, PR closed, Done on GitHub, failed and proposal tickets store nothing", async () => {
  const s = setup();
  let n = 0;
  for (const st of ["cancelled", "pr_closed", "issue_closed", "failed"]) await s.merged(`t-${st}`, REPO, "T", ["src/a.ts"], [s.review("src/a.ts", `Finding ${n++}`)], st);
  createTicket(s.store, { id: "t-prop", repo: REPO, title: "Instructions", status: "done", worktree: "/wt/p" });
  s.store.db.prepare("INSERT INTO retro_proposal (ticket_id, source_id, repo, changes) VALUES ('t-prop', 't-x', ?, '[]')").run(REPO);
  s.lab.addItem("t-prop", { kind: "review", text: "r", meta: { round: 1, findings: [{ file: "src/a.ts", title: "Proposal finding" }] } } as never);
  s.lab.core.setStatus("t-prop", "merged");
  assert.equal(s.rows().length, 0);
  assert.equal(await s.recall(s.open("t-b", { prompt: "edit src/a.ts" }), "build"), "");
});

test("AC6: spec, plan, spec revision, review fix, CI fix and PR comment sessions get memory; review and security sessions don't", async () => {
  const s = setup();
  await s.merged("t-a", REPO, "T", [], [s.review("src/a.ts", "Remembered finding")]);
  const t = s.open("t-b", { prompt: "Change src/a.ts" });
  for (const [phase, job] of [["spec", {}], ["plan", {}], ["spec", { resume: true }], ["build", { fix: true }], ["build", { fix: true, label: "fix CI" }], ["build", { fix: true, label: "address comments" }]] as const) {
    assert.match(await s.recall(t, phase, job), /Remembered finding/, `${phase} ${JSON.stringify(job)}`);
  }
  assert.equal(await s.recall(t, "review"), "");
  assert.equal(await s.recall(t, "security"), "");
});

test("AC7: keywords: flaky + uploader match, flaky alone doesn't", async () => {
  const s = setup();
  await s.merged("t-a", REPO, "Old", ["src/z.ts"], [{ kind: "user", text: "first" }, { kind: "user", text: "The flaky test needs the uploader mocked" }]);
  assert.match(await s.recall(s.open("t-e", { prompt: "Fix the flaky retry in the uploader" }), "build"), /flaky test needs the uploader/);
  assert.equal(await s.recall(s.open("t-f", { prompt: "Flaky login page" }), "build"), "");
});

test("AC8: a finding carried into round 2 is stored once as round 1; a second merge adds nothing", async () => {
  const s = setup();
  await s.merged("t-a", REPO, "T", [], [s.review("src/a.ts", "Same finding", 1), s.review("src/a.ts", "Same finding", 2)]);
  const rows = s.rows();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ref, "review round 1 finding 1");
  s.lab.core.setStatus("t-a", "done");
  s.lab.core.setStatus("t-a", "merged");
  assert.equal(s.rows().length, 1);
});

test("AC9: MEMORY off applies without a restart; RETRO off still records", async () => {
  const s = setup();
  s.setOn(false);
  await s.merged("t-off", REPO, "T", [], [s.review("src/a.ts", "While off")]);
  assert.equal(s.rows().length, 0);
  s.setOn(true);
  await s.merged("t-on", REPO, "T", [], [s.review("src/a.ts", "While on")]);
  assert.equal(s.rows().length, 1, "the retro is disabled here");
  s.setOn(false);
  assert.equal(await s.recall(s.open("t-b", { prompt: "edit src/a.ts" }), "build"), "");
});

test("AC10: secrets are redacted and long text is cut to 1,000 characters", async () => {
  const s = setup();
  await s.merged("t-a", REPO, "T", [], [
    s.review("src/a.ts", "Leaky", 1, `token ghp_${"a".repeat(36)} was logged`),
    s.review("src/a.ts", "Long", 1, "x ".repeat(1500)),
  ]);
  const out = await s.recall(s.open("t-b", { prompt: "edit src/a.ts" }), "build");
  assert.match(out, /\[redacted\]/);
  assert.doesNotMatch(out, /ghp_/);
  const long = s.rows().find((r) => String(r.text).includes("Long"))!;
  assert.ok(String(long.text).length <= 1000);
  assert.ok(String(long.text).endsWith("…"));
});

test("AC11: recall that throws leaves the run done without memory; recording that throws leaves the ticket merged with an error line", async () => {
  const s = setup();
  await s.merged("t-a", REPO, "T", [], [s.review("src/a.ts", "Finding")]);
  s.store.db.exec("DROP TABLE memory_item");
  const r = await s.run("t-b", {}, "Change src/a.ts");
  assert.doesNotMatch(r.system, /Notes from past merged tickets/);
  assert.ok(!r.added.some((a) => a.feature === "memory"));

  const q = setup();
  q.store.db.exec("DROP TABLE memory_item");
  await q.merged("t-a", REPO, "T", [], [q.review("src/a.ts", "Finding")]);
  assert.equal(q.store.getTicket("t-a")!.status, "merged");
  assert.ok(q.store.listItems("t-a").some((i) => i.kind === "error" && i.meta.memory));
});

test("pathsIn, normPath and keywords", () => {
  assert.deepEqual(pathsIn("see `src/a.ts:12` and ./b/c.js. https://github.com/x"), ["src/a.ts", "b/c.js"]);
  assert.equal(normPath("/wt/t-1/src/a.ts", "/wt/t-1"), "src/a.ts");
  assert.equal(normPath("./src\\a.ts"), "src/a.ts");
  assert.ok(STOP_WORDS.has("about"));
  assert.deepEqual([...keywords("About the Flaky uploader: fix it")].sort(), ["flaky", "uploader"]);
});

test("rank: own file before changed-files-only, more overlap first, then newer; same text from two tickets shown once from the newest", () => {
  const item = (id: number, over: Partial<Stored>): Stored => ({ id, repo: "r", ticketId: `t-${id}`, title: "x", kind: "review", ref: "ref", text: `text ${id}`, key: `k${id}`, file: null, files: [], mergedAt: id, ...over });
  const files = new Set(["a.ts", "b.ts"]);
  const out = rank([
    item(1, { files: ["a.ts"] }),
    item(2, { file: "a.ts" }),
    item(3, { files: ["a.ts", "b.ts"] }),
    item(4, { files: ["a.ts"] }),
    item(5, { key: "dup", files: ["a.ts"], mergedAt: 1 }),
    item(6, { key: "dup", files: ["a.ts"], mergedAt: 9 }),
  ], files, new Set());
  assert.deepEqual(out.map((p) => p.id), [2, 3, 6, 4, 1]);
});
