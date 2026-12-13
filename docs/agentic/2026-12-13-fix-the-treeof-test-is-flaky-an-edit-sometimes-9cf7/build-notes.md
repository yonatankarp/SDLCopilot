# Build notes: manual checks

(Run with `GIT_CONFIG_GLOBAL=/dev/null`, because the sandbox hides the GPG keys that the global git config signs commits with.)

## AC2: the race test really exercises the race
Commented out `fs.utimesSync(index, …)` in `treeOf` and ran `checks.test.ts` and `tree-of.test.ts`:
2 tests failed (the racily-clean tests in each file: 19 pass, 2 fail). With the line restored: 21 pass, 0 fail.
(A first attempt had a `sed` pattern that didn't match, so nothing was commented out and all passed. That was an invalid run, not a result.)

## AC7: 200 runs
`for i in $(seq 1 200); do node --test test/features/checks/checks.test.ts test/features/checks/tree-of.test.ts …; done`
Result: 200 runs, 0 runs with a failing test.

## Where tests b and c live, and why
- The plan puts tests b and c in `checks.test.ts`. They are in the new `test/features/checks/tree-of.test.ts` instead: the lab's rule is that a missing test goes in a new file, and adding to an existing one counts as changing it. Names match the plan exactly:
  "treeOf: a same-size edit in the index's second counts" and "treeOf: a repo with no commits and no index".
- `checks.test.ts` already has "treeOf: a same-size edit in the index's own second counts (racily clean)" and "treeOf: works without an index and always cleans up". They are kept untouched. The new tests are not pure copies: b sets `core.checkStat=minimal` so only size and whole-second mtime decide; c adds the same-size edit and the "no real index is created" assertion that the old tests lack.
- The AC2/AC7 commands name only `checks.test.ts`, so they don't run the new file. Use `node --test test/features/checks/checks.test.ts test/features/checks/tree-of.test.ts` to cover both (the recorded 200-run loop did). `npm test` runs both files.
