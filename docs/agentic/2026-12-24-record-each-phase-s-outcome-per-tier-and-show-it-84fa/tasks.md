# Tasks: Record each phase's outcome per tier and show it on the Report

Progress: 1 of 3 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Record which fix round each run is | done | e65ecfc | passed |
| 2 | Phase outcomes and the tier table in the report model | in progress | - | - |
| 3 | Tiers per phase section on the Report screen, docs | pending | - | - |

## Notes

### Item 1: Record which fix round each run is

Item 1 is done. Each agent run now saves which kind of fix round it is, and `npx tsc` and the item's check tests pass (219 pass, 0 fail).

**Decided without you**
- In the ship tests I read `s.store.listItems("t-1")` for `run` items, because `s.items` only holds items emitted as events. The ship lab does record `run` items, so no job-level assertion was needed.
- `memory.test.ts` needed no edit. It is only in the check command, and it passes.
