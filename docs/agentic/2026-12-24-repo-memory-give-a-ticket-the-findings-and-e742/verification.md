# Verification: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-24 11:04:58 UTC | item 1 | build | passed | 0 | 5.4s |
| 2 | 2026-12-24 11:06:45 UTC | item 2 | build | passed | 0 | 6.0s |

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

## Run 2

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/memory/memory.test.ts test/core/app.test.ts test/core/config.test.ts test/features/retro/retro.test.ts`

End of the output:

```
✔ defaultDataDir is ~/.sdlcopilot (1.031041ms)
✔ first start prints the token link, a restart names SDLCopilot and keeps the token (32.9085ms)
✔ a second start on a busy port says the lab is already running, before it opens the database (1.069959ms)
✔ the server refuses to run from a ticket's worktree, and runs from anywhere else (0.694708ms)
✔ settings saved in the app override the environment's, DATA_DIR excepted, and apply at once (37.691792ms)
✔ the server installs the item-by-item build (tasks), so a plan of three or more items is built item by item (8.602541ms)
✔ proof: the data folder is private to you (0700): it holds lab.db, the token hash and every worktree (9.104708ms)
✔ a flag beats the environment, a saved value beats the flag at once, and reset falls back (22.161125ms)
✔ a saved setting longer than 4000 characters is refused with 400 and nothing is saved (12.137ms)
✔ invalid values are refused, on save and at start (23.67775ms)
✔ PORT and OPEN_BROWSER need a restart; every other setting applies live (18.196292ms)
✔ a saved REPO_ROOTS changes the repos offered without a restart (34.546875ms)
✔ flags match a setting in any case, with - or _, and the last wins (3.493584ms)
✔ flags refuse an unknown setting, a missing value, DATA_DIR and a bare argument (0.278417ms)
✔ resolve: saved beats flag beats env, else default; env is one object that follows refresh (2.868666ms)
✔ settings come from declarations: the list, the flags known, restart-only, defaults and checks; a name declared twice is refused (0.295958ms)
✔ the server's settings: every default passes its check and is the one its meaning names; only PORT and OPEN_BROWSER wait for a restart (245.515458ms)
✔ AC1: a merged ticket's review finding reaches a later build session in the same repo that touches the same file (49.317541ms)
Memory: recall failed: Error: no such table: memory_item
    at Object.session (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1fnuc8-e742/src/features/memory/index.ts:83:26)
    at file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1fnuc8-e742/src/core/runner.ts:328:103
    at Array.map (<anonymous>)
    at run (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1fnuc8-e742/src/core/runner.ts:328:49)
    at pump (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1fnuc8-e742/src/core/runner.ts:173:12)
    at Object.enqueue (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1fnuc8-e742/src/core/runner.ts:162:5)
    at Object.run (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1fnuc8-e742/test/features/memory/memory.test.ts:61:9)
    at TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1fnuc8-e742/test/features/memory/memory.test.ts:194:21)
    at async Test.run (node:internal/test_runner/test:1409:7)
    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
  code: 'ERR_SQLITE_ERROR',
  errcode: 1,
  errstr: 'SQL logic error'
}
✔ AC2: another repo or unrelated files: no memory section, no "Added by memory" (35.552667ms)
✔ AC3: a security finding, a CI fix run and a failed check are each recalled with kind and reference (2.26125ms)
✔ AC4: eight matches give exactly 5 path matches, each naming its source; a later fix session also gets at most 5 (2.282458ms)
✔ AC5: cancelled, PR closed, Done on GitHub, failed and proposal tickets store nothing (3.09475ms)
✔ AC6: spec, plan, spec revision, review fix, CI fix and PR comment sessions get memory; review and security sessions don't (1.989375ms)
✔ AC7: keywords: flaky + uploader match, flaky alone doesn't (3.045125ms)
✔ AC8: a finding carried into round 2 is stored once as round 1; a second merge adds nothing (3.496125ms)
✔ AC9: MEMORY off applies without a restart; RETRO off still records (2.038042ms)
✔ AC10: secrets are redacted and long text is cut to 1,000 characters (2.014292ms)
✔ AC11: recall that throws leaves the run done without memory; recording that throws leaves the ticket merged with an error line (23.306541ms)
✔ pathsIn, normPath and keywords (0.418083ms)
✔ rank: own file before changed-files-only, more overlap first, then newer; same text from two tickets shown once from the newest (0.123917ms)
✔ frictionOf: clean record → [] (0.831125ms)
✔ frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each (0.223333ms)
✔ merged with friction starts one retro (AC1) (165.654709ms)
✔ merged without friction: no query, no cost, no ticket (AC2) (87.068917ms)
✔ RETRO=off: no query on merge (AC3) (85.32875ms)
✔ pr_closed / cancelled: no retro (AC4) (74.766334ms)
✔ merged proposal ticket: no retro (AC5) (211.345166ms)
✔ CI-fix evidence shown with file, text, reason, CI ref (AC6) and cost is logged (R21) (178.06125ms)
✔ validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir (AC7, AC17) (120.802ms)
✔ validate drops text already in CLAUDE.md (AC8) (119.601958ms)
✔ validate drops text pending in another proposal for the same repo (AC9) (240.151708ms)
✔ empty changes → retro item "Proposed nothing.", no ticket (AC10) (122.395625ms)
✔ reject → proposal_rejected, files unchanged (AC11) (297.304208ms)
✔ revise with "drop change 2" → new proposal item without it, back in proposal_review (AC12) (302.790834ms)
✔ approve on GitHub repo → only instruction files changed, PR body contains evidence, base unchanged (AC13) (1167.759708ms)
✔ approve on local repo → status done, base unchanged until ship() (AC14) (264.946833ms)
✔ redact: token in CI log absent from prompt record and from proposal (AC15) (208.050083ms)
✔ query throws → source stays merged, error item with meta.retro, no proposal (AC16) (141.182333ms)
✔ no CLAUDE.md → append creates it (R19) (219.686292ms)
✔ a proposal ticket builds like any ticket: a later ship run is a build run, not the tool-less retro phase (264.097583ms)
✔ a revision that proposes nothing keeps the previous changes, pending with buttons, in proposal_review (272.319958ms)
✔ a model failure during revision also returns to a pending proposal (211.672ms)
ℹ tests 52
ℹ suites 0
ℹ pass 52
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5199.155167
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
