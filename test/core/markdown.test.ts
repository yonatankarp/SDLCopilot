import { test } from "node:test";
import assert from "node:assert/strict";
import { tableCell } from "../../src/core/markdown.ts";

// GFM: a backslash plus any character is one escaped pair.
const cellCount = (row: string) => row.replace(/\\./g, "").split("|").length - 2;

test("tableCell escapes backslashes before pipes and flattens newlines", () => {
  assert.equal(tableCell("a|b"), "a\\|b");
  assert.equal(tableCell("a\\|b"), "a\\\\\\|b");
  assert.equal(tableCell("end\\"), "end\\\\");
  assert.equal(tableCell("x\ny\r\nz"), "x y z");
  assert.equal(tableCell("npm test"), "npm test");
  for (const s of ["a|b", "a\\b", "end\\", "x\\\\|y", "a\\|b"]) assert.equal(cellCount(`| ${tableCell(s)} |`), 1, s);
});
