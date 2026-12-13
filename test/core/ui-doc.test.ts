import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error plain browser module, no types
import { blocks, criteria, sections } from "../../public/js/core/doc.js";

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

test("blocks keeps everything that isn't a parsed criterion, in place", () => {
  const got = blocks("Intro line.\n\n- **AC1.** first\n  wrapped\nA loose line\n- Given a user, when x, then y\nAC2: second");
  assert.deepEqual(got, [
    { other: "Intro line." },
    { id: "AC1", text: "first wrapped" },
    { other: "A loose line\n- Given a user, when x, then y" },
    { id: "AC2", text: "second" },
  ]);
});

test("a section with no criterion ids is all other text, so the screen can show it as written", () => {
  const got = blocks("- Given a user, when x, then y\n- Given z, then w");
  assert.equal(got.some((b: { id?: string }) => b.id), false);
  assert.equal(got.length, 1);
  assert.match((got[0] as { other: string }).other, /Given z/);
});
