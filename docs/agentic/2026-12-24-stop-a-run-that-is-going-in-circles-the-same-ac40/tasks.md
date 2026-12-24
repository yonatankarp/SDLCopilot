# Tasks: Stop a run that is going in circles: the same failing command, or the same file edited back and forth

Progress: 3 of 3 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Core: Run.stop and the stopped hook | done | 36718fb | passed |
| 2 | The loops feature and LOOP_LIMIT | done | ed23832 | passed |
| 3 | Page: stop card, Decision needed reason, Debug stop box, setting | done | 7eebc9b | passed |

## Notes

### Item 1: Core: Run.stop and the stopped hook

Item 1 is done. `npx tsc` is clean, and I ran `test/core/runner.test.ts` myself: all 44 tests pass, including the 5 new ones. I did not run `test/features/debug/debug.test.ts`, so that part of the server check is unconfirmed on my side.

**Decided without you**
- In `runner.ts` I declared `stopped` as `null as RunStop | null`. Without the cast, TypeScript narrowed it to `never` in `finally`, because it is only assigned inside a closure.
- The new runner tests record the status log through the `ticket` event, and they read `meta.stop` with `store.listItems`.

### Item 2: The loops feature and LOOP_LIMIT

Item 2 is done. The loop breaker is in a new `loops` feature that owns `LOOP_LIMIT`. `npx tsc` is clean. The loops, app and docs tests pass, along with the architecture test (46 passing, none failing). I didn't commit.

**Decided without you**
- `loopLimit` takes `v: string | undefined = "3"` as a literal. Reading the default from `LOOP_SETTINGS` made `v` possibly undefined for `tsc`.
- The test fake's cost is cumulative per run ($0.02, then $0.04). A resumed session's `total_cost_usd` counts the whole session, so the second run's cost needs to be the total.
- The AC9 edit case uses `LOOP_LIMIT` 2 with Writes, to check the `file` and `reason` fields.
- The AC9 command case doesn't check the `reason` text, because the AC1 test already checks the card text.

### Item 3: Page: stop card, Decision needed reason, Debug stop box, setting

Item 3 is in place. I haven't run the check, so nothing is verified yet. I didn't commit.

## Decided without you
- The Debug CSS selectors are prefixed with `#debug`, as the other rules in `debug.css` are. The plan gave them unprefixed.
- The radius uses `--r-md`, because `base.css` has no `--radius`.
- In the Decision needed screen I pass `item: stop` only when a stop card exists. This keeps the card out of the conversation above, as the plan describes.
