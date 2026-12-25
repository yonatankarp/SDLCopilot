# Verification: Record each phase's outcome per tier and show it on the Report

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-25 00:21:28 UTC | item 1 | build | passed | 0 | 85.8s |
| 2 | 2026-12-25 00:22:29 UTC | item 2 | build | passed | 0 | 0.8s |
| 3 | 2026-12-25 00:22:49 UTC | item 3 | build | passed | 0 | 1.0s |

## Run 1

Command: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/gates/gates.test.ts test/features/gates/auto-approve.test.ts test/features/checks/checks.test.ts test/features/review/review.test.ts test/features/security/security.test.ts test/features/ship/ship.test.ts test/features/memory/memory.test.ts`

End of the output:

```
y1rezho-84fa/src/core/runner.ts:343:103
    at Array.map (<anonymous>)
    at run (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1rezho-84fa/src/core/runner.ts:343:49)
    at pump (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1rezho-84fa/src/core/runner.ts:173:12)
    at Object.enqueue (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1rezho-84fa/src/core/runner.ts:162:5)
    at Object.run (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1rezho-84fa/test/features/memory/memory.test.ts:61:9)
    at TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my1rezho-84fa/test/features/memory/memory.test.ts:198:21)
    at async Test.run (node:internal/test_runner/test:1409:7)
    at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
  code: 'ERR_SQLITE_ERROR',
  errcode: 1,
  errstr: 'SQL logic error'
}
✔ AC2: another repo or unrelated files: no memory section, no "Added by memory" (32.635959ms)
✔ AC3: a security finding, a CI fix run and a failed check are each recalled with kind and reference (2.361042ms)
✔ AC4: eight matches give exactly 5 path matches, each naming its source; a later fix session also gets at most 5 (2.754084ms)
✔ AC5: cancelled, PR closed, Done on GitHub, failed and proposal tickets store nothing (2.502708ms)
✔ AC6: spec, plan, spec revision, review fix, CI fix and PR comment sessions get memory; review and security sessions don't (2.044708ms)
✔ AC7: keywords: flaky + uploader match, flaky alone doesn't (1.76325ms)
✔ AC8: a finding carried into round 2 is stored once as round 1; a second merge adds nothing (1.881042ms)
✔ AC9: MEMORY off applies without a restart; RETRO off still records (1.882375ms)
✔ AC10: secrets are redacted and long text is cut to 1,000 characters (1.913584ms)
✔ AC11: recall that throws leaves the run done without memory; recording that throws leaves the ticket merged with an error line (17.405667ms)
✔ pathsIn, normPath and keywords (0.397209ms)
✔ rank: own file before changed-files-only, more overlap first, then newer; same text from two tickets shown once from the newest (0.121625ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (14.457166ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (38.051958ms)
✔ a stuck review after a balanced fix tries one fix on the strong tier with the same findings; stuck again, it stops for you (ticket 1a22) (48.410791ms)
✔ a stuck review after a fix on a strong build stops for you, as today: no strong round (11.431542ms)
✔ a stuck review with less budget left than one build run stops for you and says it didn't try strong (9.453833ms)
✔ a stuck review at the round limit fails as today: no strong round (9.464041ms)
✔ after a strong round that made progress, the next fix runs on the build tier again (15.538334ms)
✔ a new cycle (a follow-up after the review) follows up on the last review and reads what changed since it (11.101625ms)
✔ on an open PR, a run that changed no code since the last passing review isn't reviewed or pushed: it goes back to watching (fbd2) (10.860667ms)
✔ a build that changed nothing isn't reviewed and waits for you, on auto-approve too; a reviewer without a findings list stops the ticket for you (11.955167ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.143708ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (3.155417ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (4.927875ms)
✔ visual text and blocking rule in prompt (0.104208ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.090458ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.151083ms)
✔ followUp: a follow-up matches its finding by id, whatever the title (0.033583ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.117708ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.090916ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (4.675625ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.201125ms)
✔ the reviewer's security flag is stored in meta.security (3.772958ms)
✔ the review's schema asks for security relevance with a reason (0.038542ms)
✔ every fix prompt has the run check a blocker again before listing it under Needs you (0.090417ms)
✔ ticket 7629: a decision you send after the spec reaches the next code review and the security review, and wins over the spec (4.664458ms)
✔ re-roll#294: the linked issue as GitHub has it now reaches the code and security reviews, and a failed read is said, not fatal (10.079542ms)
✔ proof: a previous finding the reviewer reports again in other words is one finding, and a fix that fixed nothing is stuck (0.117209ms)
✔ the reviewer's context comes from the features (reviewContext): the docs, the issue and the screens land in the prompt as before; the first feature to give a part wins (4.673334ms)
✔ README change, reviewer not flagging: skipped item, done, 2 calls (7.728ms)
✔ shell-pattern change: security runs before done; the trigger names the pattern and file (5.04175ms)
✔ no pattern but the reviewer flags: runs, flag recorded (4.533959ms)
✔ patterns [] and no flag: skipped; patterns [] and a flag: runs (5.85575ms)
✔ review blocking: no security run in that round (5.973583ms)
✔ the security call is read-only, fresh, strong and high (4.939583ms)
✔ blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings (8.978459ms)
✔ blocking without a line: a suggestion, ticket done (5.435917ms)
✔ suggestions only: done; in the item and security.md (3.347542ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove false) (6.943ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove true) (6.617ms)
✔ round 2 runs although the diff no longer matches (5.310209ms)
✔ no findings list, or a throwing query: security_failed with an error, no done (8.154292ms)
✔ round 2: prompt has previous-findings; an unanswered blocking finding is carried and still blocks (4.676917ms)
✔ security.md has both rounds with trigger, file:line, exploit, fix and follow-ups (8.689541ms)
✔ status security_reviewing while running; cancel works; a restart marks it interrupted (3.068708ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (1092.197ms)
✔ a base branch GitHub doesn't have (only on your machine): the PR targets GitHub's default branch, with a note (594.315208ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (418.3565ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (775.023125ms)
✔ a closed PR keeps its branch: the work is nowhere else (633.779167ms)
✔ a stopped ticket whose PR you merged on GitHub ends Merged; open or closed, or running again, it stays (1483.107291ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (733.315875ms)
✔ a merge conflict leaves your checkout as it was (443.601875ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (230.411333ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (713.827541ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.505125ms)
✔ decidedSection: the approved plan's decisions and the build's, in two groups (0.108542ms)
✔ decidedSection: empty groups are left out, and earlier plans and planning runs don't count (0.115375ms)
✔ the PR body groups the plan's and the build's decisions (572.464791ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1095.604916ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1379.289875ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1332.749792ms)
✔ the server answers while the push is slow: shipping doesn't stall it (1833.380583ms)
✔ the PR branch moved on GitHub: the lab merges it in, then pushes, never forced (1538.209041ms)
✔ the PR branch on GitHub conflicts with the ticket's commits: the agent resolves it, the lab pushes the merge (1587.51375ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1474.513292ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1016.808833ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (910.288584ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (720.894333ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (944.665125ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1000.029209ms)
✔ a PR run over the cap is held and doesn't count (603.965916ms)
✔ CI still running, or no CI at all: the lab waits and never merges (634.082208ms)
✔ a pending check GitHub doesn't require (a reminder status) doesn't hold the merge once every required check passed (830.535458ms)
✔ with no required checks (or gh can't tell), every check counts: a pending one holds the merge (631.709791ms)
✔ review comments: only people with write access, not bots, each comment once (1243.009459ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (782.118167ms)
✔ proof: a reviewer's CHANGES_REQUESTED stops the auto-merge, even with CI green, and waits for you (615.938583ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (767.633833ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (806.564917ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1191.998625ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1403.274416ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (2399.770834ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1308.535916ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.354916ms)
✔ an open PR's CI is kept per check, with when it was read (602.499292ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (267.046125ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (621.035208ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.165834ms)
✔ the PR line: review, CI count and merging, each left out when unknown (607.832083ms)
✔ the PR's opening time is kept across polls (756.483958ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (851.900625ms)
✔ the PR description, from the features' parts, is as before: the issue's Closes line, the Screenshots section, the audit trail's footer (926.365791ms)
✔ a push to an open PR updates only the Screenshots section (1548.558792ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (1133.073167ms)
✔ a closed PR deletes the ticket's image branch, here and on GitHub (975.262125ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (853.2785ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (684.11375ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (744.462834ms)
Reading main of /private/tmp/claude/sdlt-zFc8M9/lab-ship-pVE8qk/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (758.972291ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (745.703125ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (1465.621292ms)
✔ pending checks hold the decision even when one has failed (717.914167ms)
✔ no CI on the merge commit gives up after the default 120 minutes (733.779166ms)
✔ checks still running keep the watch past the limit, up to 24 hours (730.375834ms)
✔ a gave-up watch after GitHub errors says the last error (708.582666ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (1173.291792ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (820.682084ms)
✔ an open failure ticket pauses lab merges into that branch with one note (619.394625ms)
✔ a paused PR still gets comment and CI-fix runs (1834.8195ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (707.138875ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (697.0375ms)
✔ cancelling the failure ticket resumes merging (728.145042ms)
✔ a later green commit on the base branch ends the pause (825.106834ms)
✔ the pause covers only that repo and branch (2313.65725ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (645.070958ms)
✔ risky: a docs-only PR merges as before (760.665291ms)
✔ risky: RISKY_PATHS="" turns the hold off (780.193625ms)
✔ risky: custom globs replace the defaults (1837.257ms)
✔ risky: a rename away from a risky path is held (551.108875ms)
✔ risky: only the PR's own files count, not files from merging the base (1226.668166ms)
✔ risky: unreadable files never merge; a later good read does (709.605667ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1032.570208ms)
✔ risky: reverting the risky file lets it auto-merge (687.527083ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1392.83625ms)
✔ risky: Merge of a held PR waits only for the required checks, like the lab's own merge (679.465666ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (749.481167ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (706.050833ms)
✔ risky: Merge refuses when the head moved since the hold (716.937458ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (702.518042ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (2773.971666ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1351.841709ms)
✔ risky: the board line says it waits for you instead of merges when green (1135.385583ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (689.410625ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (1207.177959ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (617.575167ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (884.532667ms)
ℹ tests 219
ℹ suites 0
ℹ pass 219
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 84980.880416
```

## Run 2

Command: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/report/model.test.ts test/features/report/route.test.ts`

End of the output:

```
✔ statusRows and split: AC2 (1.465959ms)
✔ asks: AC3 (0.5665ms)
✔ phases: AC4 (0.29325ms)
✔ partial timing: AC5 (0.386167ms)
✔ an incomplete status log never reads as 'never needed you' or 'No gates.' (0.169ms)
✔ table cells escape backslashes before pipes (0.1475ms)
✔ a retro's cost on the ticket is not missing run data; cost nothing explains still is (0.365542ms)
✔ partial runs (0.12375ms)
✔ no asks: AC6 (0.1125ms)
✔ markdown sections: AC1 content (0.32775ms)
✔ same numbers as the Debug tab: AC8 (0.214166ms)
✔ aggregate: AC10 (0.472334ms)
✔ aggregate: empty: AC12 (0.068292ms)
✔ matchesFilter: AC9 (1.08375ms)
✔ phase outcomes: spec approved first time, plan revised once (AC1) (0.22525ms)
✔ build outcomes: check fix, clean pass, PR comments and conflicts, still running (AC2, AC3, AC4) (0.184666ms)
✔ an escalated fix counts under strong; a CI fix is a fix round (AC5) (0.2985ms)
✔ reviewer phases show runs and cost, not first pass (AC6) (0.135667ms)
✔ first-pass rate leaves out open runs (AC7) (0.108333ms)
✔ tickets from before outcomes load as unknown (AC9) (0.164125ms)
✔ tier costs add up to the runs' cost (AC10) (0.216875ms)
✔ tier groups come in phase order (0.384041ms)
✔ filters by repo and date: AC9 (4.887792ms)
✔ no match: AC12 (0.616625ms)
✔ bad date gives 400 (0.611458ms)
✔ a running ticket grows and is active: AC11 (0.895209ms)
✔ artifacts gives report.md (0.928542ms)
✔ tiers per phase follow the repo and date filters (AC8) (1.277709ms)
ℹ tests 28
ℹ suites 0
ℹ pass 28
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 172.559375
```

## Run 3

Command: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/report/model.test.ts test/features/report/route.test.ts test/docs/docs.test.ts test/core/ui-style.test.ts`

End of the output:

```
✔ feature and core stylesheets use tokens, not raw colours (2.812791ms)
✔ no decorative gradients or glows (1.309292ms)
✔ no emoji in the page chrome (4.880458ms)
✔ no remote assets (0.6455ms)
✔ the Settings screen's styles stay on it: every selector starts with #settings (0.675333ms)
✔ relative links in Markdown point at existing files (31.611ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (91.039625ms)
✔ LICENSE is MIT and package metadata declares it (0.4ms)
✔ README: sections in order, badges, screenshots, no developer content (0.825834ms)
✔ testing doc: four layers in order, what each catches and misses, #51 and links (0.21ms)
✔ eval guide: task layout, adding a task, results and cost (0.189375ms)
✔ architecture doc: pipeline diagram and one paragraph per problem, each linked to a design note (0.219958ms)
✔ the user guide covers every topic (18.440459ms)
✔ memory guide covers what is remembered and where it shows (0.196458ms)
✔ the configuration guide has a table row for every setting the code reads (200.438375ms)
✔ the budget defaults in the configuration guide and the Settings screen are the code's (0.323458ms)
✔ visual-check guide covers R25 (0.125ms)
✔ the upgrade note covers the rename (0.057083ms)
✔ developer doc has layout, commands and screenshots (0.085958ms)
✔ demo segments: idle sped up to fit, too much normal time is an error (0.842458ms)
✔ the configuration guide states the priority order, the flag syntax and the restart-only settings (0.094833ms)
✔ statusRows and split: AC2 (1.529958ms)
✔ asks: AC3 (0.550125ms)
✔ phases: AC4 (0.296541ms)
✔ partial timing: AC5 (0.378292ms)
✔ an incomplete status log never reads as 'never needed you' or 'No gates.' (0.174375ms)
✔ table cells escape backslashes before pipes (0.129417ms)
✔ a retro's cost on the ticket is not missing run data; cost nothing explains still is (0.333167ms)
✔ partial runs (0.120042ms)
✔ no asks: AC6 (0.164583ms)
✔ markdown sections: AC1 content (0.305792ms)
✔ same numbers as the Debug tab: AC8 (0.204666ms)
✔ aggregate: AC10 (0.91125ms)
✔ aggregate: empty: AC12 (0.066292ms)
✔ matchesFilter: AC9 (0.972167ms)
✔ phase outcomes: spec approved first time, plan revised once (AC1) (0.236959ms)
✔ build outcomes: check fix, clean pass, PR comments and conflicts, still running (AC2, AC3, AC4) (0.178584ms)
✔ an escalated fix counts under strong; a CI fix is a fix round (AC5) (0.228416ms)
✔ reviewer phases show runs and cost, not first pass (AC6) (0.119417ms)
✔ first-pass rate leaves out open runs (AC7) (0.110042ms)
✔ tickets from before outcomes load as unknown (AC9) (0.17025ms)
✔ tier costs add up to the runs' cost (AC10) (0.187875ms)
✔ tier groups come in phase order (0.232541ms)
✔ filters by repo and date: AC9 (4.981ms)
✔ no match: AC12 (0.604083ms)
✔ bad date gives 400 (0.601167ms)
✔ a running ticket grows and is active: AC11 (0.648875ms)
✔ artifacts gives report.md (0.750709ms)
✔ tiers per phase follow the repo and date filters (AC8) (1.428208ms)
ℹ tests 49
ℹ suites 0
ℹ pass 49
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 435.393709
```

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap. The same steps run here once, on macOS.
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the Windows sandbox install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04. On pull requests it also fetches the base lockfile from GitHub.
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04, and it needs a Playwright Chromium download and the Linux sandbox packages
- `nightly issue report (gh issue create/comment/close)` (test.yml / nightly-report; nightly): needs secrets, Uses GH_TOKEN (github.token) to open or close the nightly issue
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Sets a commit status with GH_TOKEN (github.token)
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT, and only runs for Dependabot PRs
