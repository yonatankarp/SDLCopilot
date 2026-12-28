import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { toAction } from "../../../src/agents/claude/index.ts";
import * as rules from "../../../src/features/checks/tests.ts";
import { TEST_PATTERNS } from "../../../src/features/checks/tests.ts";

const changesTest = (tool: string, input: Record<string, unknown>, root: string, patterns: RegExp[], conflicts?: string[]) => rules.changesTest(toAction(tool, input), root, patterns, conflicts);

const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "lab-tests-")));

test("changesTest: test folders and the usual test names, case-sensitive; only Edit and Write", () => {
  const is = (f: string, tool = "Edit") => changesTest(tool, { file_path: path.join(root, f) }, root, TEST_PATTERNS);
  for (const f of ["test/a.ts", "src/test/kotlin/A.kt", "a/__tests__/b.js", "spec/x_spec.rb", "a/b.test.ts", "a/b.spec.js", "pkg/b_test.go", "x/FooTest.kt", "x/FooTests.java", "x/FooIT.java", "lib/test_utils.py"])
    assert.ok(is(f), f);
  for (const f of ["src/latest.ts", "contest.go", "src/attest.rb", "docs/testing.md", "src/Testing.kt"]) assert.ok(!is(f), f);
  assert.ok(!is("test/a.ts", "Read"), "reading a test is fine");
  assert.ok(!changesTest("Edit", { file_path: "/elsewhere/test/a.ts" }, root, TEST_PATTERNS), "outside the worktree: decide's business, not this rule's");
});

test("changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one", () => {
  fs.mkdirSync(path.join(root, "test"), { recursive: true });
  fs.writeFileSync(path.join(root, "test", "old.test.ts"), "assert.ok(true);\n");
  const change = (tool: string, f: string) => changesTest(tool, { file_path: path.join(root, f) }, root, TEST_PATTERNS);
  assert.equal(change("Write", "test/keyboard.test.ts"), false, "a new test file");
  assert.equal(change("Write", "test/old.test.ts"), true, "rewriting one asks");
  assert.equal(change("Edit", "test/old.test.ts"), true, "editing one asks");
});

test("proof: a fix may add a test to an existing test file (CLAUDE.md: new tests go in the feature's test file); only changing old lines asks", () => {
  fs.mkdirSync(path.join(root, "test"), { recursive: true });
  fs.writeFileSync(path.join(root, "test", "add.test.ts"), "test('adds', () => assert.equal(add(2, 3), 5));\n");
  const file_path = path.join(root, "test", "add.test.ts");
  const old_string = "test('adds', () => assert.equal(add(2, 3), 5));";
  assert.equal(changesTest("Edit", { file_path, old_string, new_string: "test('adds', () => assert.equal(add(2, 3), 6));" }, root, TEST_PATTERNS), true, "weakening an assertion asks");
  assert.equal(changesTest("Edit", { file_path, old_string, new_string: `${old_string}\ntest('negatives', () => assert.equal(add(-1, 1), 0));` }, root, TEST_PATTERNS), false, "a purely additive edit keeps every old line");
  assert.equal(changesTest("Edit", { file_path, old_string, new_string: "" }, root, TEST_PATTERNS), true, "deleting a test asks");
  assert.equal(changesTest("Write", { file_path, content: "test('negatives', () => assert.equal(add(-1, 1), 0));\n" }, root, TEST_PATTERNS), true, "a Write that drops the old test asks");
  assert.equal(changesTest("Write", { file_path, content: `${old_string}\ntest('negatives', () => {});\n` }, root, TEST_PATTERNS), false, "a Write that keeps the old content and adds after it doesn't");
  fs.writeFileSync(file_path, "describe('add', () => {\n  test('a', () => {\n    assert.equal(add(2, 3), 5);\n  });\n});\n");
  assert.equal(changesTest("Edit", { file_path, old_string: "    assert.equal(add(2, 3), 5);\n  });\n});", new_string: "    return;\n    assert.equal(add(2, 3), 5);\n  });\n});" }, root, TEST_PATTERNS), true, "a line slipped in before an old assertion asks");
  assert.equal(changesTest("Edit", { file_path, old_string: "  });\n});\n", new_string: "  });\n\n  test('b', () => assert.ok(add));\n});\n" }, root, TEST_PATTERNS), false, "a new test before the closing brackets doesn't");
});
