# Plan: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree

| | |
|---|---|
| Ticket | `t-mxlue2h4-9cf7` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Back `treeOf`'s handling of the race with a test that hits it every time. Today's code already gives the throwaway index the real index's timestamps. The new tests prove this and keep it from regressing, and they cover the other spec criteria (the real index stays untouched, a repo with no commits, and an unknown fingerprint never stopping the rounds).

## Changes

### 1. `src/features/checks/index.ts`: no behavior change
- `treeOf` already does what R1/R4 ask: it copies the real index (the head start), then `fs.utimesSync(index, atime, mtime)` using `fs.statSync(real)`. That keeps git's racy-clean check working. Leave the logic exactly as it is.
- Only replace the comment above `fs.statSync(real)` / `fs.utimesSync` with this text:
  `// Keep the real index's time: git rehashes an entry whose mtime isn't older than the index's ("racily clean": same size, same second). A fresh copy would look newer than every edit and hide them. Node's Date is truncated to ms, so the copy is never newer than the real index: at worst git rehashes more. Tested by "treeOf: a same-size edit in the index's second counts".`
- Don't add `--really-refresh`, and don't drop the copy.

### 2. `test/features/checks/checks.test.ts`: add tests after the existing `treeOf: changes with tracked and new files…` test

**a. Extend the existing test** `treeOf: changes with tracked and new files, not with ignored ones or the agent's index` (AC3, AC4). Leave every existing assertion as it is. Just before the `const t1 = treeOf(dir)!;` line, add:
```ts
const realIndex = path.join(dir, ".git", "index");
const before = { bytes: fs.readFileSync(realIndex), mtimeMs: fs.statSync(realIndex).mtimeMs };
```
Right after `const t1 = treeOf(dir)!;` (before the `git status` assertion, which may refresh the real index), add:
```ts
assert.deepEqual(fs.readFileSync(realIndex), before.bytes, "the agent's index content is untouched");
assert.equal(fs.statSync(realIndex).mtimeMs, before.mtimeMs, "the agent's index time is untouched");
```

**b. New test** `treeOf: a same-size edit in the index's second counts` (AC1, AC2; R1, R7). It sets every timestamp itself, so it never depends on timing:
```ts
test("treeOf: a same-size edit in the index's second counts", () => {
  const dir = repo();
  const git = (...a: string[]) => execFileSync("git", a, { cwd: dir, stdio: "ignore" });
  // Only size and whole-second mtime decide "unchanged": ctime, inode etc. can't be set from a test.
  git("config", "core.trustctime", "false");
  git("config", "core.checkStat", "minimal");
  const file = path.join(dir, "math.js");
  const realIndex = path.join(dir, ".git", "index");
  const T = new Date("2020-01-01T00:00:00Z");
  fs.utimesSync(file, T, T);
  git("add", "-A");                 // the index caches math.js at mtime T (not racy: the index is written now)
  fs.utimesSync(realIndex, T, T);   // now the index was "written" in the same second as math.js: racily clean
  const t1 = treeOf(dir)!;
  fs.writeFileSync(file, "export const add = (a, b) => a + b;\n"); // same size as `a - b`
  fs.utimesSync(file, T, T);        // same size, same mtime: only the racy check can see the edit
  assert.notEqual(treeOf(dir), t1, "an edit in the index's second counts");
});
```

**c. New test** `treeOf: a repo with no commits and no index` (AC5; R5):
```ts
test("treeOf: a repo with no commits and no index", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-checks-"));
  execFileSync("git", ["init", "-q"], { cwd: dir, stdio: "ignore" });
  assert.ok(!fs.existsSync(path.join(dir, ".git", "index")));
  fs.writeFileSync(path.join(dir, "a.js"), "aaa\n");
  const t1 = treeOf(dir)!;
  assert.match(t1, /^[0-9a-f]{40,64}$/);
  fs.writeFileSync(path.join(dir, "a.js"), "bbb\n");
  assert.notEqual(treeOf(dir), t1, "a same-size edit counts");
  assert.ok(!fs.existsSync(path.join(dir, ".git", "index")), "no real index is created");
});
```

**d. New test** `an unknown fingerprint (not a repo) never stops the rounds` (AC6; R6). Put it after `a fix round that changes a file gets another round`:
```ts
test("an unknown fingerprint (not a repo) never stops the rounds", async () => {
  const worktree = path.join(os.tmpdir(), "not-a-repo-" + Date.now());
  const { store, checkCalls, runner, statusIs } = setup(async function* () {
    yield result(0.01);
  }, "build", { checkCommand: "npm test", checks: [FAIL], maxFixRounds: 2, worktree });
  const waiting = statusIs("checks_failed");
  runner.enqueue("t-1", "build", { resume: true });
  await waiting;
  assert.equal(checkCalls.length, 3, "all rounds ran");
  assert.ok(!store.listItems("t-1").some((i) => i.kind === "error" && /No file changed/.test(i.text)));
});
```

## Verification
- `npm test` (the whole suite) and `npm run check` (tsc) must pass.
- AC1: test **b**.
- AC2: run this once by hand, not in the suite. Comment out the `fs.utimesSync(index, atime, mtime);` line, then run `node --test --test-name-pattern="same-size edit in the index" test/features/checks/checks.test.ts`. Test **b** must fail. Restore the line and it must pass. Record the result in the build notes.
- AC3: the existing assertions in extended test **a** ("ignored files don't count", "a new file counts").
- AC4: the new content and mtime assertions in test **a**, plus the existing `git status --porcelain` assertion.
- AC5: test **c**.
- AC6: test **d**. The existing "a fix round that changes no files stops the rounds" test still passes, so the guard still works on a real repo.
- AC7: `for i in $(seq 1 200); do node --test test/features/checks/checks.test.ts 2>&1 | grep -E "^ℹ fail [1-9]"; done` prints nothing. Run this by hand, since it's too slow for the check command.
- AC8: proven by review. `treeOf` still copies the real index before `git add -A`, and the diff to `src/` changes only a comment.

## Risks and open questions
- Test **b** relies on git's documented `core.checkStat=minimal` and `core.trustctime=false`, so it controls the stat check fully. These settings live only in the test's own temp repo. `treeOf` reads the repo config, so they apply there too, which the test needs.
- If AC2's manual check shows test **b** passing even without `utimesSync`, the test doesn't reproduce the race. The builder must stop and report this, not ship the test.
- In R1/AC1, "same second" depends on whole-second mtimes. Filesystems with coarser timestamps are a non-goal.

## Plan check: handed to you

The plan can be built almost as written. Its tests for AC1–AC7 work against the current `treeOf` and test helpers. I traced test b through git's stat and racy-clean checks: with the timestamp copy it passes, and without it it fails every time. The one gap is AC8, which the plan only proves by review, so no test would fail if the head start were dropped.

- ✓ **AC1**: New test b, "treeOf: a same-size edit in the index's second counts". It runs `git add -A` with math.js's mtime set to T, so the index caches mtime T. Then it sets the real index's mtime to T, rewrites math.js from `a - b` to `a + b`, sets its mtime back to T, and asserts the fingerprint changes. Copying the timestamp (index.ts:115-116) makes the entry racily clean, so git compares contents and sees the edit.
- ✓ **AC2**: A manual step in Verification: comment out `fs.utimesSync(index, atime, mtime)` and run test b by name. It must fail, then pass again once the line is back. With core.checkStat=minimal and core.trustctime=false, a fresh copy timestamp (now, later than T) means the size and whole-second mtime match and nothing is racy, so git skips the rehash and the test fails every time. The plan also says to stop if the test passes without the line. The spec allows a one-time check here.
- ✓ **AC3**: The existing assertions in the treeOf test stay as they are: "ignored files don't count" for node_modules/x.js, and "a new file counts" for new.test.js.
- ✓ **AC4**: Test a captures the real index's bytes and mtimeMs after new.test.js is written (one untracked file) and before t1. It asserts both are unchanged right after `treeOf`, before the existing `git status --porcelain` assertion, which may refresh the index. The existing exact `?? new.test.js\n` status assertion is kept.
- ✓ **AC5**: New test c, "treeOf: a repo with no commits and no index": it runs `git init`, asserts no index exists, then shows that aaa→bbb (same size) changes the fingerprint and that no real index is created. `treeOf` skips the copy when the real index doesn't exist (index.ts:111), and write-tree works without commits.
- ✓ **AC6**: The existing `treeOf(not-a-repo) === undefined` assertion stays. New test d runs a non-repo worktree with FAIL and maxFixRounds 2 and asserts 3 check calls and no "No file changed" error. If the `tree &&` guard (index.ts:49) were removed, undefined === undefined would stop the rounds and the test would fail. `setup` accepts `worktree` and returns `store`.
- ✓ **AC7**: Verification runs the spec's 200-iteration loop by hand. It's too slow for the check command, and the spec's criterion is that command itself.
- ✗ **AC8**: The plan only says "proven by review" (the diff changes only a comment). No test fails if the head start is dropped. Test b would even pass without the copy, because a fresh index rehashes everything. A test could check this: commit a file, make it unreadable (chmod 000), then assert `treeOf` still returns the same fingerprint. With the head start, git never reads the file; without it, `git add -A` fails and returns undefined.

### Problems

- AC8 and R4 (keep the head start) are only checked by review. No test or check would fail if a later change dropped `fs.copyFileSync(real, index)`, and none of the new tests (a–d) would catch it either. Add a test that only passes when unchanged files aren't re-read, such as the unreadable tracked-file test described for AC8.
