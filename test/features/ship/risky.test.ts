import { test } from "node:test";
import assert from "node:assert/strict";
import { globRegExp, heldLine, parseRiskyPaths, riskyFiles, RISKY_DEFAULTS } from "../../../src/features/ship/risky.ts";

test("parseRiskyPaths: unset gives defaults, empty gives none, trims", () => {
  assert.deepEqual(parseRiskyPaths(undefined), RISKY_DEFAULTS);
  assert.deepEqual(parseRiskyPaths(""), []);
  assert.deepEqual(parseRiskyPaths(" a/*.ts , ,b "), ["a/*.ts", "b"]);
});

test("globRegExp: ** spans folders, * stays in one, ? one char, dots escaped", () => {
  assert.ok(globRegExp("src/**/x.ts").test("src/x.ts"));
  assert.ok(globRegExp("src/**/x.ts").test("src/a/b/x.ts"));
  assert.ok(globRegExp("src/*.ts").test("src/a.ts"));
  assert.ok(!globRegExp("src/*.ts").test("src/a/b.ts"));
  assert.ok(globRegExp("a?.ts").test("ab.ts"));
  assert.ok(!globRegExp("a?.ts").test("a/.ts"));
  assert.ok(!globRegExp("a.ts").test("axts"));
});

test("riskyFiles matches previous paths", () => {
  assert.deepEqual(riskyFiles([{ path: "src/core/perms.ts", previous: "src/core/permissions.ts" }, { path: "a.md" }, { path: "src/core/permissions.ts" }], RISKY_DEFAULTS), ["src/core/permissions.ts"]);
});

test("heldLine lists 3 and counts the rest", () => {
  assert.equal(heldLine(["a", "b"]), "`a`, `b`");
  assert.equal(heldLine(["a", "b", "c", "d", "e"]), "`a`, `b`, `c` and 2 more");
});

test("proof: the defaults hold CI workflows, the risky list itself, the web guard and git", () => {
  const files = [".github/workflows/x.yml", "src/features/ship/risky.ts", "src/core/web/guard.ts", "src/core/git.ts"];
  assert.deepEqual(files.filter((f) => !riskyFiles([{ path: f }], RISKY_DEFAULTS).length), [], "these merge on their own");
});
