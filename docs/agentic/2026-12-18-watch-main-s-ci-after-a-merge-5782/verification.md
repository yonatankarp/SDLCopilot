# Verification: Watch main's CI after a merge

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-18 14:54:18 UTC | item 1 | build | passed | 0 | 0.5s |
| 2 | 2026-12-18 14:57:19 UTC | item 2 | build | passed | 0 | 32.0s |
| 3 | 2026-12-18 14:59:46 UTC | item 3 | build | passed | 0 | 27.4s |
| 4 | 2026-12-18 15:00:35 UTC | item 4 | build | passed | 0 | 34.7s |

## Run 1

Command: `npm run check && node --test test/features/ship/watch.test.ts`

End of the output:

```

> sdlcopilot@0.1.0 check
> tsc

✔ commitChecks maps REST check runs and statuses to Check (0.612042ms)
✔ beforeOf (0.105291ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.066ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.193875ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 85.638958
```

## Run 2

Command: `npm run check && node --test test/features/ship/ship.test.ts`

End of the output:

```

> sdlcopilot@0.1.0 check
> tsc

✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (578.842708ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (620.848ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (316.822084ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (472.062916ms)
✔ a closed PR keeps its branch: the work is nowhere else (403.479125ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (495.657708ms)
✔ a merge conflict leaves your checkout as it was (306.621375ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (170.082833ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (510.662417ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.48225ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1156.64975ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (848.27425ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (759.179041ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (858.989375ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (671.0725ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (504.588042ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (514.216917ms)
✔ a PR run over the cap is held and doesn't count (542.190458ms)
✔ CI still running, or no CI at all: the lab waits and never merges (1692.5445ms)
✔ review comments: only people with write access, not bots, each comment once (2901.87075ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1577.17075ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1240.586583ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (916.170208ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1174.409375ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1413.251417ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1988.49325ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (976.964292ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.366417ms)
✔ an open PR's CI is kept per check, with when it was read (494.905125ms)
✔ the detail has no changes and says why once the worktree is removed (297.076458ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (529.912ms)
✔ a draft PR with green CI is not merged (497.363042ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.169166ms)
✔ the PR line: review, CI count and merging, each left out when unknown (526.058042ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (511.358541ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.181042ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (502.891459ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (519.241459ms)
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (520.02725ms)
✔ pending checks hold the decision even when one has failed (523.251542ms)
✔ no CI on the merge commit gives up after the default 120 minutes (525.807833ms)
✔ a custom watch limit gives up on pending checks with a note (509.342959ms)
✔ a gave-up watch after GitHub errors says the last error (505.063625ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (833.836459ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (548.621416ms)
ℹ tests 45
ℹ suites 0
ℹ pass 45
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 31653.838542
```

## Run 3

Command: `npm run check && node --test test/features/ship/ship.test.ts`

End of the output:

```

> sdlcopilot@0.1.0 check
> tsc

✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (619.904792ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (659.548208ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (357.970667ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (482.595583ms)
✔ a closed PR keeps its branch: the work is nowhere else (394.453166ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (495.242833ms)
✔ a merge conflict leaves your checkout as it was (308.314166ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (167.448458ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (504.129292ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.549375ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (640.276417ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (732.292333ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (748.579625ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (857.262959ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (660.633167ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (506.569458ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (501.61775ms)
✔ a PR run over the cap is held and doesn't count (384.602209ms)
✔ CI still running, or no CI at all: the lab waits and never merges (390.261167ms)
✔ review comments: only people with write access, not bots, each comment once (639.890125ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (468.803ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (464.5885ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (451.297208ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (572.388291ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (891.692291ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1589.121916ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (809.166917ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.325291ms)
✔ an open PR's CI is kept per check, with when it was read (412.091167ms)
✔ the detail has no changes and says why once the worktree is removed (238.398083ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (481.578458ms)
✔ a draft PR with green CI is not merged (472.1645ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.180542ms)
✔ the PR line: review, CI count and merging, each left out when unknown (484.117709ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (476.728ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.159542ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (551.006833ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (535.244625ms)
Reading main of /private/tmp/claude/lab-ship-vnTfaC/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (530.159708ms)
✔ pending checks hold the decision even when one has failed (552.113833ms)
✔ no CI on the merge commit gives up after the default 120 minutes (587.2185ms)
✔ a custom watch limit gives up on pending checks with a note (502.797625ms)
✔ a gave-up watch after GitHub errors says the last error (514.149584ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (830.06025ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (568.664375ms)
✔ an open failure ticket pauses lab merges into that branch with one note (658.856667ms)
✔ a paused PR still gets comment and CI-fix runs (580.6045ms)
✔ cancelling the failure ticket resumes merging (535.049917ms)
✔ a later green commit on the base branch ends the pause (542.175625ms)
✔ the pause covers only that repo and branch (1497.247167ms)
ℹ tests 50
ℹ suites 0
ℹ pass 50
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 27004.063375
```

## Run 4

Command: `npm run check && npm test`

End of the output:

````
session), without you (11.977041ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (26.533875ms)
✔ cancelling a spec waiting for review (2.688166ms)
✔ a plan you sent back comes back to you, not to the plan check (3.449125ms)
✔ spec_review summary counts the spec's acceptance criteria (0.926ms)
✔ plan output stores the task list and plan.md shows it; the check prompt lists tasks from three items (1.458458ms)
✔ approving over the cap runs the next phase (22.225375ms)
✔ AC3: a five-item plan where no item lists AC3: the check reports it uncovered and the plan waits for you (34.634666ms)
✔ AC4: a five-item plan where item 2 has no check command: the problem names item 2 and the plan waits for you (35.398708ms)
✔ a check command with \| keeps the Checks row to two cells (0.657542ms)
✔ pipes, backslashes and trailing backslashes keep two cells (0.0975ms)
✔ a multi-line check command stays on one line (0.075083ms)
✔ no command shows none; a plain command is unchanged (0.059042ms)
✔ the request: the issue's body, and only the comments of people with write access (0.68275ms)
✔ getIssue reads what gh returns, with each comment's role (0.396959ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (4.059333ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.58225ms)
✔ the lab's built-in forms have no example placeholders (0.217291ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.118709ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.102667ms)
✔ a restart: a running ticket's issue says stopped, not building (22.912292ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (22.562583ms)
✔ a restart: every status it cuts off is stopped on the issue (23.005583ms)
✔ a restart leaves the issues of tickets it doesn't move alone (23.022333ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (21.947959ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (103.108292ms)
✔ a restart tells no other feature: no status hook, no milestone (22.653083ms)
✔ unfence: GitHub's ```text fence comes off (0.560958ms)
✔ unfence: backticks inside stay (0.274083ms)
✔ unfence: anything but one whole block is left as is (0.451166ms)
✔ unfence: an empty block is empty (0.257708ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.70725ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.15275ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.219292ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.065375ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (185.040958ms)
✔ AC5: an empty status log shows no zero time, in either time section (0.837542ms)
✔ a log that exists still gets the split table (0.2165ms)
✔ table cells escape backslashes before pipes (0.859584ms)
✔ statusRows and split: AC2 (1.188042ms)
✔ asks: AC3 (0.884833ms)
✔ phases: AC4 (0.289708ms)
✔ partial timing: AC5 (0.350125ms)
✔ partial runs (0.166917ms)
✔ no asks: AC6 (0.133417ms)
✔ markdown sections: AC1 content (0.359833ms)
✔ same numbers as the Debug tab: AC8 (0.321833ms)
✔ aggregate: AC10 (0.387916ms)
✔ aggregate: empty: AC12 (0.103708ms)
✔ matchesFilter: AC9 (0.723625ms)
✔ an incomplete status log never reads as 'never needed you' or 'No gates.' (0.984875ms)
✔ a complete log with no asks still says the ticket never needed you (0.120208ms)
✔ a retro's cost on the ticket is not missing run data (1.423167ms)
✔ cost no run or retro explains is still flagged (0.195084ms)
✔ filters by repo and date: AC9 (4.85025ms)
✔ no match: AC12 (0.588875ms)
✔ bad date gives 400 (0.581208ms)
✔ a running ticket grows and is active: AC11 (0.64225ms)
✔ artifacts gives report.md (0.735625ms)
✔ debug.js draws retro items and retro errors in a card (0.430041ms)
✔ retro.js gives proposal_review a Now screen with the three actions in the bar (0.4345ms)
✔ a proposal ticket builds like any ticket: a later ship run is a build run, not the tool-less retro phase (875.912625ms)
✔ a revision that proposes nothing keeps the previous changes, pending with buttons, in proposal_review (834.054959ms)
✔ a model failure during revision also returns to a pending proposal (767.975458ms)
✔ frictionOf: clean record → [] (0.786292ms)
✔ frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each (0.201958ms)
✔ merged with friction starts one retro (AC1) (565.594834ms)
✔ merged without friction: no query, no cost, no ticket (AC2) (385.166917ms)
✔ RETRO=off: no query on merge (AC3) (403.677667ms)
✔ pr_closed / cancelled: no retro (AC4) (368.060583ms)
✔ merged proposal ticket: no retro (AC5) (613.637625ms)
✔ CI-fix evidence shown with file, text, reason, CI ref (AC6) and cost is logged (R21) (354.40625ms)
✔ validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir (AC7, AC17) (261.518917ms)
✔ validate drops text already in CLAUDE.md (AC8) (345.747709ms)
✔ validate drops text pending in another proposal for the same repo (AC9) (605.9165ms)
✔ empty changes → retro item "Proposed nothing.", no ticket (AC10) (323.246209ms)
✔ reject → proposal_rejected, files unchanged (AC11) (394.258833ms)
✔ revise with "drop change 2" → new proposal item without it, back in proposal_review (AC12) (577.357584ms)
✔ approve on GitHub repo → only instruction files changed, PR body contains evidence, base unchanged (AC13) (1188.442625ms)
✔ approve on local repo → status done, base unchanged until ship() (AC14) (417.467291ms)
✔ redact: token in CI log absent from prompt record and from proposal (AC15) (376.078333ms)
✔ query throws → source stays merged, error item with meta.retro, no proposal (AC16) (301.964042ms)
✔ no CLAUDE.md → append creates it (R19) (373.550667ms)
✔ review.md: each round with its verdict and who reviewed (322.19275ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (7.806583ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (119.85975ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (8.411ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.159291ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (2.929166ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (11.136666ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.135458ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.2065ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.174708ms)
✔ reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't (0.147458ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.117041ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (3.833583ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.198791ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2039.497958ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1456.05225ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (496.379875ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (904.45ms)
✔ a closed PR keeps its branch: the work is nowhere else (940.438375ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1013.287875ms)
✔ a merge conflict leaves your checkout as it was (532.502375ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (300.076417ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (736.706083ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.566625ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (967.86825ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (875.3955ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (872.454459ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (981.085667ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (732.528375ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (565.793083ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (552.982417ms)
✔ a PR run over the cap is held and doesn't count (425.386166ms)
✔ CI still running, or no CI at all: the lab waits and never merges (449.338875ms)
✔ review comments: only people with write access, not bots, each comment once (715.53275ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (550.235625ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (610.595834ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (540.383375ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (629.104417ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (899.003125ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1334.295375ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (809.566208ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.293666ms)
✔ an open PR's CI is kept per check, with when it was read (427.867667ms)
✔ the detail has no changes and says why once the worktree is removed (268.459792ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (460.451208ms)
✔ a draft PR with green CI is not merged (443.5165ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.147292ms)
✔ the PR line: review, CI count and merging, each left out when unknown (440.337125ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (434.902542ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.148708ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (543.115708ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (541.318583ms)
Reading main of /private/tmp/claude/lab-ship-MkGnFo/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (551.444083ms)
✔ pending checks hold the decision even when one has failed (551.169459ms)
✔ no CI on the merge commit gives up after the default 120 minutes (520.692416ms)
✔ a custom watch limit gives up on pending checks with a note (514.928ms)
✔ a gave-up watch after GitHub errors says the last error (517.205583ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (848.617167ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (559.348209ms)
✔ an open failure ticket pauses lab merges into that branch with one note (496.713667ms)
✔ a paused PR still gets comment and CI-fix runs (615.336458ms)
✔ cancelling the failure ticket resumes merging (597.280083ms)
✔ a later green commit on the base branch ends the pause (555.127208ms)
✔ the pause covers only that repo and branch (1588.78575ms)
✔ commitChecks maps REST check runs and statuses to Check (0.528375ms)
✔ beforeOf (0.098834ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.064334ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.137208ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1315.021625ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (2460.548291ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1775.885292ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1119.584458ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1299.322125ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1264.392375ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (2491.183375ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (1541.095708ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (3305.649708ms)
✔ two items build in one run as today (339.6025ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (988.203208ms)
✔ item 3 check fails: a fix in its session, then item 4 (1289.17525ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (459.341667ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (1162.874834ms)
✔ an item with no changes is done with no commit; tasks.md says so (678.836042ms)
✔ noteOf and renderProgress (0.218375ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.073375ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (3.106125ms)
✔ npm ci installs into the worktree; a missing tool says so (707.789458ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (269.525791ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (361.630667ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.874458ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.382541ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.161583ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.312875ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (527.247041ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.287708ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (258.229125ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.450792ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (769.104ms)
ℹ tests 377
ℹ suites 0
ℹ pass 367
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 34234.233958
````
