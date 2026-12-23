import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore: browser module, plain JS
import { keepOne } from "../../public/js/core/keep.js";

const waiting = (meta: Record<string, unknown> = { state: "pending" }) => ({ status: "needs_input", item: { id: "1", kind: "request", text: "", meta } });

test("keepOne: a screen still waiting on an unchanged item keeps its node", () => {
  const first = keepOne(null, waiting(), "a");
  assert.equal(keepOne(first.kept, waiting(), "b").node, "a");
});

test("keepOne: a changed item gets the fresh node, and keeps that one", () => {
  const first = keepOne(null, waiting(), "a");
  const second = keepOne(first.kept, waiting({ state: "pending", why: "x" }), "b");
  assert.equal(second.node, "b");
  assert.equal(keepOne(second.kept, waiting({ state: "pending", why: "x" }), "c").node, "b");
});

test("keepOne: a screen that waits on nothing renders fresh and forgets the kept node", () => {
  const first = keepOne(null, waiting(), "a");
  const second = keepOne(first.kept, null, "b");
  assert.deepEqual(second, { node: "b", kept: null });
  assert.equal(keepOne(second.kept, waiting(), "c").node, "c");
});

test("keepOne: the same item in another status is another screen", () => {
  const first = keepOne(null, waiting(), "a");
  assert.equal(keepOne(first.kept, { ...waiting(), status: "failed" }, "b").node, "b");
});
