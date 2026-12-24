# Tasks: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

Progress: 3 of 3 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Move the friction reader into the core | done | d2e31ba | passed |
| 2 | Memory feature: record on merge, recall in spec/plan/build, MEMORY setting | done | f4c0da6 | passed |
| 3 | Settings toggle and user guide | done | a32b941 | passed |

## Notes

### Item 1: Move the friction reader into the core

Item 1 is done: `Signal`, `frictionOf`, `SECRETS` and `redact` now live in the new `src/core/friction.ts`, so features no longer need to import each other for them. I ran `npx tsc` and it printed no type errors. I didn't run the retro and architecture tests; the server runs that check.

### Item 2: Memory feature: record on merge, recall in spec/plan/build, MEMORY setting

Item 2 is in: merged tickets now record their findings and friction, and later spec, plan and build sessions in the same repo get matching notes. I ran `tsc` and these test files, and all passed: `memory.test.ts` (13 tests), `app.test.ts`, `config.test.ts`, `retro.test.ts` and `architecture.test.ts`…

## Decided without you
- Tests call `lab.core.setStatus` to reach statuses owned by other features, as the retro tests already do.
- The recall test for AC4 uses two follow-up messages to make the keyword-only matches.
- The retro and ship tests' fake setup is not shared; the memory test builds its own small `setup()` in its own file, as the plan describes.

### Item 3: Settings toggle and user guide

Item 3 is in. I didn't run any checks, since the server runs `npx tsc && npm test`.

## Decided without you
- The guide page also lists conflict, PR comment and follow-up runs among the sessions that get notes. It names retro, ship, plan check and visual check as sessions that don't. Both come straight from the spec.
