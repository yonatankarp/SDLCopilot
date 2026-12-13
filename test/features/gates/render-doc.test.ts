import { test } from "node:test";
import assert from "node:assert/strict";
import type { Item, Ticket } from "../../../src/core/store.ts";
import { renderDoc } from "../../../src/features/gates/index.ts";

const cellCount = (row: string) => row.replace(/\\./g, "").split("|").length - 2;
const ticket = { id: "t-1", title: "T" } as unknown as Ticket;
const render = (checkCommand: string) => {
  const item = { id: "p1", ticketId: "t-1", kind: "plan", text: "## Goal\nx", meta: { state: "approved", checkCommand }, ts: 0 } as unknown as Item;
  return renderDoc(ticket, [item], "plan")!;
};
const checksRow = (md: string) => md.split("\n").find((l) => l.startsWith("| Checks |"))!;

test("a check command with \\| keeps the Checks row to two cells", () => {
  const md = render("grep a\\|b src");
  assert.equal(checksRow(md), "| Checks | `grep a\\\\\\|b src` |");
  assert.equal(cellCount(checksRow(md)), 2);
  assert.ok(md.split("\n").includes("| Versions | 1 |"));
});

test("pipes, backslashes and trailing backslashes keep two cells", () => {
  for (const c of ["a | b", "a \\ b", "ends with \\", "x\\\\|y"]) assert.equal(cellCount(checksRow(render(c))), 2, c);
});

test("a multi-line check command stays on one line", () => {
  assert.equal(checksRow(render("npm test\nnpm run lint")), "| Checks | `npm test npm run lint` |");
});

test("no command shows none; a plain command is unchanged", () => {
  assert.equal(checksRow(render("")), "| Checks | none |");
  assert.equal(checksRow(render("npm test")), "| Checks | `npm test` |");
});
