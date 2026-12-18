# Tasks: Add a 2-minute end-to-end demo walkthrough to the README

Progress: 1 of 4 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Demo mode in the e2e server | done | aef7d00 | passed |
| 2 | Demo spec, config and recorder | in progress | - | - |
| 3 | Drop the board screenshot, update README, docs and docs test | pending | - | - |
| 4 | Record and commit the demo | pending | - | - |

## Notes

### Item 1: Demo mode in the e2e server

I added the demo mode to `test/e2e/serve.ts`, and it only switches on when `E2E_DEMO=1`. I haven't run `npm run check && npm test` or the demo. The server will run the check.

## Decided without you
- Left `playwright.config.ts` untouched, because its per-project `testMatch` already excludes `demo.spec.ts`.
- Set `MAX_PARALLEL: "3"` for all modes, not only the demo, since it matches the existing default.
- In `demoGh`, a `pr view` for a URL it doesn't know (one it never created) answers like the old fake gh does, so nothing breaks.
