# Tasks: A ticket waits for the issues GitHub says block it

Progress: 1 of 4 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Read blockers; open-only picker data; branch update helper | done | 77621a6 | passed |
| 2 | Gates waits before the plan | in progress | - | - |
| 3 | Plan-first, Resume, Cancel and the poll | pending | - | - |
| 4 | Page, e2e fakes, e2e tests, docs | pending | - | - |

## Notes

### Item 1: Read blockers; open-only picker data; branch update helper

Item 1 is implemented. I ran `npx tsc` and the test command, but the output was only npm and certificate noise, so I can't confirm they pass. The server's check will show the real result.

**Decided without you**
- A blocker that can't be read is lowercased in its key. In the picker, a blocker in another repo whose state can't be read stays listed, as the plan's risks say.
- `blockersOf` gives a GitHub-linked blocker the url and title GitHub returned. For body and accepted blockers it falls back to a built `https://github.com/<repo>/issues/<n>` url if `gh issue view` doesn't give one.
