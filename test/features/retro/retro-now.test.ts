import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../../../public/js/features/retro.js", import.meta.url), "utf8");

test("retro.js gives proposal_review a Now screen with the three actions in the bar", () => {
  assert.match(src, /registerNow\("proposal_review"/);
  for (const b of ["Approve", "Send back", "Reject"]) assert.ok(src.includes(`"${b}"`), b);
  assert.match(src, /bar: el\("div", \{ className: "actions" \}/);
  assert.match(src, /registerNow\("proposing"/);
  assert.ok(!/classList\.add\("decision"\)/.test(src), "History no longer pins decision cards");
});
