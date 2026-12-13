# Review: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree

| | |
|---|---|
| Ticket | `t-mxlue6wo-a634` |
| Rounds | 1 |

## Round 1: passed

2026-12-13 13:11:20 UTC · strong (high), opus

The change does what the plan says. treeOf's only code change is in the timestamp step: the copied index now gets the real index's atime and mtime rounded down to whole seconds, with the updated comment. All three planned tests (A, B, C) and the `git` helper were added as written, and the existing treeOf test is untouched. I found nothing that breaks the spec. The one gap is AC3, a manual 200-run loop: nothing in the change shows the loop was run, and I couldn't run it here.

### Acceptance criteria

- ✓ **AC1**: checks.test.ts, test "treeOf: a same-size edit in the index's own second counts (racily clean)". It turns off trustctime, caches math.js at T (checked with `ls-files --debug`), sets the real index's mtime to T, makes the same-size edit with mtime T, and asserts the id changes. Without the utimes step the copy would be newer than T, git would skip the rehash, and the test would fail. Fixed timestamps mean no timing luck.
- ✓ **AC2**: Test "treeOf: leaves the agent's index alone" compares the real index's mtimeMs and bytes before and after treeOf, and `git status --porcelain` output before and after. It runs status first, so status's own index rewrite can't affect the comparison.
- ✓ **AC3**: The plan makes this a manual loop. The code fix in index.ts treeOf (Math.floor to seconds) means the copy is never later than the real index, so same-second edits stay racy. Nothing in the change shows the 200-run loop was executed, and I couldn't run it here (see the suggestion).
- ✓ **AC4**: The existing test "treeOf: changes with tracked and new files, not with ignored ones or the agent's index" (lines 111-125) is unchanged. It still checks the ignored node_modules file, new.test.js, porcelain `?? new.test.js`, and undefined for a non-repo path.
- ✓ **AC5**: Test "treeOf: works without an index and always cleans up": a fresh `git init` with no index (it asserts the index file is absent), TMPDIR pointed at a private scratch directory. It asserts a tree id comes back and that scratch is empty afterwards. It also covers cleanup on failure with the non-repo call returning undefined.
- ✓ **AC6**: The fix-round tests and stop logic are unchanged. treeOf still copies the real index, so an unchanged worktree still gives the same id; the new Test A computing `before` without any edit also shows this. The agreed `npm run check && npm test` passes.

### Planned tests

- ✓ **Test A: treeOf: a same-size edit in the index's own second counts (racily clean)**: checks.test.ts: matches plan steps 1-8 exactly, including the trustctime config and the ls-files --debug guard.
- ✓ **Test B: treeOf: leaves the agent's index alone**: checks.test.ts: matches plan steps 1-5 (status first, then mtimeMs, bytes and status comparisons).
- ✓ **Test C: treeOf: works without an index and always cleans up**: checks.test.ts: matches the plan. notRepo is computed before switching TMPDIR, the scratch TMPDIR is restored in finally, and it asserts an id, undefined for the non-repo path, and an empty scratch directory.
- ✓ **git(dir, ...a) helper**: checks.test.ts line 127: a module-level function using execFileSync with utf8. It sits just after the existing treeOf test rather than directly beside repo(), which makes no functional difference.
- ✓ **Existing treeOf: changes with tracked and new files… test left unchanged**: The diff doesn't touch lines 111-125.

### Suggestions

- **Nothing shows the AC3 200-run loop was run**: The plan makes AC3 a manual check (`for i in $(seq 1 200) …`), and nothing in the change records a result. The code fix is sound. Without NSEC, git treats a same-second edit as racy only when the index's mtime is not later than the entry's, and rounding the copy's time down guarantees that. Still, the flake (R7) is only shown fixed once someone runs that loop. Please run it and put the result (no output) in the verification notes.
