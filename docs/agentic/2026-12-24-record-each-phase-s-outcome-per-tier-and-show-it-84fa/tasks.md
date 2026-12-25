# Tasks: Record each phase's outcome per tier and show it on the Report

Progress: 3 of 3 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Record which fix round each run is | done | e65ecfc | passed |
| 2 | Phase outcomes and the tier table in the report model | done | f3e931a | passed |
| 3 | Tiers per phase section on the Report screen, docs | done | 105b853 | passed |

## Notes

### Item 1: Record which fix round each run is

Item 1 is done. Each agent run now saves which kind of fix round it is, and `npx tsc` and the item's check tests pass (219 pass, 0 fail).

**Decided without you**
- In the ship tests I read `s.store.listItems("t-1")` for `run` items, because `s.items` only holds items emitted as events. The ship lab does record `run` items, so no job-level assertion was needed.
- `memory.test.ts` needed no edit. It is only in the check command, and it passes.

### Item 2: Phase outcomes and the tier table in the report model

Item 2 is done. The report model now works out each phase's first pass, fix rounds and cost per tier, and the new tests pass. `npx tsc` is clean, and the model and route tests pass (28 pass, 0 fail).

**Decided without you**
- A phase with no recorded phase (`null`) is grouped as "no phase recorded". It is not a tracked phase, so its rows show runs and cost only.
- For a tracked phase, only the tier of the phase's first run gets `runs: 1`. Rows for other tiers get `runs: 0`.
- I wrote the AC5 test with one balanced build and one balanced review fix. The balanced row then shows `fixRounds: 1`, as the plan's AC5 states.
- `tierCells` returns no notes for untracked rows, so reviewer phases never show "still open" or "not recorded".

### Item 3: Tiers per phase section on the Report screen, docs

The Report screen now has a "Tiers per phase" section. I didn't run the check, which the server runs afterwards. I did not look at the screen in a browser, and the new e2e assertion only runs in CI.

**Decided without you**
- The Runs cell shows `row.runs` as the plan says, so a tier with only escalated fix rounds shows 0.
- The "Fix rounds (avg)" cell is muted when it says "not applicable", as is the First pass cell. The plan only said to mute such cells.
