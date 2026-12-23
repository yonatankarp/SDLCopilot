import { test } from "node:test";
import assert from "node:assert/strict";
import type { Ticket } from "../../../src/core/store.ts";
import { noteOf, renderProgress, type Row } from "../../../src/features/tasks/tasks.ts";

test("noteOf: the first paragraph, cut at 300 characters, with its Decided section", () => {
  assert.equal(noteOf("First paragraph.\n\nSecond."), "First paragraph.");
  assert.equal(noteOf("x".repeat(400)).length, 301);
  assert.match(noteOf("Did it.\n\n## Decided without you\n- chose A\n- chose B"), /Did it\.\n\n## Decided without you\n- chose A\n- chose B/);
});

test("renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row", () => {
  const rows: Row[] = [{ n: 1, title: "a\\|b | c\\", state: "pending", commit: null, check: null, note: "", continued: false }];
  const md = renderProgress({ title: "T" } as Ticket, rows, 1)!;
  assert.ok(md.includes("| 1 | a\\\\\\|b \\| c\\\\ | pending |"), md);
});
