import { test } from "node:test";
import assert from "node:assert/strict";
import type { Item, Ticket } from "../../../src/core/store.ts";
import { renderApprovals } from "../../../src/features/artifacts/artifacts.ts";

const cellCount = (row: string) => row.replace(/\\./g, "").split("|").length - 2;
const ticket = { id: "t-1", title: "T" } as unknown as Ticket;
const render = (text: string, meta: Record<string, unknown>) =>
  renderApprovals(ticket, [{ kind: "request", text, meta: { state: "denied", ...meta }, ts: 0 } as unknown as Item])!;
const rows = (md: string) => md.split("\n").slice(md.split("\n").indexOf("|---|---|---|---|") + 1).filter(Boolean);

test("a Bash command with \\| keeps four cells", () => {
  const row = rows(render("x", { tool: "Bash", input: { command: "grep a\\|b file" } }))[0]!;
  assert.equal(cellCount(row), 4);
  assert.ok(row.includes("`grep a\\\\\\|b file`"));
});

test("truncating at 300 characters can't leave a dangling escape", () => {
  const row = rows(render("x".repeat(299) + "\\|", { tool: "Read" }))[0]!;
  assert.equal(cellCount(row), 4);
  const inner = row.split("`")[1]!;
  assert.ok(inner.length <= 301);
});

test("answers with backslashes and pipes keep four cells", () => {
  const row = rows(render("x", { tool: "Read", answers: { q: "a\\|b" } }))[0]!;
  assert.equal(cellCount(row), 4);
});

test("plain commands render as before", () => {
  const row = rows(render("x", { tool: "Bash", input: { command: "npm install" } }))[0]!;
  assert.ok(row.includes("| Bash | `npm install` | denied |"));
});
