import { test } from "node:test";
import assert from "node:assert/strict";
import { HttpError } from "../../../src/core/http.ts";
import { CORE_STATUSES } from "../../../src/core/statuses.ts";
import type { Feature } from "../../../src/core/feature.ts";
import { openStore } from "../../../src/core/store.ts";
import { report } from "../../../src/features/report/index.ts";
import { createTicket } from "../../lab.ts";

const day = (d: number) => Date.UTC(2026, 11, d, 12);
function setup(now = () => day(20)) {
  const store = openStore(":memory:");
  const add = (id: string, repo: string, createdAt: number, status = "done") =>
    createTicket(store, { id, repo, title: id, status: status as any, branch: "b", worktree: "/tmp/w", checkCommand: "", createdAt });
  const feature = report({ now })({ store, statuses: CORE_STATUSES } as any) as Feature;
  const get = (qs: string) => (feature.routes![0].handle as any)({ url: new URL(`http://x/api/report?${qs}`) });
  return { store, add, feature, get };
}

test("filters by repo and date: AC9", () => {
  const { store, add, get } = setup();
  add("a1", "/r/a", day(1)); add("a2", "/r/a", day(5)); add("a3", "/r/a", day(10)); add("b1", "/r/b", day(5));
  // Real history on every ticket, different on each, so the totals are non-trivial: a status log (agent, you, queued time),
  // runs with cost, and tool asks.
  let n = 0;
  const give = (id: string, createdAt: number, log: [string, number][], runs: number[], asks: number) => {
    store.db.prepare("DELETE FROM status_log WHERE ticket_id = ?").run(id);
    for (const [status, at] of log) store.db.prepare("INSERT INTO status_log VALUES (?, ?, ?)").run(id, status, createdAt + at);
    store.updateTicket(id, { costUsd: runs.reduce((s, c) => s + c, 0) });
    runs.forEach((costUsd, i) => store.saveItem({ id: `i${++n}`, ticketId: id, kind: "run", text: "", ts: createdAt + 1000 * (i + 1), meta: { phase: "build", run: "build", tier: "balanced", effort: "high", model: "sonnet", startedAt: createdAt + 1000 * (i + 1), turns: 2, costUsd } }));
    for (let i = 0; i < asks; i++) {
      store.saveItem({ id: `i${++n}`, ticketId: id, kind: "tool", text: "Bash", ts: createdAt + 5000 + i, meta: { tool: "Bash", input: {}, toolUseId: `${id}-${i}` } });
      store.saveItem({ id: `i${++n}`, ticketId: id, kind: "tool_result", text: "ok", ts: createdAt + 5001 + i, meta: { toolUseId: `${id}-${i}`, decision: "asked you" } });
    }
  };
  const M = 60_000;
  give("a1", day(1), [["queued", 0], ["running", M], ["needs_input", 11 * M], ["running", 13 * M]], [0.25, 0.5], 2);
  give("a2", day(5), [["queued", 0], ["running", 2 * M], ["needs_input", 5 * M]], [0.75], 1);
  give("a3", day(10), [["running", 0]], [2], 3);
  give("b1", day(5), [["running", 0]], [4], 4);

  const out = get(`repo=${encodeURIComponent("/r/a")}&from=2026-12-01&to=2026-12-05`);
  assert.deepEqual(out.rows.map((r: any) => r.id), ["a2", "a1"]);
  assert.deepEqual(out.repos, ["/r/a", "/r/b"]);
  assert.equal(out.summary.count, 2);
  // Every total is the sum of the returned rows, and none of them is the all-zero case.
  for (const k of ["agent", "lab", "you", "ci", "queued", "asks", "runs", "cost"]) {
    const sum = out.rows.reduce((s: number, r: any) => s + r[k], 0);
    assert.ok(Math.abs(out.summary.totals[k] - sum) < 1e-9, `${k}: ${out.summary.totals[k]} vs ${sum}`);
  }
  assert.deepEqual([out.summary.totals.runs, out.summary.totals.asks, out.summary.totals.cost], [3, 3, 1.5]);
  assert.ok(out.summary.totals.agent > 0 && out.summary.totals.queued > 0, "time is counted");
  // The filtered-out tickets (a3 by date, b1 by repo) add nothing.
  assert.equal(get("").rows.length, 4);
  assert.equal(get("").summary.totals.runs, 3 + 1 + 1);
});

test("no match: AC12", () => {
  const { add, get } = setup();
  add("a1", "/r/a", day(1));
  const out = get("repo=/nope");
  assert.equal(out.summary.count, 0);
  assert.deepEqual(out.rows, []);
});

test("bad date gives 400", () => {
  const { get } = setup();
  assert.throws(() => get("from=12/01/2026"), (e: unknown) => e instanceof HttpError && e.status === 400);
});

test("a running ticket grows and is active: AC11", () => {
  let t = day(20);
  const { add, get } = setup(() => t);
  add("r1", "/r/a", day(19), "running");
  const first = get("").rows[0];
  t += 60_000;
  const second = get("").rows[0];
  assert.equal(second.active, true);
  assert.equal(second.agent - first.agent, 60_000);
});

test("artifacts gives report.md", () => {
  const { store, add, feature } = setup();
  add("a1", "/r/a", day(1));
  const files = feature.artifacts!(store.getTicket("a1")!, []);
  assert.match(files["report.md"]!, /^# Report:/);
});

test("tiers per phase follow the repo and date filters (AC8)", () => {
  const { store, add, get } = setup();
  add("a1", "/r/a", day(1)); add("a2", "/r/a", day(5)); add("b1", "/r/b", day(5)); add("a3", "/r/a", day(6));
  let n = 0;
  const build = (id: string, createdAt: number, tier: string) =>
    store.saveItem({ id: `t${++n}`, ticketId: id, kind: "run", text: "", ts: createdAt + 1000, meta: { phase: "build", run: "build", tier, effort: "high", model: "m", startedAt: createdAt + 1000, turns: 1, costUsd: 0.5, fixKind: null } });
  build("a1", day(1), "strong"); build("a2", day(5), "balanced"); build("b1", day(5), "fast");
  const filtered = get(`repo=${encodeURIComponent("/r/a")}&from=2026-12-05`);
  const groups = filtered.summary.tiers;
  assert.deepEqual(groups.map((g: any) => g.phase), ["build"]);
  assert.deepEqual(groups[0].rows.map((r: any) => r.tier), ["balanced"]);
  assert.deepEqual(get("").summary.tiers[0].rows.map((r: any) => r.tier), ["strong", "balanced", "fast"]);
  assert.deepEqual(get(`repo=${encodeURIComponent("/r/a")}&from=2026-12-06`).summary.tiers, []);
});
