import { test } from "node:test";
import assert from "node:assert/strict";
import { HttpError } from "../../../src/core/http.ts";
import { CORE_STATUSES } from "../../../src/core/statuses.ts";
import type { Feature } from "../../../src/core/feature.ts";
import { openStore } from "../../../src/core/store.ts";
import { report } from "../../../src/features/report/index.ts";
import { createTicket, MODELS } from "../../lab.ts";

const day = (d: number) => Date.UTC(2026, 11, d, 12);
function setup(now = () => day(20)) {
  const store = openStore(":memory:");
  const add = (id: string, repo: string, createdAt: number, status = "done") =>
    createTicket(store, { id, repo, baseBranch: "main", prUrl: null, title: id, prompt: "p", models: MODELS, status: status as any, phase: "build", branch: "b", worktree: "/tmp/w", sessionId: null, checkCommand: "", costUsd: 0, priorCostUsd: 0, createdAt });
  const feature = report({ now })({ store, statuses: CORE_STATUSES } as any) as Feature;
  const get = (qs: string) => (feature.routes![0].handle as any)({ url: new URL(`http://x/api/report?${qs}`) });
  return { store, add, feature, get };
}

test("filters by repo and date: AC9", () => {
  const { add, get } = setup();
  add("a1", "/r/a", day(1)); add("a2", "/r/a", day(5)); add("a3", "/r/a", day(10)); add("b1", "/r/b", day(5));
  const out = get(`repo=${encodeURIComponent("/r/a")}&from=2026-12-01&to=2026-12-05`);
  assert.deepEqual(out.rows.map((r: any) => r.id), ["a2", "a1"]);
  assert.deepEqual(out.repos, ["/r/a", "/r/b"]);
  assert.equal(out.summary.count, 2);
  assert.equal(out.summary.totals.runs, out.rows.reduce((s: number, r: any) => s + r.runs, 0));
  assert.equal(get("").rows.length, 4);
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
