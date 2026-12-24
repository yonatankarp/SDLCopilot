# Verification: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-24 11:04:58 UTC | item 1 | build | passed | 0 | 5.4s |

## Run 1

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/retro/retro.test.ts test/core/architecture.test.ts`

End of the output:

```
✔ server: the core imports no feature; a feature imports only the core and itself (8.462583ms)
✔ page: the same rule for public/js (6.778792ms)
✔ frictionOf: clean record → [] (0.844334ms)
✔ frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each (0.294083ms)
✔ merged with friction starts one retro (AC1) (157.112959ms)
✔ merged without friction: no query, no cost, no ticket (AC2) (80.111042ms)
✔ RETRO=off: no query on merge (AC3) (85.083542ms)
✔ pr_closed / cancelled: no retro (AC4) (76.501125ms)
✔ merged proposal ticket: no retro (AC5) (195.604042ms)
✔ CI-fix evidence shown with file, text, reason, CI ref (AC6) and cost is logged (R21) (225.692125ms)
✔ validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir (AC7, AC17) (124.220041ms)
✔ validate drops text already in CLAUDE.md (AC8) (120.829542ms)
✔ validate drops text pending in another proposal for the same repo (AC9) (234.847666ms)
✔ empty changes → retro item "Proposed nothing.", no ticket (AC10) (118.007ms)
✔ reject → proposal_rejected, files unchanged (AC11) (257.131541ms)
✔ revise with "drop change 2" → new proposal item without it, back in proposal_review (AC12) (333.550583ms)
✔ approve on GitHub repo → only instruction files changed, PR body contains evidence, base unchanged (AC13) (867.416083ms)
✔ approve on local repo → status done, base unchanged until ship() (AC14) (180.9335ms)
✔ redact: token in CI log absent from prompt record and from proposal (AC15) (169.454459ms)
✔ query throws → source stays merged, error item with meta.retro, no proposal (AC16) (116.387083ms)
✔ no CLAUDE.md → append creates it (R19) (289.72625ms)
✔ a proposal ticket builds like any ticket: a later ship run is a build run, not the tool-less retro phase (317.753916ms)
✔ a revision that proposes nothing keeps the previous changes, pending with buttons, in proposal_review (286.984291ms)
✔ a model failure during revision also returns to a pending proposal (219.327292ms)
ℹ tests 24
ℹ suites 0
ℹ pass 24
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4868.804042
```

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (with the Linux sandbox setup)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner; the check here runs on macOS
- `npx tsc && npm test (with the Windows sandbox install)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner
- `node ci/audit.ts --base-lock (pull requests) / node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): network, On pull requests it first fetches the base branch's lockfile from github.com, which is not on the allowed list
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): other, Needs Playwright's Chromium in ~/.cache (the check's HOME is empty) and Linux sandbox packages installed with sudo
- `nightly report (gh issue create/comment/close)` (test.yml / nightly report; nightly): needs secrets, Uses GH_TOKEN to write issues
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Uses GH_TOKEN to set a commit status on api.github.com
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT and runs only on Dependabot PRs
