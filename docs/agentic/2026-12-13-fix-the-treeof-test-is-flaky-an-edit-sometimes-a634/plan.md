# Plan: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree

| | |
|---|---|
| Ticket | `t-mxlue6wo-a634` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Prove that treeOf always sees a same-size edit made at the index's own timestamp, without giving up the head start. The code already keeps the index's timestamps (the issue's fix): add deterministic tests for it, and make one small change so the copy's time can never come out later than the real index's.

## Changes

### 1. `src/features/checks/index.ts`: `treeOf`
- Keep everything as it is: the copy of the real index, `git add -A`, `write-tree`, the catch that returns undefined, and the `finally` cleanup.
- Change only the timestamp step. Today it passes the `Date` objects from `fs.statSync(real)` to `fs.utimesSync(index, atime, mtime)`. Node can round a stat `Date` up by under 1 ms, and on git builds that compare nanoseconds, a copy that is slightly newer than the real index can stop an entry from counting as racy. Replace it with whole seconds, rounded down:
  ```ts
  const { atimeMs, mtimeMs } = fs.statSync(real);
  fs.utimesSync(index, Math.floor(atimeMs / 1000), Math.floor(mtimeMs / 1000));
  ```
- Update the comment above it to: "Keep the index's own time (rounded down to the second, never later): git rehashes a file whose cached time is at or after the index's (same size, same second: "racily clean"). A fresh copy would look newer than every edit and hide them." Rounding down can only make more entries racy (a few extra rehashes for files changed in the second before the index was written), never fewer.
- Signature stays `treeOf(worktree: string): string | undefined`. No other changes in this file.

### 2. `test/features/checks/checks.test.ts`: three new tests after the existing `treeOf: changes with tracked and new files…` test
Leave the existing test and `repo()` as they are. Add a local helper next to `repo()`:
`function git(dir: string, ...a: string[]): string` → `execFileSync("git", a, { cwd: dir, encoding: "utf8" })`.

**Test A: `"treeOf: a same-size edit in the index's own second counts (racily clean)"`** (AC1)
1. `const dir = repo(); const file = path.join(dir, "math.js"); const index = path.join(dir, ".git", "index"); const T = 1_600_000_000;` (whole seconds)
2. `git(dir, "config", "core.trustctime", "false")`. This stops ctime from triggering a rehash, so only the mtime/size path is tested. Without it the test could pass by luck.
3. `fs.utimesSync(file, T, T); git(dir, "add", "math.js");` The index now records mtime T for math.js, and the index itself is written later than T, so the entry isn't smudged.
4. Guard: `assert.match(git(dir, "ls-files", "--debug", "math.js"), new RegExp(`mtime: ${T}:`), "the index cached math.js at T")`.
5. `fs.utimesSync(index, T, T);` The index's own time is now T.
6. `const before = treeOf(dir)!;`
7. `fs.writeFileSync(file, "export const add = (a, b) => a + b;\n"); fs.utimesSync(file, T, T);` Same size, same inode, same mtime as cached.
8. `assert.notEqual(treeOf(dir), before, "a same-size edit at the index's time counts");`
This fails without the timestamp step in treeOf: the copy would be newer than T, git would trust the matching stat, and the tree would stay the same.

**Test B: `"treeOf: leaves the agent's index alone"`** (AC2)
1. `const dir = repo(); fs.writeFileSync(path.join(dir, "new.test.js"), "");`
2. `const status = git(dir, "status", "--porcelain");` Run this first: status may rewrite the index itself.
3. `const index = path.join(dir, ".git", "index"); const mtime = fs.statSync(index).mtimeMs; const bytes = fs.readFileSync(index);`
4. `assert.match(treeOf(dir)!, /^[0-9a-f]{40,64}$/);`
5. `assert.equal(fs.statSync(index).mtimeMs, mtime); assert.deepEqual(fs.readFileSync(index), bytes); assert.equal(git(dir, "status", "--porcelain"), status);`

**Test C: `"treeOf: works without an index and always cleans up"`** (AC5, plus R5 cleanup on failure)
1. `const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-checks-")); git(dir, "init", "-q"); fs.writeFileSync(path.join(dir, "a.js"), "x\n");` No commit and no add, so `.git/index` doesn't exist. Assert `!fs.existsSync(path.join(dir, ".git", "index"))`.
2. `const notRepo = path.join(os.tmpdir(), "not-a-repo-" + Date.now());` Compute this before switching TMPDIR.
3. `const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "lab-scratch-")); const prev = process.env.TMPDIR; process.env.TMPDIR = scratch;` Then, in `try`: `id = treeOf(dir); missing = treeOf(notRepo);`. In `finally`: restore TMPDIR (`delete process.env.TMPDIR` if `prev` was undefined, else set it back).
4. `assert.match(id!, /^[0-9a-f]{40,64}$/); assert.equal(missing, undefined); assert.deepEqual(fs.readdirSync(scratch), [], "no temporary index left behind");`
Pointing TMPDIR at a private directory keeps this safe from other test files that call treeOf in parallel.

## Verification
- AC1: Test A.
- AC2: Test B.
- AC3: run by hand (too slow for the check command, about 200 × a few seconds): `for i in $(seq 1 200); do node --test test/features/checks/checks.test.ts 2>&1 | grep -E "^ℹ fail [1-9]"; done`. It should print nothing.
- AC4: the existing `treeOf: changes with tracked and new files…` test, unchanged, still passes.
- AC5: Test C.
- AC6: the full suite (`npm test`), including `"a fix round that changes no files stops the rounds: it would fail the same way"`.
- Type check: `npm run check` (tsc).
- Optional sanity check of Test A: temporarily comment out the `fs.utimesSync` line in treeOf and confirm Test A fails, then restore it.

## Risks and open questions
- Test A relies on `git ls-files --debug` printing `mtime: <sec>:<nsec>`. This has been stable for years; the guard assert makes any format change show up as a clear failure rather than a silently trivial test.
- `checkCommand` runs `npm run check`, which needs `typescript` in node_modules. If tsc already fails for unrelated reasons, the check will fail for those reasons too.
- Rounding the copy's time down to the second costs a few extra rehashes (files changed in the second before the index was written). That's negligible and keeps the head start (R2).

## Plan check: handed to you

The plan can be built as written. Test A sets up a deterministic racy-clean case, with trustctime off and both math.js and the index stamped at the same whole second. It would fail if the timestamp step in treeOf were removed. Tests B and C and the existing tests cover the remaining criteria. The one real concern is the code change itself: rounding the copy's time down to the second departs slightly from R3, and the plan's reason for it doesn't hold up.

- ✓ **AC1**: Test A in test/features/checks/checks.test.ts. It turns off core.trustctime, sets math.js's mtime to T, runs `git add` (a guard checks `ls-files --debug` shows mtime T), sets .git/index's mtime to T, makes a same-size edit with the mtime reset to T, and asserts the tree id changes. Only git's racy-clean check can catch the edit, so the test fails if treeOf's utimesSync step is removed. It passes with the current code and with the rounded-down code.
- ✓ **AC2**: Test B runs `git status --porcelain` first, then records .git/index's mtimeMs and bytes, calls treeOf, and asserts the mtime, bytes and status output are all unchanged.
- ✓ **AC3**: The plan runs the 200-iteration loop by hand under Verification. It is not part of the check command, but it is named, and the spec states it as a manual command anyway.
- ✓ **AC4**: The existing `treeOf: changes with tracked and new files…` test is left unchanged and runs under `npm test`.
- ✓ **AC5**: Test C uses `git init` with no add, so .git/index doesn't exist (asserted). It points TMPDIR at a private scratch directory; os.tmpdir() reads TMPDIR on every call. It asserts treeOf returns a tree id, that a non-repo path returns undefined (the failure path), and that the scratch directory is empty afterwards.
- ✓ **AC6**: `npm test` runs the whole suite, including 'a fix round that changes no files stops the rounds' and 'a fix round that changes a file gets another round'. None of the fix-round logic changes.

### Problems

- R3 says the copy must carry the real index's original modification time. The plan replaces `fs.utimesSync(index, atime, mtime)` with `Math.floor(mtimeMs / 1000)`, which rounds it down to the whole second. That is not the original time. It also widens the racy window by up to a second. For example, after a large checkout, every file written in the second before the index was saved would be rehashed on every treeOf call. That cuts into R2's head start, though it is not a full rehash. The plan's reason for the change is also doubtful. A stat Date is truncated to whole milliseconds, which moves the time earlier, not later, so the current code already never makes the copy newer than the real index. None of the ACs needs this change, and keeping the existing line would satisfy R3 exactly.
