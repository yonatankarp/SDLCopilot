# Plan: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree

| | |
|---|---|
| Ticket | `t-mxlue5hj-a4d2` |
| State | approved |
| Checks | `npx tsc && npm test` |
| Versions | 1 |

## Plan

## Goal
Add a regression test that triggers the "racy git" case on every run, and use it to prove the existing fix in `treeOf`. That fix keeps the real index's timestamps on the throwaway copy. If the test passes, `src` needs no change; the head start stays.

## Changes

### 1. `test/features/checks/checks.test.ts`: add one test
Put it straight after the existing test `treeOf: changes with tracked and new files, not with ignored ones or the agent's index`, and reuse the `repo()` helper. Name it:

`treeOf: a same-size edit in the index's own second still counts (racy git)`

Steps, in this order:
1. `const dir = repo();`. Define a local helper `git = (...a) => execFileSync("git", a, { cwd: dir, stdio: "ignore" })`.
2. Make git compare only the whole-second mtime and the size, so the only thing that can catch the edit is the racy check:
   - `git("config", "core.trustctime", "false")`
   - `git("config", "core.checkStat", "minimal")`
3. `const X = Math.floor(Date.now() / 1000) - 10;`. This is a whole-second time in the past, so its nanoseconds are 0 and it can be set again exactly.
4. `const file = path.join(dir, "math.js"); fs.utimesSync(file, X, X); git("update-index", "-q", "--refresh");`. The real index now records math.js with mtime X. The index is written "now", which is later than X, so git doesn't smudge the entry.
5. `const index = path.join(dir, ".git", "index"); fs.utimesSync(index, X, X);`. This backdates the index so that it looks written in the same second as math.js, which is the racy case.
6. `const before = treeOf(dir)!;`
7. Rewrite the file with content of the same size and put its mtime back:
   - `const old = fs.statSync(file).size;`
   - `fs.writeFileSync(file, "export const add = (a, b) => a + b;\n");`
   - `fs.utimesSync(file, X, X);`
8. Assert the setup itself:
   - `assert.equal(fs.statSync(file).size, old, "same size");`
   - `assert.equal(fs.statSync(file).mtimeMs, X * 1000, "same mtime as the index entry");`
9. `assert.notEqual(treeOf(dir), before, "a same-size edit in the index's second counts");`

Why this is deterministic: the stat data matches what the index recorded (mtime seconds and size). A copy with a fresh mtime makes the entry look clean, so git skips the rehash and the tree stays the same (the bug). A copy that keeps mtime X makes the entry mtime (X) ≥ the index mtime (X), so git treats it as racy, compares the content and produces a new tree.

### 2. `src/features/checks/index.ts`: no change expected
Keep `treeOf` as it is: copy the index, then `fs.utimesSync(index, atime, mtime)` from `fs.statSync(real)`. `statSync` dates have millisecond precision, so the copy's mtime can come out slightly earlier than the real one, never later. That only makes more entries racy, which errs on the safe side.

If the new test fails with the current code, stop. Don't change `treeOf` and don't loosen the test; report the failure output. It would mean either the test setup or this plan's reading of git is wrong, and that needs a human decision. Don't drop the head start without approval.

## Verification
- **AC1:** the new test passes: `node --test test/features/checks/checks.test.ts`.
- **AC2 (manual, reported by the builder):**
  1. Temporarily delete the three lines in `treeOf` that call `fs.statSync(real)` and `fs.utimesSync(index, …)`.
  2. Run `node --test test/features/checks/checks.test.ts` 5 times. Each run must fail at "a same-size edit in the index's second counts".
  3. Restore the lines (`git diff src/` must be empty) and run the file again: it must pass.
  4. Paste the failing and passing outputs into the build summary.
- **AC3 (manual, reported):** `for i in $(seq 1 200); do node --test test/features/checks/checks.test.ts 2>&1 | grep -E "^ℹ fail [1-9]"; done` prints nothing.
- **AC4:** the existing `treeOf: changes with tracked and new files…` test is unchanged and passes.
- **AC5:** `git diff src/` is empty, so the copy from the real index stays.
- **AC6:** `npm test` passes, including "a fix round that changes no files stops the rounds", and `npx tsc` is clean.

## Risks and open questions
- The test sets `core.checkStat=minimal` and `core.trustctime=false` in its own temporary repo. Without them, a changed ctime or inode could catch the edit and hide the bug, and AC2 couldn't be proved. This simulates the race rather than reproducing the exact timing; the 200-run loop (AC3) covers the original test.
- AC2 and AC3 are manual. `checkCommand` runs tsc and the full suite once; a 200-run loop is too slow for it.
- `checkCommand` runs `npm test`, the full suite. As in CI, sandbox tests may skip if the sandbox can't start; that's existing behavior.

## Plan check: handed to you

The plan can mostly be built as written. Under the repo's default git settings, the new test should fail when the timestamp-preserving lines are removed and pass with them in place. Two gaps: the plan has no path for when the existing fix turns out not to work, which R4 requires, and its test helper as written won't pass `tsc` under strict mode.

- ✓ **AC1**: Step 1 adds `treeOf: a same-size edit in the index's own second still counts (racy git)`. It refreshes the real index so math.js is recorded with mtime X, then sets the index file's own mtime to X. It rewrites `a - b` to `a + b`, resets the mtime to X, checks the size and mtime are unchanged, and asserts `treeOf` returns a different id. The test sets checkStat=minimal and trustctime=false, so only git's racy-entry check can catch the edit. The current `treeOf` keeps the index's mtime X, so the entry counts as racy and gets rehashed.
- ✓ **AC2**: Manual step: remove the `fs.statSync(real)` and `fs.utimesSync(index, …)` lines in `treeOf` (lines 115–116, not three lines as the plan says). The fresh copy's mtime is then later than X, so the entry is not racy, git trusts the matching stat data and the test fails. Restore the lines, run again (it passes), and paste both outputs into the summary.
- ✓ **AC3**: Manual and reported: the plan runs the exact 200-run loop from the spec on checks.test.ts.
- ✓ **AC4**: The existing `treeOf: changes with tracked and new files…` test (checks.test.ts:111–125) stays unchanged and must pass in `npm test`.
- ✓ **AC5**: `src/features/checks/index.ts` is not changed: `git diff src/` must be empty, so the copy from the real index (line 112) stays.
- ✓ **AC6**: `npx tsc && npm test` runs the full suite, including `a fix round that changes no files stops the rounds`. That test is not modified.

### Problems

- R4 is not handled. The spec says that if the existing timestamp-preserving fix fails the deterministic test, it "must be replaced or supplemented (for example by forcing a refresh of racy entries) until R1 holds". The plan instead says: if the new test fails, stop, don't change `treeOf`, and report. The plan also has no step for the case where the new test passes but the 200-run loop (AC3) still prints failures. In either case the build would end without meeting R1/R4/R6, even though the spec already decided what to do.
- tsconfig.json has `strict: true` and includes `test`, so the test helper as written (`git = (...a) => execFileSync(...)`) leaves `a` with an implicit `any` type and `npx tsc` would fail. The parameter needs a type, as `repo()` already does: `(...a: string[])`.
