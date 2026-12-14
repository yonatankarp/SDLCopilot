import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore: browser module, plain JS
import { keepDecisions } from "../../public/js/core/keep.js";

const node = (decision: boolean) => ({ classList: { contains: (c: string) => decision && c === "decision" } });
const item = (id: string, meta: Record<string, unknown> = { state: "pending" }) => ({ id, kind: "request", text: "", meta });

test("keepDecisions: a card still waiting, from an unchanged item, keeps its node", () => {
  const a = node(true), b = node(true);
  const first = keepDecisions(new Map(), [item("1")], [a]);
  const second = keepDecisions(first.kept, [item("1")], [b]);
  assert.equal(second.nodes[0], a);
});

test("keepDecisions: a changed item gets its fresh node", () => {
  const a = node(true), b = node(true);
  const first = keepDecisions(new Map(), [item("1")], [a]);
  const second = keepDecisions(first.kept, [item("1", { state: "pending", why: "x" })], [b]);
  assert.equal(second.nodes[0], b);
  assert.equal(second.kept.get("1").node, b);
});

test("keepDecisions: a resolved card renders fresh and is forgotten", () => {
  const a = node(true), b = node(false), c = node(true);
  const first = keepDecisions(new Map(), [item("1")], [a]);
  const second = keepDecisions(first.kept, [item("1", { state: "answered" })], [b]);
  assert.equal(second.nodes[0], b);
  assert.equal(second.kept.size, 0);
  const third = keepDecisions(second.kept, [item("1")], [c]);
  assert.equal(third.nodes[0], c);
});

test("keepDecisions: a card that isn't waiting for you is never kept", () => {
  const r = keepDecisions(new Map(), [item("1"), item("2")], [node(false), node(false)]);
  assert.equal(r.kept.size, 0);
});

test("keepDecisions: two waiting cards keep their own nodes", () => {
  const a = node(true), b = node(true);
  const first = keepDecisions(new Map(), [item("1"), item("2")], [a, b]);
  const second = keepDecisions(first.kept, [item("1"), item("2")], [node(true), node(true)]);
  assert.deepEqual(second.nodes, [a, b]);
  assert.equal(second.nodes[0], a);
  assert.equal(second.nodes[1], b);
});

test("keepDecisions: an item gone from the list is forgotten", () => {
  const first = keepDecisions(new Map(), [item("a"), item("b")], [node(true), node(true)]);
  const second = keepDecisions(first.kept, [item("a")], [node(true)]);
  assert.deepEqual([...second.kept.keys()], ["a"]);
  assert.equal(first.kept.size, 2);
});
