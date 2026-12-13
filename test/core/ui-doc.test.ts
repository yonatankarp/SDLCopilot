import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error plain browser module, no types
import { criteria, sections } from "../../public/js/core/doc.js";

test("sections split on ## headings, keeping the text before the first", () => {
  assert.deepEqual(sections("intro\n## Problem\nIt breaks.\n## Out of scope\nNothing."), [
    { title: "", text: "intro" },
    { title: "Problem", text: "It breaks." },
    { title: "Out of scope", text: "Nothing." },
  ]);
});

test("criteria reads the common shapes and joins continuation lines", () => {
  const got = criteria("- **AC1.** first\n1. AC2: second\n   more of it\nAC3. third");
  assert.deepEqual(got, [{ id: "AC1", text: "first" }, { id: "AC2", text: "second more of it" }, { id: "AC3", text: "third" }]);
});
