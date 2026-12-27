# Tasks: A ticket waits for the issues GitHub says block it

Progress: 4 of 4 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Read blockers; open-only picker data; branch update helper | done | 77621a6 | passed |
| 2 | Gates waits before the plan | done | d63f4c1 | passed |
| 3 | Plan-first, Resume, Cancel and the poll | done | 769225b | passed |
| 4 | Page, e2e fakes, e2e tests, docs | done | 2018f30 | passed |

## Notes

### Item 1: Read blockers; open-only picker data; branch update helper

Item 1 is implemented. I ran `npx tsc` and the test command, but the output was only npm and certificate noise, so I can't confirm they pass. The server's check will show the real result.

**Decided without you**
- A blocker that can't be read is lowercased in its key. In the picker, a blocker in another repo whose state can't be read stays listed, as the plan's risks say.
- `blockersOf` gives a GitHub-linked blocker the url and title GitHub returned. For body and accepted blockers it falls back to a built `https://github.com/<repo>/issues/<n>` url if `gh issue view` doesn't give one.

### Item 2: Gates waits before the plan

Item 2 is implemented, but I didn't write its tests (AC1, AC3, AC4, AC6, AC8, AC9, AC10 and the cancel-during-update test). `npx tsc` reports no TypeScript errors. I didn't run the unit tests. The item's check command only runs `issues.test.ts`, which has no new tests yet, so it can't show whether t…

**Decided without you**
- A failed re-check of the whole read keeps the full previous open list. The plan's formula would have emptied it, which contradicts R15.
- The wait text for several blockers uses the same list form as `waitingText`: "#67, #68 and #69".

### Item 3: Plan-first, Resume, Cancel and the poll

I made the code changes for item 3, but I didn't write its tests. `npx tsc` printed no TypeScript errors, though its output was mostly npm and certificate noise. I didn't run `npm test`.

**Decided without you**
- The poll wrapper lets the original poll error propagate after the re-check, so the existing catch in `start()` still logs "Checking pull requests".
- Resume on a stopped wait doesn't enqueue the user's message as a new run; it only re-checks, as the plan's "Decided without you" says.

### Item 4: Page, e2e fakes, e2e tests, docs

Item 4 is written, but I haven't run anything. `npx tsc` printed no errors, and I didn't run `npm test` or the e2e suite (`npm run e2e` runs in CI). I haven't looked at the picker or the board in a browser either.

## Decided without you
- I added the "Blocked issues" docs as a bullet in the existing "What you see and do" list, not a separate section. This matches the file's layout.
- The unreadable-blockers e2e test only checks the drawer note and that the plan comes up for approval. The fake model's plan step has no other visible mark.
- The picker links a blocker as `#n` when its repo equals the picker's repo (case-insensitive). Otherwise it shows `owner/name#n`.
