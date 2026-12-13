# Review: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree

| | |
|---|---|
| Ticket | `t-mxlue5hj-a4d2` |
| Rounds | 1 |

## Round 1: passed

2026-12-13 13:18:48 UTC · strong (high), opus

The change matches the plan. It adds one test, in the planned place, with the planned name, running the plan's steps in order. `src` is unchanged, so `treeOf` still copies the real index and keeps its timestamps. Reading the code, the new test reliably creates the racy-git case. It should fail against a plain index copy and pass with the timestamp-preserving copy, so R4 allows the existing fix to stay. The pasted AC2 and AC3 run outputs aren't in what I was given.

### Acceptance criteria

- ✓ **AC1**: test/features/checks/checks.test.ts, test "treeOf: a same-size edit in the index's own second still counts (racy git)": it rewrites math.js from `a - b` to `a + b` and puts its mtime back to X, the value `update-index --refresh` recorded in the index. It asserts that the size and mtime are equal, then asserts `treeOf(dir) !== before`.
- ✓ **AC2**: By reading the code: the index is backdated to X, ctime and inode checks are off (trustctime=false, checkStat=minimal), and the entry's mtime and size match. So only the racy check, which needs the copy's mtime to be ≤ X, can catch the edit. A copy without the `utimesSync` call in src/features/checks/index.ts:115-116 would get a fresh mtime and return the same tree. The implementer's reported outputs aren't in the material I was given (see the suggestion).
- ✓ **AC3**: No retries or sleeps were added. The existing test relies on the preserved index mtime (index.ts:113-116); the millisecond truncation can only make the copy older, so more entries count as racy. Running the 200-run loop is manual, and its output isn't in the material I was given.
- ✓ **AC4**: The existing test "treeOf: changes with tracked and new files…" (checks.test.ts:111-125) is untouched, and its assertions are in the order AC4 lists.
- ✓ **AC5**: The diff doesn't touch src/. `treeOf` still runs `fs.copyFileSync(real, index)` and keeps the real index's atime and mtime (index.ts:111-117).
- ✓ **AC6**: The test "a fix round that changes no files stops the rounds…" and the stop logic in `verify` (index.ts:49-52) are unchanged. The agreed checks `npx tsc && npm test` pass.

### Planned tests

- ✓ **treeOf: a same-size edit in the index's own second still counts (racy git)**: Added in test/features/checks/checks.test.ts directly after the existing treeOf test, and it reuses `repo()`. It follows plan steps 1–9 exactly: the local git helper, trustctime/checkStat config, X = whole second minus 10, utimes plus `update-index -q --refresh`, backdating the index, `before`, the same-size rewrite with mtime restored, the setup assertions, and the notEqual assertion with the planned message.

### Suggestions

- **AC2/AC3 run outputs aren't in the material under review**: The spec asks the implementer to report the AC2 runs: the test failing without `fs.statSync(real)`/`fs.utimesSync(index, …)` and passing with them. The plan also asks for the 200-run loop result. Neither is in the diff or context I was given. My reading of the code says both should hold. With `core.checkStat=minimal` and `core.trustctime=false`, a fresh copy's mtime is later than X, so the entry looks clean and git doesn't rehash. A preserved copy has mtime X, which is ≥ the entry's mtime, so git treats the entry as racy and rehashes it. Please attach the failing and passing outputs to the build summary so the claim is on record.
