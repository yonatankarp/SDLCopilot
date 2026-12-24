# Tasks: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

Progress: 1 of 3 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Move the friction reader into the core | done | d2e31ba | passed |
| 2 | Memory feature: record on merge, recall in spec/plan/build, MEMORY setting | in progress | - | - |
| 3 | Settings toggle and user guide | pending | - | - |

## Notes

### Item 1: Move the friction reader into the core

Item 1 is done: `Signal`, `frictionOf`, `SECRETS` and `redact` now live in the new `src/core/friction.ts`, so features no longer need to import each other for them. I ran `npx tsc` and it printed no type errors. I didn't run the retro and architecture tests; the server runs that check.
