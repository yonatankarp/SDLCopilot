import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// The Debug tab draws the retro's outcome (AC10, AC16, R17): the card reads the source ticket's retro and retro-error items.
const src = fs.readFileSync(new URL("../../../public/js/features/debug.js", import.meta.url), "utf8");

test("debug.js draws retro items and retro errors in a card", () => {
  assert.match(src, /i\.kind === "retro"/);
  assert.match(src, /i\.kind === "error" && i\.meta\.retro/);
  assert.match(src, /retroCard\(items\)/);
});
