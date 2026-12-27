# Verification: A ticket waits for the issues GitHub says block it

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-27 17:21:42 UTC | item 1 | build | passed | 0 | 5.7s |
| 2 | 2026-12-27 17:22:42 UTC | item 2 | build | passed | 0 | 3.9s |
| 3 | 2026-12-27 17:25:13 UTC | item 3 | build | failed | 1 | 126.3s |
| 4 | 2026-12-27 17:27:29 UTC | item 3 | after fix 1 | passed | 0 | 125.2s |

## Run 1

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/issues/issues.test.ts test/features/checks/checks.test.ts`

End of the output:

```
✔ no agreed command: the build finishes without checks (4.350375ms)
✔ failing checks go back to the agent, which fixes them in the same session (27.003417ms)
✔ only the last fix round escalates to the plan model (27.830209ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (41.628083ms)
✔ a timed-out check counts as failed (14.839083ms)
✔ cancelling while checks run stops them and cancels the ticket (3.359375ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (301.784083ms)
✔ treeOf: a same-size edit in the index's own second counts (racily clean) (369.878542ms)
✔ treeOf: works without an index and always cleans up (127.323958ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (206.551084ms)
✔ a fix round that changes no files merges the base branch's newer commits and checks again (2096, d57d) (235.822833ms)
✔ the base merge runs once per chain: still failing on the same files after it, the rounds stop (220.62375ms)
✔ a base merge that conflicts stops the rounds and says the lab undid it (179.45625ms)
warning: You appear to have cloned an empty repository.
✔ mergeBaseInto: merges the base's newer commits, reports nothing new, and undoes a conflict (655.425625ms)
✔ updateFromBase fetches the base from origin and merges it; a fetch failure or conflict throws (1252.412875ms)
✔ a fix round that changes a file gets another round (181.86ms)
✔ an unknown fingerprint (not a repo) never stops the rounds (9.923667ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (219.17025ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (7.285875ms)
✔ a retry after the fix rounds are used up gets exactly one more fix round; its failure stops again (306.34075ms)
✔ retry is refused unless the checks failed (0.990458ms)
✔ cancelling a retry ends the ticket as cancelled (36.561209ms)
✔ checks_failed summary counts consecutive failures and detects the same error (1.336292ms)
✔ blockedHosts: the hosts a tool says the proxy refused; null when nothing was refused (0.241917ms)
✔ a check the sandbox's proxy refused stops for you: no fix run, and the error names the host (4.62425ms)
✔ a check command that couldn't start stops for you: no fix run, and the error quotes the line (ticket a34c), by its output or its exit code 127 in any language (8.3665ms)
✔ ciInstructions and ciCheckInstructions: the lab's OS and network, as set now (0.204125ms)
✔ renderCiOnly: no CI config, none, and listed steps (0.1035ms)
✔ parseCiOnly: tolerates junk (0.093417ms)
✔ verification.md lists CI-only steps after the check runs (0.344125ms)
✔ verification.md exists with only the CI-only list when no check ran (0.0465ms)
✔ verification.md is absent with no checks and no CI-only steps (0.030375ms)
✔ verification.md uses the approved plan's CI-only list, not a pending revision's (0.043375ms)
✔ the request: the issue's body, and only the comments of people with write access (0.9325ms)
✔ proof: a literal </issue> in the issue's text can't end the quote early (0.093417ms)
✔ getIssue reads what gh returns, with each comment's role (0.398416ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (5.137958ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.596917ms)
✔ the lab's built-in forms have no example placeholders (0.215334ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.141958ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (1.572917ms)
✔ a restart: a running ticket's issue says stopped, not building (27.289416ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (22.455625ms)
✔ a restart: every status it cuts off is stopped on the issue (24.280458ms)
✔ a restart leaves the issues of tickets it doesn't move alone (24.180375ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (23.419625ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (106.06025ms)
✔ a restart tells no other feature: no status hook, no milestone (22.462083ms)
✔ auto-start settings: off and 5 minutes by default; bad values stop the server (0.6325ms)
✔ auto-start in flight: until the PR opens, it ends, or it stops; Needs you still counts (2.531875ms)
✔ auto-start off: no issues are read on a timer (26.546042ms)
✔ a waiting ticket whose issue was closed as completed ends Done on GitHub, with auto-start off too (6.435042ms)
✔ auto-start on: polls at start and every ISSUE_POLL_MIN minutes (106.281584ms)
✔ a ready issue by a member starts like a dialog pick (172.217ms)
✔ only owners, members and collaborators (186.121208ms)
✔ closed, unlabelled or blocked issues wait (451.727083ms)
✔ one ticket per issue unless it was cancelled (546.918208ms)
✔ at most MAX_PARALLEL auto tickets in flight (203.639625ms)
✔ hand-started tickets don't count (95.525708ms)
✔ oldest first across repos (202.047875ms)
✔ a repo not on GitHub is skipped (34.761583ms)
✔ a repo whose issues can't be read is retried (137.275042ms)
✔ a failed start leaves nothing and is retried (135.526917ms)
✔ a label that can't be removed is logged and doesn't restart the issue (140.985416ms)
✔ after a restart no issue starts twice (144.391834ms)
✔ Split on a ticket from an issue: a new issue per other part, linked back; the issue lists them; the ticket narrows to its part (27.068375ms)
✔ a split whose second issue fails stays waiting; Split again makes only the missing one (2.674291ms)
✔ the picker lists only open blockers (15.907833ms)
ℹ tests 68
ℹ suites 0
ℹ pass 68
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4717.191083
```

## Run 2

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/issues/issues.test.ts`

End of the output:

```
✔ the request: the issue's body, and only the comments of people with write access (1.225041ms)
✔ proof: a literal </issue> in the issue's text can't end the quote early (0.295042ms)
✔ getIssue reads what gh returns, with each comment's role (0.941125ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (11.803208ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (1.360959ms)
✔ the lab's built-in forms have no example placeholders (0.728666ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.385625ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (4.522334ms)
✔ a restart: a running ticket's issue says stopped, not building (25.887041ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (24.237625ms)
✔ a restart: every status it cuts off is stopped on the issue (26.192917ms)
✔ a restart leaves the issues of tickets it doesn't move alone (24.567667ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (23.930958ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (103.551167ms)
✔ a restart tells no other feature: no status hook, no milestone (23.387708ms)
✔ auto-start settings: off and 5 minutes by default; bad values stop the server (0.344542ms)
✔ auto-start in flight: until the PR opens, it ends, or it stops; Needs you still counts (1.418333ms)
✔ auto-start off: no issues are read on a timer (22.596625ms)
✔ a waiting ticket whose issue was closed as completed ends Done on GitHub, with auto-start off too (6.533709ms)
✔ auto-start on: polls at start and every ISSUE_POLL_MIN minutes (117.833458ms)
✔ a ready issue by a member starts like a dialog pick (217.001708ms)
✔ only owners, members and collaborators (243.461375ms)
✔ closed, unlabelled or blocked issues wait (472.780875ms)
✔ one ticket per issue unless it was cancelled (530.708417ms)
✔ at most MAX_PARALLEL auto tickets in flight (179.872791ms)
✔ hand-started tickets don't count (78.1875ms)
✔ oldest first across repos (167.011666ms)
✔ a repo not on GitHub is skipped (33.812916ms)
✔ a repo whose issues can't be read is retried (126.188708ms)
✔ a failed start leaves nothing and is retried (131.679541ms)
✔ a label that can't be removed is logged and doesn't restart the issue (130.402667ms)
✔ after a restart no issue starts twice (127.929916ms)
✔ Split on a ticket from an issue: a new issue per other part, linked back; the issue lists them; the ticket narrows to its part (26.079042ms)
✔ a split whose second issue fails stays waiting; Split again makes only the missing one (2.637083ms)
✔ the picker lists only open blockers (12.97175ms)
ℹ tests 35
ℹ suites 0
ℹ pass 35
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3253.513459
```

## Run 3

Command: `npx tsc && npm test`

End of the output:

```
et's commits: the agent resolves it, the lab pushes the merge (1949.317708ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1822.815ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1160.583167ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1322.088584ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (1417.938833ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (1152.9455ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1372.391208ms)
✔ a PR run over the cap is held and doesn't count (864.626917ms)
✔ CI still running, or no CI at all: the lab waits and never merges (825.472917ms)
✔ a pending check GitHub doesn't require (a reminder status) doesn't hold the merge once every required check passed (912.588875ms)
✔ with no required checks (or gh can't tell), every check counts: a pending one holds the merge (714.533083ms)
✔ review comments: only people with write access, not bots, each comment once (1891.099167ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1684.138084ms)
✔ proof: a reviewer's CHANGES_REQUESTED stops the auto-merge, even with CI green, and waits for you (1022.045333ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1072.056125ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1499.617375ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1634.741791ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1645.2745ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (2882.829417ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1763.074458ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.366458ms)
✔ an open PR's CI is kept per check, with when it was read (709.522375ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (311.159125ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (758.621167ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.179959ms)
✔ the PR line: review, CI count and merging, each left out when unknown (742.001834ms)
✔ the PR's opening time is kept across polls (814.787167ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (985.112208ms)
✔ the PR description, from the features' parts, is as before: the issue's Closes line, the Screenshots section, the audit trail's footer (1009.818ms)
✔ a push to an open PR updates only the Screenshots section (1725.667625ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (1214.622792ms)
✔ a closed PR deletes the ticket's image branch, here and on GitHub (1129.292375ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (1169.565333ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (815.943041ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (818.961792ms)
Reading main of /private/tmp/claude/sdlt-qmNQsu/lab-ship-NTdrco/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (906.701625ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (853.69125ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (1714.827041ms)
✔ pending checks hold the decision even when one has failed (1030.391083ms)
✔ no CI on the merge commit gives up after the default 120 minutes (880.193917ms)
✔ checks still running keep the watch past the limit, up to 24 hours (862.392917ms)
✔ a gave-up watch after GitHub errors says the last error (983.356708ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (1377.428875ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (940.971ms)
✔ an open failure ticket pauses lab merges into that branch with one note (746.681208ms)
✔ a paused PR still gets comment and CI-fix runs (2507.821ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (1217.363791ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (875.878042ms)
✔ cancelling the failure ticket resumes merging (844.657292ms)
✔ a later green commit on the base branch ends the pause (876.217125ms)
✔ the pause covers only that repo and branch (2898.759084ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (669.843791ms)
✔ risky: a docs-only PR merges as before (784.46075ms)
✔ risky: RISKY_PATHS="" turns the hold off (834.848ms)
✔ risky: custom globs replace the defaults (3118.376708ms)
✔ risky: a rename away from a risky path is held (937.5665ms)
✔ risky: only the PR's own files count, not files from merging the base (2192.399792ms)
✔ risky: unreadable files never merge; a later good read does (1146.844584ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1399.073667ms)
✔ risky: reverting the risky file lets it auto-merge (890.924292ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1798.837125ms)
✔ risky: Merge of a held PR waits only for the required checks, like the lab's own merge (823.306125ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (832.314959ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (919.951667ms)
✔ risky: Merge refuses when the head moved since the hold (946.372209ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (835.620167ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (3583.852791ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (2019.288542ms)
✔ risky: the board line says it waits for you instead of merges when green (1349.503791ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (835.404875ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (1580.140125ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (728.358666ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (1147.645541ms)
✔ beforeOf (0.799958ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.087125ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.166417ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1159.864917ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (5346.519958ms)
✔ item 3 check fails: a fix in its session, then item 4 (4391.975125ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (3485.146041ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1763.64225ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1345.461125ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1623.174458ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1882.3725ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3853.692708ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (3246.054875ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (5718.57925ms)
✔ noteOf: the first paragraph, cut at 300 characters, with its Decided section (1.316583ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.207333ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (3.765667ms)
✔ npm ci installs into the worktree; a missing tool says so (1533.009125ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (204.754334ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (385.936917ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.292667ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.348583ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.162708ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.307208ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (424.082166ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1583.757833ms)
✔ sync git chains block the event loop when each git call is slow (a loaded CI runner) (841.713916ms)
✔ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (1535.35675ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (812.667958ms)
✔ a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed (321.504834ms)
✔ after GitHub's default branch is renamed, a new ticket starts from the new default branch (889.856542ms)
✔ a new ticket's Planner decides: on unless turned off, and on with Auto-approve (1111.411833ms)
✔ proof: two follow-ups sent at once start one run, not two (931.43625ms)
✔ proof: Continue on a ticket at its cost cap still works after a restart (131.734959ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (984.522375ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.302333ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (569.707666ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.48575ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (764.854042ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (1269.386583ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (888.613084ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (2397.615917ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (573.955916ms)
✔ prerequisites: Windows skips everything (AC25) (0.613917ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.105125ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.080417ms)
✔ prerequisites: Linux desktop names each missing tool (0.158583ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.0725ms)
✔ prerequisites: web and terminal need the lab's chromium (0.066208ms)
✔ a missing prerequisite skips without running anything (3.059958ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (2.780083ms)
✔ a driver that wrote no result is a failure with the sandbox output (1.61325ms)
✔ a timeout is reported as one (1.188125ms)
✔ the driver's result is returned with absolute file paths (1.470333ms)
✔ proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read (11.630958ms)
✔ two darwin desktop captures run one after the other (AC6) (64.154959ms)
✔ web captures on darwin are not queued (33.56375ms)
✔ the sandbox can read the folder playwright-core loads from (1.889167ms)
✔ the base checkout runs none of the repo's git hooks (674.018041ms)
✔ a valid visual check parses unchanged and renders for approval (0.949584ms)
✔ skip, malformed and view-less checks are skips with a reason (0.151667ms)
✔ touchesUi matches globs against changed files (24.630666ms)
✔ web: 2 views × 2 schemes = 4 shots (3.962625ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (1.300542ms)
✔ mac desktop captures only the window (0.833333ms)
✔ android uses uimode, screencap, emu kill (1.521ms)
✔ terminal renders at size (42.494292ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (17.86025ms)
✔ stop runs on success, failure and timeout (4.950292ms)
✔ windows and iOS on Linux fail every shot without starting anything (6.335792ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (3.052667ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (11.298542ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (2.269083ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (6.571042ms)
✔ the base is captured once for the same commit and config (13.727292ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (4.735167ms)
✔ a view that is gone from the branch is 'removed' with its before image (5.476ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (3.95625ms)
✔ AC23: the route serves the latest images as data URLs (69.695709ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.409333ms)
✔ the reviewer is told which views were captured, and how to look at them (32.103125ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (183.733584ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (2.368042ms)
✔ cursor moves place text (0.37675ms)
✔ erasing line and display (0.21975ms)
✔ the alternate screen shows its own content and restores the main one (0.117292ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.132167ms)
ℹ tests 727
ℹ suites 0
ℹ pass 712
ℹ fail 1
ℹ cancelled 0
ℹ skipped 14
ℹ todo 0
ℹ duration_ms 125367.258125

✖ failing tests:

test at test/core/architecture.test.ts:37:1
✖ server: the core imports no feature; a feature imports only the core and itself (72.825ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
  + [
  +   'src/features/gates/wait.ts (gates) imports src/features/issues/index.ts'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my62z5ze-53aa/test/core/architecture.test.ts:38:10)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: [ 'src/features/gates/wait.ts (gates) imports src/features/issues/index.ts' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
```

## Run 4

Command: `npx tsc && npm test`

End of the output:

```
d when the PR opens (1080.320416ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.873209ms)
✔ decidedSection: the approved plan's decisions and the build's, in two groups (0.083459ms)
✔ decidedSection: empty groups are left out, and earlier plans and planning runs don't count (0.086416ms)
✔ the PR body groups the plan's and the build's decisions (782.340375ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1348.051625ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1451.027458ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1482.774833ms)
✔ the server answers while the push is slow: shipping doesn't stall it (1747.08125ms)
✔ the PR branch moved on GitHub: the lab merges it in, then pushes, never forced (1966.585916ms)
✔ the PR branch on GitHub conflicts with the ticket's commits: the agent resolves it, the lab pushes the merge (2400.56925ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (2222.986417ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (2058.617625ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1312.777583ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (926.316292ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (1656.834583ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1388.393292ms)
✔ a PR run over the cap is held and doesn't count (760.88575ms)
✔ CI still running, or no CI at all: the lab waits and never merges (1374.103625ms)
✔ a pending check GitHub doesn't require (a reminder status) doesn't hold the merge once every required check passed (940.518042ms)
✔ with no required checks (or gh can't tell), every check counts: a pending one holds the merge (750.094833ms)
✔ review comments: only people with write access, not bots, each comment once (1557.154584ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (979.793791ms)
✔ proof: a reviewer's CHANGES_REQUESTED stops the auto-merge, even with CI green, and waits for you (814.263625ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1130.959791ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1235.864666ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1326.352ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1597.099792ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (2935.439583ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1805.715541ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.326958ms)
✔ an open PR's CI is kept per check, with when it was read (645.481167ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (288.02975ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (723.138666ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.151083ms)
✔ the PR line: review, CI count and merging, each left out when unknown (703.25525ms)
✔ the PR's opening time is kept across polls (1020.101666ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (1031.7395ms)
✔ the PR description, from the features' parts, is as before: the issue's Closes line, the Screenshots section, the audit trail's footer (932.124833ms)
✔ a push to an open PR updates only the Screenshots section (1657.044709ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (1257.6655ms)
✔ a closed PR deletes the ticket's image branch, here and on GitHub (1285.974792ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (1058.078209ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (984.835083ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (1004.060417ms)
Reading main of /private/tmp/claude/sdlt-LP3MKu/lab-ship-EuUIp7/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (989.813083ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (835.033833ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (1733.26825ms)
✔ pending checks hold the decision even when one has failed (849.9465ms)
✔ no CI on the merge commit gives up after the default 120 minutes (950.942166ms)
✔ checks still running keep the watch past the limit, up to 24 hours (1010.763ms)
✔ a gave-up watch after GitHub errors says the last error (1019.694541ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (2194.708959ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (1089.693666ms)
✔ an open failure ticket pauses lab merges into that branch with one note (876.215166ms)
✔ a paused PR still gets comment and CI-fix runs (2270.522666ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (894.952ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (1354.095917ms)
✔ cancelling the failure ticket resumes merging (1108.871125ms)
✔ a later green commit on the base branch ends the pause (965.552959ms)
✔ the pause covers only that repo and branch (3301.673875ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (1070.783375ms)
✔ risky: a docs-only PR merges as before (926.126333ms)
✔ risky: RISKY_PATHS="" turns the hold off (828.835916ms)
✔ risky: custom globs replace the defaults (3004.846375ms)
✔ risky: a rename away from a risky path is held (675.826417ms)
✔ risky: only the PR's own files count, not files from merging the base (1513.729583ms)
✔ risky: unreadable files never merge; a later good read does (869.679583ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1406.302125ms)
✔ risky: reverting the risky file lets it auto-merge (924.486042ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1821.0555ms)
✔ risky: Merge of a held PR waits only for the required checks, like the lab's own merge (895.574708ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (846.510583ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (973.101666ms)
✔ risky: Merge refuses when the head moved since the hold (860.4175ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (826.848666ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (3091.647875ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1836.064625ms)
✔ risky: the board line says it waits for you instead of merges when green (1306.560042ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (792.844958ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (1493.191292ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (704.262916ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (1116.976667ms)
✔ beforeOf (0.667291ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.087209ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.17825ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1282.344791ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (4676.420542ms)
✔ item 3 check fails: a fix in its session, then item 4 (4191.257166ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (3272.216459ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1845.306833ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1286.092667ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1408.86025ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1868.608291ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3772.893708ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (2828.2785ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (5136.017583ms)
✔ noteOf: the first paragraph, cut at 300 characters, with its Decided section (0.998417ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (11.107542ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (6.339292ms)
✔ npm ci installs into the worktree; a missing tool says so (1200.643333ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (189.172417ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (365.41475ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.641917ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.364708ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.157708ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.307541ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (340.970583ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1566.609042ms)
✔ sync git chains block the event loop when each git call is slow (a loaded CI runner) (623.389125ms)
✔ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (1568.252375ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (778.262834ms)
✔ a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed (330.550416ms)
✔ after GitHub's default branch is renamed, a new ticket starts from the new default branch (674.852ms)
✔ a new ticket's Planner decides: on unless turned off, and on with Auto-approve (1023.519208ms)
✔ proof: two follow-ups sent at once start one run, not two (1068.88375ms)
✔ proof: Continue on a ticket at its cost cap still works after a restart (252.525792ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (932.823458ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.314ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (522.358416ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (2.246459ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (789.824875ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (1122.162166ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (942.128ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (1881.542625ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (621.763916ms)
✔ prerequisites: Windows skips everything (AC25) (0.657209ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.102042ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.09825ms)
✔ prerequisites: Linux desktop names each missing tool (0.147584ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.06825ms)
✔ prerequisites: web and terminal need the lab's chromium (0.0675ms)
✔ a missing prerequisite skips without running anything (1.358875ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (3.692583ms)
✔ a driver that wrote no result is a failure with the sandbox output (1.02225ms)
✔ a timeout is reported as one (1.022208ms)
✔ the driver's result is returned with absolute file paths (1.622125ms)
✔ proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read (1.648416ms)
✔ two darwin desktop captures run one after the other (AC6) (72.968708ms)
✔ web captures on darwin are not queued (32.77525ms)
✔ the sandbox can read the folder playwright-core loads from (1.2175ms)
✔ the base checkout runs none of the repo's git hooks (641.994667ms)
✔ a valid visual check parses unchanged and renders for approval (0.968375ms)
✔ skip, malformed and view-less checks are skips with a reason (0.150417ms)
✔ touchesUi matches globs against changed files (8.686542ms)
✔ web: 2 views × 2 schemes = 4 shots (2.169375ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (0.838167ms)
✔ mac desktop captures only the window (0.6965ms)
✔ android uses uimode, screencap, emu kill (1.066833ms)
✔ terminal renders at size (1.631584ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (1.502417ms)
✔ stop runs on success, failure and timeout (1.406458ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.517291ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (6.8695ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (14.40725ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.404584ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (7.404833ms)
✔ the base is captured once for the same commit and config (10.077041ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (5.091458ms)
✔ a view that is gone from the branch is 'removed' with its before image (5.977375ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (5.500167ms)
✔ AC23: the route serves the latest images as data URLs (18.688333ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.553667ms)
✔ the reviewer is told which views were captured, and how to look at them (9.497667ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (167.777417ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (1.031417ms)
✔ cursor moves place text (8.611834ms)
✔ erasing line and display (0.270708ms)
✔ the alternate screen shows its own content and restores the main one (0.117375ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.301125ms)
ℹ tests 727
ℹ suites 0
ℹ pass 713
ℹ fail 0
ℹ cancelled 0
ℹ skipped 14
ℹ todo 0
ℹ duration_ms 124265.515458
```

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with the bubblewrap sandbox; checks here run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox windows-install
- `node ci/audit.ts --base-lock …` (test.yml / audit; pull request, push, nightly, manual): network, fetches the base branch's lockfile from github.com
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): network, needs the Playwright Chromium download from the Playwright CDN and Linux sandbox packages
- `node ci/eval-reminder.ts` (evals.yml / evals; pull request): other, reads the pull request's event context, which only exists in GitHub Actions
- `dependabot auto-merge` (dependabot.yml; pull request): needs secrets, uses secrets.CI_PAT
