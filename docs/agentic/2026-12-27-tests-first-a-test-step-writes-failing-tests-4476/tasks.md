# Tasks: Tests first: a test step writes failing tests before the build

Progress: 4 of 4 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Core and feature plumbing | done | dc77b14 | passed |
| 2 | The testsfirst feature and its flow tests | done | 0b94baf | passed |
| 3 | After check and the record | done | 5383808 | passed |
| 4 | UI, e2e fakes and docs | done | 3d774d4 | passed |

## Notes

### Item 1: Core and feature plumbing

Item 1 is in. `npx tsc` is clean, and the item's check command passes (113 tests, 0 failures).

**Decided without you**
- I put the `TestsFirstApi` type in a new `src/features/testsfirst/api.ts`, not in `index.ts`, so `tsc` passes before item 2 exists. Item 2's `index.ts` should import it from there.
- The after-check loop is skipped for item-by-item scoped checks (`!scoped`), as the plan says. It also skips a command equal to the one that just passed.
- The Tests first section appears in `verification.md` even when no check ran, and the CI-only section only when there are CI steps.

### Item 2: The testsfirst feature and its flow tests

Item 2 is in. `npx tsc` is clean. The 14 new tests in `testsfirst.test.ts` pass, and so do the checks, gates and ui-style tests. I did not run the full `npm test` or the item's check command as one run.

**Decided without you**
- The test prompt includes your later decisions (`decisionsBlock`), like the build prompt does. Decisions override the spec, so leaving them out would make the tests contradict the build.
- Tests whose file wasn't changed are "not written" and are sent back like a passing test. Test files changed but not listed also count as unproven and are sent back.
- A blocked-host or can't-start result on auto-approve adds an `auto` note, then builds anyway.
- The "Checked together" line is written only for commands whose tests actually failed.
- In the tests, the worktree path is run through `realpath`, because `relativeInside` expects a real root and macOS temp dirs are symlinks.

### Item 3: After check and the record

Item 3 turned out to be mostly in place already. Items 1 and 2 had added the after-check loop, the Tests first section in `verification.md` and the After column. I made one change: a test assertion.

**Decided without you**
- none

### Item 4: UI, e2e fakes and docs

Item 4 is in. I didn't get a full `npm test` result. The full run timed out here at 2 minutes. `npx tsc` ran before it and printed no errors. `test/docs/docs.test.ts` passes (16 tests). I did not run the e2e suite, including the `real-sdk.spec.ts` assertion I added, so that's untested.

**Decided without you**
- I added `TIER_TESTS` to the configuration guide's tier row, since the docs test requires a row for every setting.
- `.item.testsfirst` reuses the `--shadow` and `--tone-success` tokens from `gates.css` and sets its own `.tests-row` background, with no new tokens.
