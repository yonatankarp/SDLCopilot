import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Action, Agent, AgentEvent, AgentRequest, AgentResult, AgentRun, Ruling } from "../../src/core/agent.ts";
import { decide } from "../../src/core/permissions.ts";
import type { Move } from "./fake.ts";

/** What every adapter owes the lab, whichever agent is behind it. make: the adapter over a model that plays `moves`. */
export function contract(name: string, make: (moves: Move[]) => Agent): void {
  const worktree = () => fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-contract-")));
  const request = (over: Partial<AgentRequest> = {}): AgentRequest => ({
    prompt: "p", model: "m", effort: "low", abilities: ["read", "change"], maxTurns: 5, maxBudgetUsd: 1, cwd: worktree(), signal: new AbortController().signal,
    rule: async () => ({ allow: true }), ...over,
  });
  const collect = async (run: AgentRun, each: (ev: AgentEvent) => void = () => {}) => {
    const events: AgentEvent[] = [];
    for await (const ev of run) { events.push(ev); each(ev); if (ev.type === "result") break; }
    return { events, result: events.at(-1) as AgentResult, session: events.flatMap((e) => (e.type === "session" ? [e.id] : [])).at(-1)! };
  };
  const ruled = (ruling: Ruling) => {
    const asked: Action[] = [];
    return { asked, rule: async (a: Action) => (asked.push(a), ruling) };
  };

  test(`${name}: an allowed change happens; a denied one doesn't, and the agent hears why`, async () => {
    const r = request();
    const yes = ruled({ allow: true });
    const did = await collect(make([{ write: "a.txt", content: "x" }]).start({ ...r, rule: yes.rule }));
    assert.equal(fs.readFileSync(path.join(r.cwd!, "a.txt"), "utf8"), "x");
    assert.equal(yes.asked.length, 1);
    const a = yes.asked[0];
    assert.ok(a.type === "change" && a.path === "a.txt" && a.content === "x", "the rule sees a change of that file, not a vendor's tool");
    assert.ok(did.events.some((e) => e.type === "action" && e.action.type === "change"), "and so does whoever watches the run");

    const no = ruled({ allow: false, message: "Not that file." });
    const didNot = await collect(make([{ write: "b.txt", content: "x" }]).start({ ...r, rule: no.rule }));
    assert.equal(no.asked.length, 1);
    assert.ok(!fs.existsSync(path.join(r.cwd!, "b.txt")));
    assert.ok(didNot.events.some((e) => e.type === "actionResult" && e.isError && e.text.includes("Not that file.")));
  });

  test(`${name}: without a rule nothing is allowed`, async () => {
    const r = request({ rule: undefined });
    await collect(make([{ write: "a.txt", content: "x" }]).start(r));
    assert.ok(!fs.existsSync(path.join(r.cwd!, "a.txt")));
  });

  test(`${name}: an action it can't classify reaches the lab as "other", which asks`, async () => {
    const r = request();
    const { asked, rule } = ruled({ allow: false, message: "no" });
    await collect(make([{ unknown: "LaunchRocket" }]).start({ ...r, rule }));
    assert.deepEqual(asked.map((a) => [a.type, a.tool]), [["other", "LaunchRocket"]]);
    assert.equal(decide(asked[0], r.cwd!), "ask");
  });

  test(`${name}: a phase that only reads can't write, even when a rule would allow it`, async () => {
    const r = request({ abilities: ["read"] });
    await collect(make([{ write: "a.txt", content: "x" }]).start(r));
    assert.ok(!fs.existsSync(path.join(r.cwd!, "a.txt")));
  });

  test(`${name}: a run over its budget stops there, with what it cost`, async () => {
    const r = request({ maxBudgetUsd: 0.05 });
    const { result } = await collect(make([{ spend: 0.03 }, { spend: 0.03 }, { write: "late.txt", content: "x" }]).start(r));
    assert.equal(result.stop, "budget");
    assert.ok(Math.abs(result.costUsd - 0.06) < 1e-9, `cost ${result.costUsd}`);
    assert.ok(!fs.existsSync(path.join(r.cwd!, "late.txt")), "nothing after it");
  });

  test(`${name}: what it reads is a read of that file, with what it saw`, async () => {
    const r = request({ abilities: ["read"] });
    fs.writeFileSync(path.join(r.cwd!, "math.js"), "export const one = 1;\n");
    const { events } = await collect(make([{ read: "math.js" }]).start(r));
    const read = events.find((e) => e.type === "action");
    assert.ok(read?.type === "action" && read.action.type === "read" && read.action.path === "math.js");
    assert.ok(events.some((e) => e.type === "actionResult" && e.id === read.id && !e.isError && e.text.includes("export const one = 1;")));
  });

  test(`${name}: it ends with its words and its answer`, async () => {
    const { events, result } = await collect(make([{ say: "Looked." }, { answer: { ok: true } }]).start(request({ schema: { type: "object" } })));
    assert.ok(events.some((e) => e.type === "text" && e.kind === "assistant" && e.text === "Looked."));
    assert.deepEqual([result.stop, result.output], ["finished", { ok: true }]);
  });

  if (make([]).can.includes("resume"))
    test(`${name}: a resumed run is the same session, and reports its own cost only`, async () => {
      const agent = make([{ spend: 0.02 }]);
      const first = await collect(agent.start(request()));
      assert.ok(first.session);
      assert.ok(Math.abs(first.result.costUsd - 0.02) < 1e-9);
      const again = await collect(agent.start(request({ resume: { session: first.session, costUsd: first.result.costUsd } })));
      assert.equal(again.session, first.session);
      assert.ok(Math.abs(again.result.costUsd - 0.02) < 1e-9, `not the session's 0.04: ${again.result.costUsd}`);
    });

  test(`${name}: interrupt ends it with a result that has the cost so far`, async () => {
    const r = request();
    const run = make([{ spend: 0.02 }, { say: "Working." }, { wait: true }, { write: "late.txt", content: "x" }]).start(r);
    const { result } = await collect(run, (ev) => { if (ev.type === "text" || ev.type === "delta") void run.interrupt!(); });
    assert.equal(result.stop, "cancelled");
    assert.ok(Math.abs(result.costUsd - 0.02) < 1e-9);
    assert.ok(!fs.existsSync(path.join(r.cwd!, "late.txt")));
  });

  test(`${name}: an abort ends it at once`, async () => {
    const abort = new AbortController();
    const r = request({ signal: abort.signal });
    const run = make([{ wait: true }, { write: "late.txt", content: "x" }]).start(r);
    setTimeout(() => abort.abort(), 20);
    await collect(run).catch(() => {}); // it may throw or end: either way it is over
    assert.ok(!fs.existsSync(path.join(r.cwd!, "late.txt")));
  });
}
