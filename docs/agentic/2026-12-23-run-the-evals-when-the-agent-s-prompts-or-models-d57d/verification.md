# Verification: Run the evals when the agent's prompts or models change

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-23 09:00:55 UTC | full check | build | failed | 1 | 67.1s |
| 2 | 2026-12-23 09:03:32 UTC | full check | after fix 1 | failed | 1 | 66.4s |

## Run 1

Command: `npx tsc && npm test && node ci/audit.ts`

End of the output:

```
 clears a row still watched (1173.4445ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (1462.708792ms)
✔ a base branch GitHub doesn't have (only on your machine): the PR targets GitHub's default branch, with a note (849.718084ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (583.6525ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1122.33125ms)
✔ a closed PR keeps its branch: the work is nowhere else (762.552875ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (734.128083ms)
✔ a merge conflict leaves your checkout as it was (420.437833ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (240.437416ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (729.347125ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.570042ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1072.006875ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1055.659625ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1129.822958ms)
✔ the server answers while the push is slow: shipping doesn't stall it (1632.63625ms)
✔ the PR branch moved on GitHub: the lab merges it in, then pushes, never forced (1395.419292ms)
✔ the PR branch on GitHub conflicts with the ticket's commits: the agent resolves it, the lab pushes the merge (1383.125333ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1348.671792ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (839.715166ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (796.299208ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (630.999458ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (821.24475ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (808.801375ms)
✔ a PR run over the cap is held and doesn't count (461.80575ms)
✔ CI still running, or no CI at all: the lab waits and never merges (481.476833ms)
✔ review comments: only people with write access, not bots, each comment once (925.183958ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (596.849667ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (561.732042ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (698.390292ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1002.155958ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1127.07525ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1942.490875ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1106.958333ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.28375ms)
✔ an open PR's CI is kept per check, with when it was read (566.554916ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (246.431083ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (520.79ms)
✔ a draft PR with green CI is not merged (500.899375ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.166292ms)
✔ the PR line: review, CI count and merging, each left out when unknown (519.808167ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (502.611625ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (667.950667ms)
✔ a push to an open PR updates only the Screenshots section (1190.796834ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (776.540209ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (713.094416ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.167875ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (586.97425ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (629.989ms)
Reading main of /private/tmp/claude/lab-ship-T8HzKg/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (611.610291ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (606.261042ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (1178.494834ms)
✔ pending checks hold the decision even when one has failed (594.743833ms)
✔ no CI on the merge commit gives up after the default 120 minutes (593.746416ms)
✔ a custom watch limit gives up on pending checks with a note (584.623208ms)
✔ a gave-up watch after GitHub errors says the last error (582.686208ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (918.093709ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (631.837833ms)
✔ an open failure ticket pauses lab merges into that branch with one note (558.741917ms)
✔ a paused PR still gets comment and CI-fix runs (778.607125ms)
✔ cancelling the failure ticket resumes merging (602.297167ms)
✔ a later green commit on the base branch ends the pause (612.93025ms)
✔ the pause covers only that repo and branch (1951.244916ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (512.195791ms)
✔ risky: sandbox.ts and runner.ts are each held by default (988.191458ms)
✔ risky: a docs-only PR merges as before (586.755834ms)
✔ risky: RISKY_PATHS="" turns the hold off (601.412875ms)
✔ risky: custom globs replace the defaults (1553.815708ms)
✔ risky: a rename away from a risky path is held (506.965583ms)
✔ risky: only the PR's own files count, not files from merging the base (1113.164375ms)
✔ risky: unreadable files never merge; a later good read does (670.930208ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (813.069709ms)
✔ risky: reverting the risky file lets it auto-merge (596.320875ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1446.933417ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (663.556542ms)
✔ risky: Merge refuses when the head moved since the hold (637.854708ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (686.956166ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (2342.5055ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1159.9155ms)
✔ risky: the board line says it waits for you instead of merges when green (994.005041ms)
✔ commitChecks maps REST check runs and statuses to Check (0.613459ms)
✔ beforeOf (0.103625ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.069583ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.154792ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (603.660125ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (2701.359625ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1610.425792ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (891.8415ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1215.801458ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1264.124125ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (1941.282584ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (1908.151209ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (2937.394166ms)
✔ two items build in one run as today (137.36625ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (904.8515ms)
✔ item 3 check fails: a fix in its session, then item 4 (1108.816584ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (618.903834ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (1298.038333ms)
✔ an item with no changes is done with no commit; tasks.md says so (496.9ms)
✔ noteOf and renderProgress (0.325875ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.229708ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (4.99275ms)
✔ npm ci installs into the worktree; a missing tool says so (790.347375ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (92.62775ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (216.645541ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.188042ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.333291ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.168041ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.333417ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (217.899458ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1659.948167ms)
✖ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (535.576333ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (659.291625ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (506.272917ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.452416ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (268.740542ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.480458ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (441.830667ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (725.73475ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (558.136125ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (961.694125ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (262.899042ms)
✔ the base checkout runs none of the repo's git hooks (291.775166ms)
✔ the sandbox can read the folder playwright-core loads from (4.472083ms)
✔ prerequisites: Windows skips everything (AC25) (0.616042ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.095417ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.071792ms)
✔ prerequisites: Linux desktop names each missing tool (0.143834ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.06ms)
✔ prerequisites: web and terminal need the lab's chromium (0.072791ms)
✔ a missing prerequisite skips without running anything (2.505666ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (2.16525ms)
✔ a driver that wrote no result is a failure with the sandbox output (0.736917ms)
✔ a timeout is reported as one (1.73725ms)
✔ allowed domains and denied-host output reach the note (AC18) (1.090666ms)
✔ the driver's result is returned with absolute file paths (1.602666ms)
✔ two darwin desktop captures run one after the other (AC6) (78.553875ms)
✔ web captures on darwin are not queued (48.237958ms)
✔ a valid visual check parses unchanged and renders for approval (0.909334ms)
✔ skip, malformed and view-less checks are skips with a reason (1.158875ms)
✔ touchesUi matches globs against changed files (1.788084ms)
✔ the schema requires skip, uiPatterns and surfaces (0.071625ms)
✔ web: 2 views × 2 schemes = 4 shots (3.59775ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (1.009833ms)
✔ mac desktop captures only the window (0.667083ms)
✔ android uses uimode, screencap, emu kill (1.160209ms)
✔ terminal renders at size (1.887ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (1.025792ms)
✔ stop runs on success, failure and timeout (0.932292ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.47725ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (49.204958ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (2.876792ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (12.943625ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.711041ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (9.065291ms)
✔ the base is captured once for the same commit and config (18.896333ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (9.753708ms)
✔ a view that is gone from the branch is 'removed' with its before image (6.482833ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (3.458709ms)
✔ AC23: the route serves the latest images as data URLs (11.657875ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.293584ms)
✔ the reviewer is told which views were captured, and how to look at them (7.0865ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (0.918292ms)
✔ cursor moves place text (0.199125ms)
✔ erasing line and display (0.186166ms)
✔ the alternate screen shows its own content and restores the main one (0.102916ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (1.00075ms)
ℹ tests 634
ℹ suites 0
ℹ pass 622
ℹ fail 1
ℹ cancelled 0
ℹ skipped 11
ℹ todo 0
ℹ duration_ms 65857.494375

✖ failing tests:

test at test/features/tickets/moved.test.ts:94:1
✖ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (535.576333ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  409 !== 202
  
      at TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-mxzvdbof-d57d/test/features/tickets/moved.test.ts:132:12)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 409,
    expected: 202,
    operator: 'strictEqual',
    diff: 'simple'
  }
```

## Run 2

Command: `npx tsc && npm test && node ci/audit.ts`

End of the output:

```
a row still watched (1150.349959ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (1638.607083ms)
✔ a base branch GitHub doesn't have (only on your machine): the PR targets GitHub's default branch, with a note (861.210667ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (677.54675ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1045.613834ms)
✔ a closed PR keeps its branch: the work is nowhere else (723.903375ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (717.511125ms)
✔ a merge conflict leaves your checkout as it was (389.812375ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (217.487834ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (710.874834ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.5575ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (971.757333ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1155.472084ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1176.091917ms)
✔ the server answers while the push is slow: shipping doesn't stall it (1528.15575ms)
✔ the PR branch moved on GitHub: the lab merges it in, then pushes, never forced (1186.187875ms)
✔ the PR branch on GitHub conflicts with the ticket's commits: the agent resolves it, the lab pushes the merge (1391.111042ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1314.295583ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1001.810125ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (787.899875ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (601.267292ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (772.873875ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (769.951417ms)
✔ a PR run over the cap is held and doesn't count (485.02125ms)
✔ CI still running, or no CI at all: the lab waits and never merges (499.478375ms)
✔ review comments: only people with write access, not bots, each comment once (944.73475ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (611.654042ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (604.576458ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (587.51775ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (880.69425ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1107.486625ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1907.908042ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1048.503ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.313958ms)
✔ an open PR's CI is kept per check, with when it was read (505.780958ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (224.085625ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (525.294875ms)
✔ a draft PR with green CI is not merged (507.91875ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.197167ms)
✔ the PR line: review, CI count and merging, each left out when unknown (545.526458ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (532.808333ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (711.760708ms)
✔ a push to an open PR updates only the Screenshots section (1359.393917ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (802.281791ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (703.353916ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.1655ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (601.936583ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (641.951792ms)
Reading main of /private/tmp/claude/lab-ship-is8ww0/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (569.358959ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (649.828708ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (1152.832167ms)
✔ pending checks hold the decision even when one has failed (701.932458ms)
✔ no CI on the merge commit gives up after the default 120 minutes (622.506708ms)
✔ a custom watch limit gives up on pending checks with a note (622.958333ms)
✔ a gave-up watch after GitHub errors says the last error (569.526583ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (971.618834ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (864.160583ms)
✔ an open failure ticket pauses lab merges into that branch with one note (703.416292ms)
✔ a paused PR still gets comment and CI-fix runs (774.107292ms)
✔ cancelling the failure ticket resumes merging (584.689792ms)
✔ a later green commit on the base branch ends the pause (620.791417ms)
✔ the pause covers only that repo and branch (1884.983167ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (500.020416ms)
✔ risky: sandbox.ts and runner.ts are each held by default (1001.687167ms)
✔ risky: a docs-only PR merges as before (600.991084ms)
✔ risky: RISKY_PATHS="" turns the hold off (605.883458ms)
✔ risky: custom globs replace the defaults (1579.266209ms)
✔ risky: a rename away from a risky path is held (488.084083ms)
✔ risky: only the PR's own files count, not files from merging the base (983.721083ms)
✔ risky: unreadable files never merge; a later good read does (605.88825ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (844.464917ms)
✔ risky: reverting the risky file lets it auto-merge (588.853417ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1204.961917ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (684.735ms)
✔ risky: Merge refuses when the head moved since the hold (777.96525ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (613.275958ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (2240.938875ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1212.888083ms)
✔ risky: the board line says it waits for you instead of merges when green (940.443292ms)
✔ commitChecks maps REST check runs and statuses to Check (1.206125ms)
✔ beforeOf (0.168666ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.084917ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.1755ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (665.266833ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (2905.002417ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1508.576334ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (864.054042ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1190.870458ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1105.780542ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (2110.709458ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (1986.0175ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (3238.892084ms)
✔ two items build in one run as today (177.214125ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (989.13675ms)
✔ item 3 check fails: a fix in its session, then item 4 (1181.063167ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (647.208959ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (1207.192083ms)
✔ an item with no changes is done with no commit; tasks.md says so (499.985667ms)
✔ noteOf and renderProgress (0.20375ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.068459ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (3.808625ms)
✔ npm ci installs into the worktree; a missing tool says so (808.8995ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (94.755208ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (262.402541ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.390084ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.326166ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.179833ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.325209ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (225.216917ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1677.604417ms)
✖ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (557.560167ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (669.807792ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (533.487583ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.358916ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (292.336833ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (1.308292ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (442.27725ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (730.623333ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (498.02ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (954.630709ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (234.155542ms)
✔ the base checkout runs none of the repo's git hooks (326.952292ms)
✔ the sandbox can read the folder playwright-core loads from (5.583041ms)
✔ prerequisites: Windows skips everything (AC25) (1.320583ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.118875ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.073959ms)
✔ prerequisites: Linux desktop names each missing tool (0.1505ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.072916ms)
✔ prerequisites: web and terminal need the lab's chromium (0.065625ms)
✔ a missing prerequisite skips without running anything (1.3575ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (2.290792ms)
✔ a driver that wrote no result is a failure with the sandbox output (1.12075ms)
✔ a timeout is reported as one (1.59425ms)
✔ allowed domains and denied-host output reach the note (AC18) (0.849166ms)
✔ the driver's result is returned with absolute file paths (1.646375ms)
✔ two darwin desktop captures run one after the other (AC6) (65.303416ms)
✔ web captures on darwin are not queued (32.088916ms)
✔ a valid visual check parses unchanged and renders for approval (0.932458ms)
✔ skip, malformed and view-less checks are skips with a reason (0.145667ms)
✔ touchesUi matches globs against changed files (1.716209ms)
✔ the schema requires skip, uiPatterns and surfaces (0.07025ms)
✔ web: 2 views × 2 schemes = 4 shots (2.194666ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (0.785375ms)
✔ mac desktop captures only the window (0.568917ms)
✔ android uses uimode, screencap, emu kill (0.886541ms)
✔ terminal renders at size (1.313166ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (0.955084ms)
✔ stop runs on success, failure and timeout (1.006625ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.507917ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (84.433292ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (2.951917ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (12.989209ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.287791ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (6.442333ms)
✔ the base is captured once for the same commit and config (16.122791ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (7.195375ms)
✔ a view that is gone from the branch is 'removed' with its before image (5.988167ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (9.180333ms)
✔ AC23: the route serves the latest images as data URLs (9.11775ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.331542ms)
✔ the reviewer is told which views were captured, and how to look at them (7.527958ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (1.830333ms)
✔ cursor moves place text (0.215958ms)
✔ erasing line and display (1.748959ms)
✔ the alternate screen shows its own content and restores the main one (0.133084ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.340875ms)
ℹ tests 634
ℹ suites 0
ℹ pass 622
ℹ fail 1
ℹ cancelled 0
ℹ skipped 11
ℹ todo 0
ℹ duration_ms 65544.125542

✖ failing tests:

test at test/features/tickets/moved.test.ts:94:1
✖ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (557.560167ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  409 !== 202
  
      at TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-mxzvdbof-d57d/test/features/tickets/moved.test.ts:132:12)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 409,
    expected: 202,
    operator: 'strictEqual',
    diff: 'simple'
  }
```

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; the macos-latest entry is the one run here
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime's Windows install
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04 with Playwright Chromium and bubblewrap for the real-SDK sandbox
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT, and only runs on Dependabot PRs
- `node ci/eval-reminder.ts (new)` (evals.yml / evals reminder; pull request): needs secrets, Calls the GitHub API with the PR's github.token to read files and write a status; its logic is covered here by test/ci/eval-reminder.test.ts
