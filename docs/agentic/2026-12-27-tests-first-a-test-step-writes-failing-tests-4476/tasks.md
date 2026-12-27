# Tasks: Tests first: a test step writes failing tests before the build

Progress: 1 of 4 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Core and feature plumbing | done | dc77b14 | passed |
| 2 | The testsfirst feature and its flow tests | in progress | - | - |
| 3 | After check and the record | pending | - | - |
| 4 | UI, e2e fakes and docs | pending | - | - |

## Notes

### Item 1: Core and feature plumbing

Item 1 is in. `npx tsc` is clean, and the item's check command passes (113 tests, 0 failures).

**Decided without you**
- I put the `TestsFirstApi` type in a new `src/features/testsfirst/api.ts`, not in `index.ts`, so `tsc` passes before item 2 exists. Item 2's `index.ts` should import it from there.
- The after-check loop is skipped for item-by-item scoped checks (`!scoped`), as the plan says. It also skips a command equal to the one that just passed.
- The Tests first section appears in `verification.md` even when no check ran, and the CI-only section only when there are CI steps.
