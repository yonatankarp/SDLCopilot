import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { treeOf } from "../../../src/features/checks/index.ts";

function newRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-tree-test-"));
  execFileSync("git", ["init", "-q"], { cwd: dir, stdio: "ignore" });
  return dir;
}

test("treeOf: a same-size edit in the index's second counts", async () => {
  const dir = newRepo();
  const git = (...a: string[]) => execFileSync("git", a, { cwd: dir, stdio: "ignore" });
  // Only size and whole-second mtime decide "unchanged": ctime, inode etc. can't be set from a test.
  git("config", "core.trustctime", "false");
  git("config", "core.checkStat", "minimal");
  const file = path.join(dir, "math.js");
  const realIndex = path.join(dir, ".git", "index");
  fs.writeFileSync(file, "export const add = (a, b) => a - b;\n");
  const T = new Date("2020-01-01T00:00:00Z");
  fs.utimesSync(file, T, T);
  git("add", "-A"); // the index caches math.js at mtime T
  fs.utimesSync(realIndex, T, T); // the index "written" in the same second as math.js: racily clean
  const t1 = (await treeOf(dir))!;
  fs.writeFileSync(file, "export const add = (a, b) => a + b;\n"); // same size
  fs.utimesSync(file, T, T); // same size, same mtime: only the racy check can see the edit
  assert.notEqual(await treeOf(dir), t1, "an edit in the index's second counts");
});

test("treeOf: a repo with no commits and no index", async () => {
  const dir = newRepo();
  assert.ok(!fs.existsSync(path.join(dir, ".git", "index")));
  fs.writeFileSync(path.join(dir, "a.js"), "aaa\n");
  const t1 = (await treeOf(dir))!;
  assert.match(t1, /^[0-9a-f]{40,64}$/);
  fs.writeFileSync(path.join(dir, "a.js"), "bbb\n");
  assert.notEqual(await treeOf(dir), t1, "a same-size edit counts");
  assert.ok(!fs.existsSync(path.join(dir, ".git", "index")), "no real index is created");
});
