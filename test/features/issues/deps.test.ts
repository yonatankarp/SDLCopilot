import { test } from "node:test";
import assert from "node:assert/strict";
import type { Gh } from "../../../src/core/git.ts";
import { bodyBlockers, listIssues } from "../../../src/features/issues/github.ts";
// @ts-expect-error: the page's plain JS module, no types
import { graphLayout, orderBacklog } from "../../../public/js/features/issues/deps.js";

test("a body's blockers: 'depends on' and 'blocked by', lists, other repos; nothing else", () => {
  assert.deepEqual(bodyBlockers("o/r", "Depends on #12.\nAlso blocked by x/y#3, #4 and #5 & #6"), ["o/r#12", "x/y#3", "o/r#4", "o/r#5", "o/r#6"]);
  assert.deepEqual(bodyBlockers("o/r", "Fixes #2, see #3. Not blocked by anything; depends on how you look at it"), []);
});

test("listIssues: one GraphQL query; open GitHub links and body references, without duplicates or itself", async () => {
  const gh: Gh = async (args) => {
    assert.deepEqual(args.slice(0, 2), ["api", "graphql"]);
    assert.ok(args.includes("owner=o") && args.includes("name=r"));
    return JSON.stringify({ data: { repository: { issues: { nodes: [{
      number: 7, title: "T", body: "Blocked by #2 and #7", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z", author: { login: "ana" }, labels: { nodes: [{ name: "bug" }] },
      blockedBy: { nodes: [{ number: 2, state: "OPEN", repository: { nameWithOwner: "o/r" } }, { number: 1, state: "CLOSED", repository: { nameWithOwner: "o/r" } }, { number: 9, state: "OPEN", repository: { nameWithOwner: "x/y" } }] },
    }] } } } });
  };
  assert.deepEqual(await listIssues(gh, "o/r", "/r"), [{
    number: 7, title: "T", author: "ana", labels: ["bug"], association: "NONE", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z", body: "Blocked by #2 and #7", blockedBy: ["o/r#2", "x/y#9"],
  }]);
});

const issue = (n: number, blockedBy: number[] = [], extra: { labels?: string[]; createdAt?: string } = {}) =>
  ({ key: `o/r#${n}`, number: n, blockedBy: blockedBy.map((b) => `o/r#${b}`), labels: extra.labels ?? [], createdAt: extra.createdAt ?? `2026-01-${String(n).padStart(2, "0")}` });
const keys = (list: { key: string }[]) => list.map((i) => Number(i.key.split("#")[1]));

test("the order: blockers first; then what unblocks most, a bug, the oldest", () => {
  const out = orderBacklog([issue(1), issue(2, [3]), issue(3), issue(4, [3]), issue(5, [], { labels: ["bug"] }), issue(6, [99])]);
  // 3 unblocks two; then 5, a bug; then by age, 2 and 4 free once 3 is placed; 6's blocker isn't open in the backlog.
  assert.deepEqual(keys(out), [3, 5, 1, 2, 4, 6]);
  assert.deepEqual(out.map((i: any) => [i.ready, i.blockers]), [[true, []], [true, []], [true, []], [false, ["o/r#3"]], [false, ["o/r#3"]], [true, []]]);
  assert.ok(out.every((i: any) => !i.cycle));
});

test("a cycle is flagged on its issues, goes last with what waits on it, and doesn't stop the rest", () => {
  const out = orderBacklog([issue(1, [2]), issue(2, [1]), issue(3, [1]), issue(4)]);
  assert.deepEqual(keys(out), [4, 1, 2, 3]);
  assert.deepEqual(out.map((i: any) => i.cycle), [false, true, true, false]);
  assert.deepEqual(orderBacklog([issue(1, [1])]).map((i: any) => [i.ready, i.cycle]), [[true, false]], "an issue naming itself isn't blocked");
});

test("repo names match whatever their case", () => {
  const out = orderBacklog([{ ...issue(2), blockedBy: ["O/R#1"] }, { ...issue(1), key: "O/r#1" }]);
  assert.deepEqual(out.map((i: any) => [i.key, i.blockers]), [["o/r#1", []], ["o/r#2", ["o/r#1"]]]);
});

test("graph: every issue, a column per depth, a cycle and what waits on it in a last column", () => {
  const g = graphLayout(orderBacklog([issue(1), issue(2, [1]), issue(3, [2, 1]), issue(4), issue(5, [6]), issue(6, [5]), issue(7, [5])]));
  const at = Object.fromEntries(g.nodes.map((n: { key: string; col: number; row: number }) => [keys([n])[0], [n.col, n.row]]));
  assert.deepEqual(at, { 1: [0, 0], 2: [1, 0], 3: [2, 0], 4: [0, 1], 5: [3, 0], 6: [3, 1], 7: [3, 2] });
  assert.equal(g.cols, 4);
  assert.equal(g.rows, 3);
  assert.deepEqual(g.edges.filter((e: { to: string }) => e.to === "o/r#3"), [{ from: "o/r#2", to: "o/r#3" }, { from: "o/r#1", to: "o/r#3" }]);
  // No links: each issue on its own in the first column. hide leaves out an unlinked one, never a linked one.
  const free = graphLayout(orderBacklog([issue(1), issue(2)]));
  assert.deepEqual(free.nodes.map((n: { col: number; row: number }) => [n.col, n.row]), [[0, 0], [0, 1]]);
  assert.deepEqual([free.edges, free.cols, free.rows], [[], 1, 2]);
  const hidden = graphLayout(orderBacklog([issue(1), issue(2, [1]), issue(3)]), () => true);
  assert.deepEqual(keys(hidden.nodes), [1, 2]);
});
