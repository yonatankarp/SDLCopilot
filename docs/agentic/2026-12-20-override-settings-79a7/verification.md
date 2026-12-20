# Verification: Override settings

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-20 15:48:15 UTC | full check | build | failed | 1 | 70.4s |
| 2 | 2026-12-20 15:52:55 UTC | full check | after fix 1 | passed | 0 | 98.8s |
| 3 | 2026-12-20 15:55:50 UTC | full check | build | passed | 0 | 63.3s |
| 4 | 2026-12-20 15:59:46 UTC | full check | build | passed | 0 | 113.0s |

## Run 1

Command: `npm run check && npm test`

End of the output:

```
ith when it was read (573.080959ms)
✔ the detail has no changes and says why once the worktree is removed (278.260542ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (591.995834ms)
✔ a draft PR with green CI is not merged (569.6125ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.139083ms)
✔ the PR line: review, CI count and merging, each left out when unknown (601.344667ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (560.037417ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (750.656666ms)
✔ a push to an open PR updates only the Screenshots section (1231.294083ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (906.589666ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (770.479625ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.104875ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (730.236875ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (745.599208ms)
Reading main of /private/tmp/claude/lab-ship-ialQlm/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (781.116291ms)
✔ pending checks hold the decision even when one has failed (764.581625ms)
✔ no CI on the merge commit gives up after the default 120 minutes (723.624709ms)
✔ a custom watch limit gives up on pending checks with a note (711.701875ms)
✔ a gave-up watch after GitHub errors says the last error (725.717208ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (1157.691083ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (787.525709ms)
✔ an open failure ticket pauses lab merges into that branch with one note (623.446625ms)
✔ a paused PR still gets comment and CI-fix runs (822.383208ms)
✔ cancelling the failure ticket resumes merging (748.214334ms)
✔ a later green commit on the base branch ends the pause (795.279292ms)
✔ the pause covers only that repo and branch (2166.226792ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (584.739417ms)
✔ risky: sandbox.ts and runner.ts are each held by default (1139.615292ms)
✔ risky: a docs-only PR merges as before (710.260667ms)
✔ risky: RISKY_PATHS="" turns the hold off (713.739667ms)
✔ risky: custom globs replace the defaults (1841.726584ms)
✔ risky: a rename away from a risky path is held (586.391584ms)
✔ risky: only the PR's own files count, not files from merging the base (1173.593291ms)
✔ risky: unreadable files never merge; a later good read does (768.622209ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (910.637458ms)
✔ risky: reverting the risky file lets it auto-merge (744.288583ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (737.784042ms)
✔ risky: Merge refuses when the head moved since the hold (721.012417ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (740.786333ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (1356.201583ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1334.846333ms)
✔ risky: the board line says it waits for you instead of merges when green (1142.757083ms)
✔ commitChecks maps REST check runs and statuses to Check (0.52575ms)
✔ beforeOf (0.097083ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.069167ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.14375ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1801.131875ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (6386.503875ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (2879.370916ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1400.820375ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1766.200042ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1812.095041ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (5205.655042ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (4199.0655ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (7214.434458ms)
✔ two items build in one run as today (432.306917ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (2721.059ms)
✔ item 3 check fails: a fix in its session, then item 4 (2545.962334ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (1470.651542ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (2416.241125ms)
✔ an item with no changes is done with no commit; tasks.md says so (901.0775ms)
✔ noteOf and renderProgress (0.202ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.354208ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (3.7075ms)
✔ npm ci installs into the worktree; a missing tool says so (654.160792ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (215.332125ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (588.175583ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.170042ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.342833ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.16075ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.361833ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (454.707042ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1209.431916ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.254583ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (657.835041ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.478417ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (896.895417ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (1388.83475ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub), else from your checkout's (1377.617541ms)
✔ the base checkout runs none of the repo's git hooks (911.939167ms)
✔ the sandbox can read the folder playwright-core loads from (2.563041ms)
✔ prerequisites: Windows skips everything (AC25) (0.698917ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.101666ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.075167ms)
✔ prerequisites: Linux desktop names each missing tool (0.14925ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.064959ms)
✔ prerequisites: web and terminal need the lab's chromium (0.067333ms)
✔ a missing prerequisite skips without running anything (1.29475ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (3.803833ms)
✔ a driver that wrote no result is a failure with the sandbox output (1.743083ms)
✔ a timeout is reported as one (0.72925ms)
✔ allowed domains and denied-host output reach the note (AC18) (0.696375ms)
✔ the driver's result is returned with absolute file paths (0.994584ms)
✔ two darwin desktop captures run one after the other (AC6) (63.782625ms)
✔ web captures on darwin are not queued (31.842958ms)
✔ a valid visual check parses unchanged and renders for approval (0.8865ms)
✔ skip, malformed and view-less checks are skips with a reason (0.145709ms)
✔ touchesUi matches globs against changed files (1.660125ms)
✔ the schema requires skip, uiPatterns and surfaces (0.064ms)
✔ web: 2 views × 2 schemes = 4 shots (2.182708ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (1.047792ms)
✔ mac desktop captures only the window (0.590084ms)
✔ android uses uimode, screencap, emu kill (0.830292ms)
✔ terminal renders at size (1.235834ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (0.802625ms)
✔ stop runs on success, failure and timeout (0.801042ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.381042ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (162.910458ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (2.654334ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (7.481208ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.217875ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (8.366042ms)
✔ the base is captured once for the same commit and config (7.252792ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (4.349792ms)
✔ a view that is gone from the branch is 'removed' with its before image (4.226458ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (2.924458ms)
✔ AC23: the route serves the latest images as data URLs (4.805ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (0.994125ms)
✔ the reviewer is told which views were captured, and how to look at them (4.372208ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (0.891083ms)
✔ cursor moves place text (0.24975ms)
✔ erasing line and display (0.193916ms)
✔ the alternate screen shows its own content and restores the main one (0.611666ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.136292ms)
ℹ tests 525
ℹ suites 0
ℹ pass 513
ℹ fail 1
ℹ cancelled 0
ℹ skipped 11
ℹ todo 0
ℹ duration_ms 69695.937

✖ failing tests:

test at test/core/app.test.ts:172:1
✖ a flag beats the environment, a saved value beats the flag at once, and reset falls back (33.002084ms)
  [TypeError [Error]: fetch failed] {
    [cause]: Error: read ECONNRESET
        at TCP.onStreamRead (node:internal/stream_base_commons:221:20) {
      errno: -54,
      code: 'ECONNRESET',
      syscall: 'read'
    }
  }

<sandbox_violations>
git(83016) deny(1) sysctl-read kern.iossupportversion
git(83016) deny(1) system-info vfs.disk-space
git(83016) deny(1) system-info vfs.disk-space
git(82995) deny(1) system-info vfs.disk-space
git(82995) deny(1) system-info vfs.disk-space
git(83019) deny(1) sysctl-read kern.iossupportversion
git(83019) deny(1) system-info vfs.disk-space
git(83019) deny(1) system-info vfs.disk-space
git(82978) deny(1) system-info vfs.disk-space
git(83042) deny(1) sysctl-read kern.iossupportversion
git(83065) deny(1) sysctl-read kern.iossupportversion
git(83065) deny(1) system-info vfs.disk-space
git(83065) deny(1) system-info vfs.disk-space
git(83067) deny(1) sysctl-read kern.iossupportversion
git(83067) deny(1) system-info vfs.disk-space
git(83067) deny(1) system-info vfs.disk-space
git(83067) deny(1) system-info net.link.addr
git(83067) deny(1) system-info net.link.addr
git(83065) deny(1) system-info net.link.addr
git(83065) deny(1) system-info net.link.addr
git(83069) deny(1) sysctl-read kern.iossupportversion
git(83069) deny(1) system-info vfs.disk-space
git(83069) deny(1) system-info vfs.disk-space
git(83069) deny(1) system-info net.link.addr
git(83069) deny(1) system-info net.link.addr
git(83069) deny(1) system-info vfs.disk-space
git(83108) deny(1) sysctl-read kern.iossupportversion
git(83146) deny(1) sysctl-read kern.iossupportversion
git(83168) deny(1) sysctl-read kern.iossupportversion
git(83191) deny(1) sysctl-read kern.iossupportversion
git(83191) deny(1) system-info vfs.disk-space
git(83191) deny(1) system-info vfs.disk-space
git(83214) deny(1) sysctl-read kern.iossupportversion
git(83236) deny(1) sysctl-read kern.iossupportversion
git(83236) deny(1) system-info vfs.disk-space
git(83236) deny(1) system-info vfs.disk-space
git(83274) deny(1) sysctl-read kern.iossupportversion
git(83274) deny(1) system-info vfs.disk-space
git(83274) deny(1) system-info vfs.disk-space
git(83312) deny(1) sysctl-read kern.iossupportversion
git(83350) deny(1) sysctl-read kern.iossupportversion
git(83391) deny(1) sysctl-read kern.iossupportversion
git(83429) deny(1) sysctl-read kern.iossupportversion
git(83451) deny(1) sysctl-read kern.iossupportversion
git(83489) deny(1) sysctl-read kern.iossupportversion
git(83527) deny(1) sysctl-read kern.iossupportversion
git(83549) deny(1) sysctl-read kern.iossupportversion
git(83549) deny(1) system-info vfs.disk-space
git(83549) deny(1) system-info vfs.disk-space
git(83587) deny(1) sysctl-read kern.iossupportversion
git(83587) deny(1) system-info vfs.disk-space
git(83587) deny(1) system-info vfs.disk-space
git(83625) deny(1) sysctl-read kern.iossupportversion
git(83625) deny(1) system-info vfs.disk-space
git(83625) deny(1) system-info vfs.disk-space
git(83642) deny(1) sysctl-read kern.iossupportversion
git(83642) deny(1) system-info vfs.disk-space
git(83642) deny(1) system-info vfs.disk-space
git(83659) deny(1) system-info vfs.disk-space
git(83681) deny(1) sysctl-read kern.iossupportversion
git(83719) deny(1) sysctl-read kern.iossupportversion
git(83757) deny(1) sysctl-read kern.iossupportversion
git(83795) deny(1) sysctl-read kern.iossupportversion
git(83795) deny(1) system-info vfs.disk-space
git(83795) deny(1) system-info vfs.disk-space
sh(83812) deny(1) sysctl-read kern.iossupportversion
bash(83812) deny(1) sysctl-read kern.iossupportversion
git(83812) deny(1) sysctl-read kern.iossupportversion
git(83812) deny(1) system-info vfs.disk-space
git(83812) deny(1) system-info vfs.disk-space
git(83795) deny(1) system-info vfs.disk-space
git(83795) deny(1) system-info vfs.disk-space
git(83813) deny(1) sysctl-read kern.iossupportversion
git(83813) deny(1) system-info vfs.disk-space
git(83813) deny(1) system-info vfs.disk-space
git(83830) deny(1) sysctl-read kern.iossupportversion
git(83830) deny(1) system-info vfs.disk-space
git(83830) deny(1) system-info vfs.disk-space
git(83847) deny(1) sysctl-read kern.iossupportversion
git(83847) deny(1) system-info vfs.disk-space
git(83847) deny(1) system-info vfs.disk-space
git(83848) deny(1) sysctl-read kern.iossupportversion
git(83848) deny(1) system-info vfs.disk-space
git(83848) deny(1) system-info vfs.disk-space
git(83812) deny(1) system-info vfs.disk-space
git(83812) deny(1) system-info vfs.disk-space
git(83850) deny(1) sysctl-read kern.iossupportversion
git(83850) deny(1) system-info vfs.disk-space
git(83850) deny(1) system-info vfs.disk-space
git(83795) deny(1) system-info vfs.disk-space
git(83890) deny(1) sysctl-read kern.iossupportversion
git(83928) deny(1) sysctl-read kern.iossupportversion
git(83950) deny(1) sysctl-read kern.iossupportversion
git(83988) deny(1) sysctl-read kern.iossupportversion
sh(84005) deny(1) sysctl-read kern.iossupportversion
bash(84005) deny(1) sysctl-read kern.iossupportversion
git(84005) deny(1) sysctl-read kern.iossupportversion
git(84005) deny(1) system-info vfs.disk-space
git(84005) deny(1) system-info vfs.disk-space
git(84029) deny(1) sysctl-read kern.iossupportversion
</sandbox_violations>
```

## Run 2

Command: `npm run check && npm test`

End of the output:

```
xploit, each with its note (0.129833ms)
✔ judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking (0.191792ms)
✔ fixed drops it (0.073834ms)
✔ renderSecurity shows trigger, downgrade note, file:line (0.156125ms)
✔ securityPrompt contains trigger, diff, request, previous-findings in round 2 (0.59825ms)
✔ README change, reviewer not flagging: skipped item, done, 2 calls (5.756167ms)
✔ shell-pattern change: security runs before done; the trigger names the pattern and file (3.343125ms)
✔ no pattern but the reviewer flags: runs, flag recorded (2.656333ms)
✔ patterns [] and no flag: skipped; patterns [] and a flag: runs (4.341458ms)
✔ review blocking: no security run in that round (4.900667ms)
✔ the security call is read-only, fresh, strong and high (2.499708ms)
✔ blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings (4.295834ms)
✔ blocking without a line: a suggestion, ticket done (2.449417ms)
✔ suggestions only: done; in the item and security.md (2.56475ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove false) (5.518ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove true) (5.046125ms)
✔ round 2 runs although the diff no longer matches (10.492584ms)
✔ no findings list, or a throwing query: security_failed with an error, no done (9.575333ms)
✔ round 2: prompt has previous-findings; an unanswered blocking finding is carried and still blocks (3.489875ms)
✔ security.md has both rounds with trigger, file:line, exploit, fix and follow-ups (3.336709ms)
✔ status security_reviewing while running; cancel works; a restart marks it interrupted (2.127791ms)
✔ parseRiskyPaths: unset gives defaults, empty gives none, trims (0.641292ms)
✔ globRegExp: ** spans folders, * stays in one, ? one char, dots escaped (0.251666ms)
✔ riskyFiles matches previous paths (0.149708ms)
✔ heldLine lists 3 and counts the rest (0.078791ms)
✔ a paused PR still gets a review-comment run (5058.980958ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (3481.146125ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (3461.55375ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (5327.347334ms)
✔ a base branch GitHub doesn't have (only on your machine): the PR targets GitHub's default branch, with a note (2620.618667ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (4248.516917ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (1322.747292ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1684.927833ms)
✔ a closed PR keeps its branch: the work is nowhere else (1160.188375ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1874.934084ms)
✔ a merge conflict leaves your checkout as it was (1009.530667ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (366.476625ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1563.922083ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.519291ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1705.9565ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1610.13175ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1638.680209ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1709.728875ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1226.522917ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1027.966458ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1136.040083ms)
✔ a PR run over the cap is held and doesn't count (879.598292ms)
✔ CI still running, or no CI at all: the lab waits and never merges (806.81125ms)
✔ review comments: only people with write access, not bots, each comment once (1606.76825ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1002.435583ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1007.454916ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1106.020208ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1412.521416ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1869.383792ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (3067.035917ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1609.734541ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.295541ms)
✔ an open PR's CI is kept per check, with when it was read (863.225459ms)
✔ the detail has no changes and says why once the worktree is removed (434.024875ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (841.8725ms)
✔ a draft PR with green CI is not merged (824.220084ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.149875ms)
✔ the PR line: review, CI count and merging, each left out when unknown (888.448125ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (860.760584ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (1155.267ms)
✔ a push to an open PR updates only the Screenshots section (1814.058ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (1188.717292ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (1126.155792ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.104833ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (1125.805625ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (1076.702875ms)
Reading main of /private/tmp/claude/lab-ship-aibK5b/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (1157.706292ms)
✔ pending checks hold the decision even when one has failed (1143.827541ms)
✔ no CI on the merge commit gives up after the default 120 minutes (1180.523666ms)
✔ a custom watch limit gives up on pending checks with a note (947.321ms)
✔ a gave-up watch after GitHub errors says the last error (1133.262791ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (1797.355417ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (1036.382667ms)
✔ an open failure ticket pauses lab merges into that branch with one note (572.106125ms)
✔ a paused PR still gets comment and CI-fix runs (771.724083ms)
✔ cancelling the failure ticket resumes merging (705.3185ms)
✔ a later green commit on the base branch ends the pause (1987.722417ms)
✔ the pause covers only that repo and branch (6092.749333ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (1196.415ms)
✔ risky: sandbox.ts and runner.ts are each held by default (2208.567542ms)
✔ risky: a docs-only PR merges as before (1251.350792ms)
✔ risky: RISKY_PATHS="" turns the hold off (1077.274125ms)
✔ risky: custom globs replace the defaults (2331.042709ms)
✔ risky: a rename away from a risky path is held (674.801ms)
✔ risky: only the PR's own files count, not files from merging the base (1333.35125ms)
✔ risky: unreadable files never merge; a later good read does (987.324417ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1119.616084ms)
✔ risky: reverting the risky file lets it auto-merge (785.373375ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (746.101167ms)
✔ risky: Merge refuses when the head moved since the hold (713.0985ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (760.819917ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (1354.948375ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1378.704667ms)
✔ risky: the board line says it waits for you instead of merges when green (1155.268625ms)
✔ commitChecks maps REST check runs and statuses to Check (0.539875ms)
✔ beforeOf (0.101625ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.074667ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.145625ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (2322.846375ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (9069.557ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (3511.185916ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1772.757875ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (2704.110125ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (2755.389834ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (7275.134833ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (5232.604917ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (9964.92625ms)
✔ two items build in one run as today (499.379333ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (3853.876916ms)
✔ item 3 check fails: a fix in its session, then item 4 (3473.758833ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (1936.376292ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (3059.662333ms)
✔ an item with no changes is done with no commit; tasks.md says so (1167.387792ms)
✔ noteOf and renderProgress (0.216209ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.064833ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.835166ms)
✔ npm ci installs into the worktree; a missing tool says so (597.989542ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (349.814959ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (731.29225ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.167167ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.317125ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.422917ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.842ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (571.092292ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1971.97925ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.238542ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (916.888958ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.758458ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (1305.31125ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (1979.096584ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub), else from your checkout's (1710.290625ms)
✔ the base checkout runs none of the repo's git hooks (1606.987333ms)
✔ the sandbox can read the folder playwright-core loads from (4.699459ms)
✔ prerequisites: Windows skips everything (AC25) (0.690666ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.093667ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.072333ms)
✔ prerequisites: Linux desktop names each missing tool (0.142792ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.063167ms)
✔ prerequisites: web and terminal need the lab's chromium (0.07625ms)
✔ a missing prerequisite skips without running anything (1.172667ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (1.957375ms)
✔ a driver that wrote no result is a failure with the sandbox output (0.623958ms)
✔ a timeout is reported as one (0.638208ms)
✔ allowed domains and denied-host output reach the note (AC18) (0.651042ms)
✔ the driver's result is returned with absolute file paths (1.240875ms)
✔ two darwin desktop captures run one after the other (AC6) (63.370417ms)
✔ web captures on darwin are not queued (32.983292ms)
✔ a valid visual check parses unchanged and renders for approval (0.86175ms)
✔ skip, malformed and view-less checks are skips with a reason (0.137083ms)
✔ touchesUi matches globs against changed files (3.901083ms)
✔ the schema requires skip, uiPatterns and surfaces (0.091958ms)
✔ web: 2 views × 2 schemes = 4 shots (2.114209ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (0.745875ms)
✔ mac desktop captures only the window (0.510459ms)
✔ android uses uimode, screencap, emu kill (0.829792ms)
✔ terminal renders at size (1.255625ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (0.843125ms)
✔ stop runs on success, failure and timeout (0.9635ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.481625ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (182.363083ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (4.589458ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (7.734917ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.104333ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (5.139584ms)
✔ the base is captured once for the same commit and config (7.626167ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (3.8755ms)
✔ a view that is gone from the branch is 'removed' with its before image (4.368542ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (3.577709ms)
✔ AC23: the route serves the latest images as data URLs (4.72525ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.056833ms)
✔ the reviewer is told which views were captured, and how to look at them (4.385875ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (1.341416ms)
✔ cursor moves place text (0.270375ms)
✔ erasing line and display (0.192708ms)
✔ the alternate screen shows its own content and restores the main one (1.36825ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.129542ms)
ℹ tests 525
ℹ suites 0
ℹ pass 514
ℹ fail 0
ℹ cancelled 0
ℹ skipped 11
ℹ todo 0
ℹ duration_ms 98256.204291
```

## Run 3

Command: `npm run check && npm test`

End of the output:

```
sing file / line 0 / empty exploit, each with its note (0.150958ms)
✔ judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking (0.1775ms)
✔ fixed drops it (0.068042ms)
✔ renderSecurity shows trigger, downgrade note, file:line (0.221042ms)
✔ securityPrompt contains trigger, diff, request, previous-findings in round 2 (0.232041ms)
✔ README change, reviewer not flagging: skipped item, done, 2 calls (7.592375ms)
✔ shell-pattern change: security runs before done; the trigger names the pattern and file (3.658167ms)
✔ no pattern but the reviewer flags: runs, flag recorded (8.20025ms)
✔ patterns [] and no flag: skipped; patterns [] and a flag: runs (4.793291ms)
✔ review blocking: no security run in that round (58.168084ms)
✔ the security call is read-only, fresh, strong and high (3.658583ms)
✔ blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings (4.334542ms)
✔ blocking without a line: a suggestion, ticket done (2.490583ms)
✔ suggestions only: done; in the item and security.md (5.026958ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove false) (6.503708ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove true) (6.821834ms)
✔ round 2 runs although the diff no longer matches (8.943833ms)
✔ no findings list, or a throwing query: security_failed with an error, no done (16.262667ms)
✔ round 2: prompt has previous-findings; an unanswered blocking finding is carried and still blocks (4.40125ms)
✔ security.md has both rounds with trigger, file:line, exploit, fix and follow-ups (3.5335ms)
✔ status security_reviewing while running; cancel works; a restart marks it interrupted (2.216875ms)
✔ parseRiskyPaths: unset gives defaults, empty gives none, trims (0.653708ms)
✔ globRegExp: ** spans folders, * stays in one, ? one char, dots escaped (0.248708ms)
✔ riskyFiles matches previous paths (0.1555ms)
✔ heldLine lists 3 and counts the rest (0.085917ms)
✔ a paused PR still gets a review-comment run (3101.045459ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (2408.058042ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (2167.817125ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (3186.384667ms)
✔ a base branch GitHub doesn't have (only on your machine): the PR targets GitHub's default branch, with a note (1788.488166ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (2731.194708ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (799.005291ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1272.478167ms)
✔ a closed PR keeps its branch: the work is nowhere else (802.327208ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1032.509708ms)
✔ a merge conflict leaves your checkout as it was (635.355625ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (263.561417ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (951.028708ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.59975ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1056.674667ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1001.601041ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1093.619375ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1250.276542ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (960.152416ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (780.378792ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (769.862042ms)
✔ a PR run over the cap is held and doesn't count (519.891333ms)
✔ CI still running, or no CI at all: the lab waits and never merges (518.6755ms)
✔ review comments: only people with write access, not bots, each comment once (933.850833ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (677.96325ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (662.092959ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (655.338333ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (909.863875ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1099.511916ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1755.55025ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (978.3065ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.273083ms)
✔ an open PR's CI is kept per check, with when it was read (516.680125ms)
✔ the detail has no changes and says why once the worktree is removed (240.651792ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (529.6125ms)
✔ a draft PR with green CI is not merged (506.223417ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.129875ms)
✔ the PR line: review, CI count and merging, each left out when unknown (529.042167ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (529.653625ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (658.759334ms)
✔ a push to an open PR updates only the Screenshots section (1109.2455ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (778.157542ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (841.432833ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.099625ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (643.108791ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (654.83375ms)
Reading main of /private/tmp/claude/lab-ship-qrUwOY/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (669.013084ms)
✔ pending checks hold the decision even when one has failed (697.182584ms)
✔ no CI on the merge commit gives up after the default 120 minutes (666.3065ms)
✔ a custom watch limit gives up on pending checks with a note (651.784292ms)
✔ a gave-up watch after GitHub errors says the last error (645.388667ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (1018.054708ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (718.3075ms)
✔ an open failure ticket pauses lab merges into that branch with one note (744.434042ms)
✔ a paused PR still gets comment and CI-fix runs (782.690584ms)
✔ cancelling the failure ticket resumes merging (697.450959ms)
✔ a later green commit on the base branch ends the pause (666.681667ms)
✔ the pause covers only that repo and branch (1994.453291ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (545.681542ms)
✔ risky: sandbox.ts and runner.ts are each held by default (1035.39275ms)
✔ risky: a docs-only PR merges as before (648.713834ms)
✔ risky: RISKY_PATHS="" turns the hold off (654.792209ms)
✔ risky: custom globs replace the defaults (1683.396625ms)
✔ risky: a rename away from a risky path is held (518.199583ms)
✔ risky: only the PR's own files count, not files from merging the base (1013.896667ms)
✔ risky: unreadable files never merge; a later good read does (676.024209ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (805.77525ms)
✔ risky: reverting the risky file lets it auto-merge (662.786708ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (668.896459ms)
✔ risky: Merge refuses when the head moved since the hold (646.88825ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (651.757459ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (1233.7155ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1216.104958ms)
✔ risky: the board line says it waits for you instead of merges when green (1014.877709ms)
✔ commitChecks maps REST check runs and statuses to Check (0.542833ms)
✔ beforeOf (0.100625ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.069416ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.146334ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1424.282042ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (5663.411083ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (2380.771083ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1172.279167ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1638.250125ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1575.370667ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (4554.869792ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (3377.414125ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (6501.194208ms)
✔ two items build in one run as today (371.027625ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (2408.916ms)
✔ item 3 check fails: a fix in its session, then item 4 (2407.363667ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (1142.99175ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (1910.246917ms)
✔ an item with no changes is done with no commit; tasks.md says so (827.101584ms)
✔ noteOf and renderProgress (0.283625ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.120459ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.481125ms)
✔ npm ci installs into the worktree; a missing tool says so (600.200209ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (197.785916ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (540.801417ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.210083ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.338917ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.144292ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.313209ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (452.557875ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1243.659083ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.222334ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (623.024667ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.549125ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (897.985208ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (1255.59625ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub), else from your checkout's (1176.233625ms)
✔ the base checkout runs none of the repo's git hooks (872.293375ms)
✔ the sandbox can read the folder playwright-core loads from (2.981625ms)
✔ prerequisites: Windows skips everything (AC25) (0.500917ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.079959ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.075958ms)
✔ prerequisites: Linux desktop names each missing tool (0.131125ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.058375ms)
✔ prerequisites: web and terminal need the lab's chromium (0.058ms)
✔ a missing prerequisite skips without running anything (1.063625ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (2.2275ms)
✔ a driver that wrote no result is a failure with the sandbox output (0.756167ms)
✔ a timeout is reported as one (0.865125ms)
✔ allowed domains and denied-host output reach the note (AC18) (0.719292ms)
✔ the driver's result is returned with absolute file paths (2.276625ms)
✔ two darwin desktop captures run one after the other (AC6) (63.905542ms)
✔ web captures on darwin are not queued (32.046125ms)
✔ a valid visual check parses unchanged and renders for approval (0.865542ms)
✔ skip, malformed and view-less checks are skips with a reason (0.150459ms)
✔ touchesUi matches globs against changed files (1.593792ms)
✔ the schema requires skip, uiPatterns and surfaces (0.061917ms)
✔ web: 2 views × 2 schemes = 4 shots (2.031625ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (0.69725ms)
✔ mac desktop captures only the window (0.504125ms)
✔ android uses uimode, screencap, emu kill (0.756542ms)
✔ terminal renders at size (1.231125ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (1.414375ms)
✔ stop runs on success, failure and timeout (0.965167ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.437334ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (153.528125ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (2.6785ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (9.076ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.184791ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (6.238333ms)
✔ the base is captured once for the same commit and config (7.977584ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (3.572667ms)
✔ a view that is gone from the branch is 'removed' with its before image (4.106ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (2.972125ms)
✔ AC23: the route serves the latest images as data URLs (4.824541ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (0.98625ms)
✔ the reviewer is told which views were captured, and how to look at them (4.191667ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (0.893625ms)
✔ cursor moves place text (0.172167ms)
✔ erasing line and display (0.165958ms)
✔ the alternate screen shows its own content and restores the main one (0.085792ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.273333ms)
ℹ tests 525
ℹ suites 0
ℹ pass 514
ℹ fail 0
ℹ cancelled 0
ℹ skipped 11
ℹ todo 0
ℹ duration_ms 62630.778584
```

## Run 4

Command: `npm run check && npm test`

End of the output:

```
xploit, each with its note (0.151916ms)
✔ judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking (0.182333ms)
✔ fixed drops it (0.071583ms)
✔ renderSecurity shows trigger, downgrade note, file:line (0.176708ms)
✔ securityPrompt contains trigger, diff, request, previous-findings in round 2 (6.404875ms)
✔ README change, reviewer not flagging: skipped item, done, 2 calls (23.321833ms)
✔ shell-pattern change: security runs before done; the trigger names the pattern and file (4.888917ms)
✔ no pattern but the reviewer flags: runs, flag recorded (2.727ms)
✔ patterns [] and no flag: skipped; patterns [] and a flag: runs (4.943667ms)
✔ review blocking: no security run in that round (6.607208ms)
✔ the security call is read-only, fresh, strong and high (2.52025ms)
✔ blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings (4.681625ms)
✔ blocking without a line: a suggestion, ticket done (2.631625ms)
✔ suggestions only: done; in the item and security.md (2.848041ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove false) (7.084292ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove true) (5.285ms)
✔ round 2 runs although the diff no longer matches (16.015167ms)
✔ no findings list, or a throwing query: security_failed with an error, no done (13.337291ms)
✔ round 2: prompt has previous-findings; an unanswered blocking finding is carried and still blocks (7.241792ms)
✔ security.md has both rounds with trigger, file:line, exploit, fix and follow-ups (7.22775ms)
✔ status security_reviewing while running; cancel works; a restart marks it interrupted (2.410541ms)
✔ parseRiskyPaths: unset gives defaults, empty gives none, trims (0.6455ms)
✔ globRegExp: ** spans folders, * stays in one, ? one char, dots escaped (0.338875ms)
✔ riskyFiles matches previous paths (0.151042ms)
✔ heldLine lists 3 and counts the rest (0.083125ms)
✔ a paused PR still gets a review-comment run (4925.697541ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (3356.724791ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (3313.112042ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (4800.662167ms)
✔ a base branch GitHub doesn't have (only on your machine): the PR targets GitHub's default branch, with a note (2617.74425ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (4056.983417ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (1273.775291ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (2019.479167ms)
✔ a closed PR keeps its branch: the work is nowhere else (1306.565125ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1742.373666ms)
✔ a merge conflict leaves your checkout as it was (967.408791ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (326.177625ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1544.67575ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.46825ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1777.487958ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1450.17975ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1407.31875ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1697.185833ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1526.594708ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1245.323375ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1284.504625ms)
✔ a PR run over the cap is held and doesn't count (830.56125ms)
✔ CI still running, or no CI at all: the lab waits and never merges (885.267834ms)
✔ review comments: only people with write access, not bots, each comment once (1626.411125ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (954.663583ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1003.778292ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (866.681083ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1003.412666ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1585.609792ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (2910.07775ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1512.279959ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.303625ms)
✔ an open PR's CI is kept per check, with when it was read (858.059041ms)
✔ the detail has no changes and says why once the worktree is removed (468.650542ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (975.769792ms)
✔ a draft PR with green CI is not merged (867.048375ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.147083ms)
✔ the PR line: review, CI count and merging, each left out when unknown (1007.736ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (2631.252959ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (4331.486375ms)
✔ a push to an open PR updates only the Screenshots section (4758.738333ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (2975.867958ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (2538.519ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.098417ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (1925.019875ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (1746.823208ms)
Reading main of /private/tmp/claude/lab-ship-3nYL0R/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (1542.257459ms)
✔ pending checks hold the decision even when one has failed (1557.718834ms)
✔ no CI on the merge commit gives up after the default 120 minutes (1699.787375ms)
✔ a custom watch limit gives up on pending checks with a note (1465.321416ms)
✔ a gave-up watch after GitHub errors says the last error (1506.830708ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (2073.340625ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (1548.267708ms)
✔ an open failure ticket pauses lab merges into that branch with one note (1182.272292ms)
✔ a paused PR still gets comment and CI-fix runs (1474.5505ms)
✔ cancelling the failure ticket resumes merging (1275.765208ms)
✔ a later green commit on the base branch ends the pause (1265.251375ms)
✔ the pause covers only that repo and branch (3994.908125ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (863.141458ms)
✔ risky: sandbox.ts and runner.ts are each held by default (1560.68775ms)
✔ risky: a docs-only PR merges as before (1032.842916ms)
✔ risky: RISKY_PATHS="" turns the hold off (1051.109334ms)
✔ risky: custom globs replace the defaults (2353.601208ms)
✔ risky: a rename away from a risky path is held (577.572584ms)
✔ risky: only the PR's own files count, not files from merging the base (1154.315875ms)
✔ risky: unreadable files never merge; a later good read does (773.416333ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (918.804667ms)
✔ risky: reverting the risky file lets it auto-merge (759.359125ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (794.733625ms)
✔ risky: Merge refuses when the head moved since the hold (759.016833ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (774.441667ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (1823.980125ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (2312.06675ms)
✔ risky: the board line says it waits for you instead of merges when green (1976.372209ms)
✔ commitChecks maps REST check runs and statuses to Check (1.217959ms)
✔ beforeOf (0.384917ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.315584ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.663792ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (2236.432834ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (8618.707ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (3597.489792ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1949.66425ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (2549.353209ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (2796.493458ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (6862.681958ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (5088.461292ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (9679.117083ms)
✔ two items build in one run as today (517.513875ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (3791.427375ms)
✔ item 3 check fails: a fix in its session, then item 4 (3404.338417ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (1761.90725ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (2920.192ms)
✔ an item with no changes is done with no commit; tasks.md says so (1169.070375ms)
✔ noteOf and renderProgress (0.215875ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.071458ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.387208ms)
✔ npm ci installs into the worktree; a missing tool says so (593.322708ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (329.871833ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (810.886917ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.178875ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.339167ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.151667ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.301792ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (530.677ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1988.393042ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.246167ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (956.418375ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.65125ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (1202.716584ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (1824.424375ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub), else from your checkout's (1791.827875ms)
✔ the base checkout runs none of the repo's git hooks (1458.745708ms)
✔ the sandbox can read the folder playwright-core loads from (2.437042ms)
✔ prerequisites: Windows skips everything (AC25) (0.517416ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.082667ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.0705ms)
✔ prerequisites: Linux desktop names each missing tool (0.145958ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.070875ms)
✔ prerequisites: web and terminal need the lab's chromium (0.061625ms)
✔ a missing prerequisite skips without running anything (1.134ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (1.867916ms)
✔ a driver that wrote no result is a failure with the sandbox output (0.626042ms)
✔ a timeout is reported as one (0.593791ms)
✔ allowed domains and denied-host output reach the note (AC18) (0.604583ms)
✔ the driver's result is returned with absolute file paths (0.832375ms)
✔ two darwin desktop captures run one after the other (AC6) (63.7215ms)
✔ web captures on darwin are not queued (32.654375ms)
✔ a valid visual check parses unchanged and renders for approval (0.897333ms)
✔ skip, malformed and view-less checks are skips with a reason (0.136375ms)
✔ touchesUi matches globs against changed files (1.692125ms)
✔ the schema requires skip, uiPatterns and surfaces (0.065625ms)
✔ web: 2 views × 2 schemes = 4 shots (2.158333ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (0.750125ms)
✔ mac desktop captures only the window (0.558042ms)
✔ android uses uimode, screencap, emu kill (0.811ms)
✔ terminal renders at size (1.592833ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (0.854791ms)
✔ stop runs on success, failure and timeout (1.193625ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.499125ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (169.852083ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (3.047083ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (8.529292ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.182375ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (5.133917ms)
✔ the base is captured once for the same commit and config (7.462667ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (4.084334ms)
✔ a view that is gone from the branch is 'removed' with its before image (4.333458ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (2.74025ms)
✔ AC23: the route serves the latest images as data URLs (6.714125ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.145459ms)
✔ the reviewer is told which views were captured, and how to look at them (7.529833ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (1.458375ms)
✔ cursor moves place text (0.189917ms)
✔ erasing line and display (0.175667ms)
✔ the alternate screen shows its own content and restores the main one (0.555ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.220042ms)
ℹ tests 525
ℹ suites 0
ℹ pass 514
ℹ fail 0
ℹ cancelled 0
ℹ skipped 11
ℹ todo 0
ℹ duration_ms 112463.5485
```
