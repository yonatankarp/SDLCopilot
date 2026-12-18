# Verification: Watch main's CI after a merge

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-18 14:54:18 UTC | item 1 | build | passed | 0 | 0.5s |
| 2 | 2026-12-18 14:57:19 UTC | item 2 | build | passed | 0 | 32.0s |
| 3 | 2026-12-18 14:59:46 UTC | item 3 | build | passed | 0 | 27.4s |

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
