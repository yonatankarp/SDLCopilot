import { test } from "node:test";
import assert from "node:assert/strict";

// The page's store, in Node: a hidden document redraws on a timer instead of a frame.
Object.assign(globalThis, { document: { hidden: true }, localStorage: { getItem: () => null } });
// @ts-ignore: browser module, plain JS
const { onRedraw, redraw, setItem, setTicket, state } = await import("../../public/js/core/state.js");

const drawn: string[] = [];
for (const part of ["items", "ticket", "board"]) onRedraw(part, () => drawn.push(part));
const frame = () => new Promise((r) => setTimeout(r, 80));

test("changes in one turn draw each part once, board then ticket then items", async () => {
  drawn.length = 0;
  state.selectedId = "t1";
  setTicket({ id: "t1", status: "running" });
  setItem({ id: "i1", ticketId: "t1", kind: "tool", meta: {} });
  redraw("board");
  assert.deepEqual(drawn, [], "nothing is drawn before the frame");
  await frame();
  assert.deepEqual(drawn, ["board", "ticket", "items"]);
});

test("another ticket's change redraws the board only; another ticket's item is dropped", async () => {
  drawn.length = 0;
  const rev = state.itemsRev;
  setTicket({ id: "t2", status: "queued" });
  setItem({ id: "i2", ticketId: "t2", kind: "tool", meta: {} });
  await frame();
  assert.deepEqual(drawn, ["board"]);
  assert.equal(state.itemsRev, rev);
});

test("an item changed in place replaces its copy and counts as a change", async () => {
  const rev = state.itemsRev;
  setItem({ id: "i1", ticketId: "t1", kind: "tool", meta: { done: true } });
  assert.equal(state.items.filter((i: { id: string }) => i.id === "i1").length, 1);
  assert.deepEqual(state.items.find((i: { id: string }) => i.id === "i1").meta, { done: true });
  assert.equal(state.itemsRev, rev + 1);
  await frame();
});
