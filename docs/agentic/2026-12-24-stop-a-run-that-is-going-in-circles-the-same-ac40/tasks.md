# Tasks: Stop a run that is going in circles: the same failing command, or the same file edited back and forth

Progress: 1 of 3 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Core: Run.stop and the stopped hook | done | 36718fb | passed |
| 2 | The loops feature and LOOP_LIMIT | in progress | - | - |
| 3 | Page: stop card, Decision needed reason, Debug stop box, setting | pending | - | - |

## Notes

### Item 1: Core: Run.stop and the stopped hook

Item 1 is done. `npx tsc` is clean, and I ran `test/core/runner.test.ts` myself: all 44 tests pass, including the 5 new ones. I did not run `test/features/debug/debug.test.ts`, so that part of the server check is unconfirmed on my side.

**Decided without you**
- In `runner.ts` I declared `stopped` as `null as RunStop | null`. Without the cast, TypeScript narrowed it to `never` in `finally`, because it is only assigned inside a closure.
- The new runner tests record the status log through the `ticket` event, and they read `meta.stop` with `store.listItems`.
