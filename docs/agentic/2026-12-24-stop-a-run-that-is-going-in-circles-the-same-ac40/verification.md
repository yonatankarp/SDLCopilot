# Verification: Stop a run that is going in circles: the same failing command, or the same file edited back and forth

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-24 11:05:42 UTC | item 1 | build | passed | 0 | 6.9s |
| 2 | 2026-12-24 11:07:46 UTC | item 2 | build | passed | 0 | 1.5s |
| 3 | 2026-12-24 11:08:27 UTC | item 3 | build | passed | 0 | 1.4s |
| 4 | 2026-12-24 11:11:05 UTC | full check | build | passed | 0 | 157.6s |

## Run 1

Command: `npx tsc && node --import ./test/tmp.ts --test test/core/runner.test.ts test/features/debug/debug.test.ts`

End of the output:

```
✔ Bash waits for approval, then the run completes and is stored (8.990417ms)
✔ the run moves on at its result, without waiting for an agent that never exits, and closes it (2.187083ms)
✔ AskUserQuestion answers are keyed by the question text (2.204084ms)
✔ cancel settles a pending request and marks the ticket cancelled (1.796875ms)
✔ mark done closes a ticket waiting for your decision as done; a running ticket can't be marked done (24.042875ms)
✔ a run that throws is marked failed with the error (4.431875ms)
✔ an error result followed by the SDK's throw shows one error, not two (4.766916ms)
✔ resume passes the stored session id (2.0675ms)
✔ restart marks unfinished tickets and open requests as interrupted (1.195958ms)
✔ a resumed session's run cost is its own, not the session's running total (4.492583ms)
✔ view adds the owning feature's summary (0.832416ms)
✔ view uses coreSummary for core statuses (0.737292ms)
✔ summary is null when the owner has none or it throws (0.886708ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.41075ms)
✔ function schema resolved per run (2.386708ms)
✔ build runs use the build budget, other phases the run budget (24.52575ms)
✔ no cap: the full budget and no cost_cap (12.381375ms)
✔ a run under the cap gets what's left (12.219917ms)
✔ hitting the cut-down budget stops at the cap, not failed (13.713958ms)
✔ the full budget running out still fails (14.546375ms)
✔ a lab-started run over the cap is held (1.976833ms)
✔ continueHeld runs it once with the full budget (13.215334ms)
✔ after a restart, Continue runs the held run the cap card saved (26.029583ms)
✔ a reply drops the held run (22.041959ms)
✔ cancel at the cap (1.959041ms)
✔ a ticket at the cap doesn't hold a slot (13.971583ms)
✔ after a byYou run, a lab follow-up is held again (20.997ms)
✔ checks still run while the review is held (15.785833ms)
✔ the plan's weekly window: the last run's 7-day rate_limit_event; other windows leave it (1.779542ms)
✔ maxTurns and budgets are read per run (24.042125ms)
✔ a phase's own turn limit caps MAX_TURNS, never raises it; each run gets another tier's model as its fallback (34.789917ms)
✔ lowering maxParallel stops no running ticket and starts none until under the limit (48.271ms)
✔ models follow the env for new tickets only (36.565625ms)
✔ a request carries the agent's words before the call as its reason, whether they reach the loop before or after it asks (15.2335ms)
✔ proof: the agent's session doesn't inherit the server's secrets (GH_TOKEN, cloud keys) (1.692625ms)
✔ agentEnv: secrets out, Claude Code's own sign-in and the cloud it names in (0.156458ms)
✔ proof: a cancel that lands while the run is closing cancels it, instead of the spec going on to review (44.238ms)
✔ proof: a cancelled run's spend still counts toward the ticket's cost (9.266875ms)
✔ proof: a resumed run whose result reports $0 doesn't lower the ticket's cost (2.190167ms)
✔ a feature's stop ends the run at Decision needed with its card and keeps its cost (11.409875ms)
✔ a stopped run whose query still ends in success runs nothing after it (12.034375ms)
✔ a stop without interrupt aborts the query and still ends at Decision needed (10.967833ms)
✔ a cancel before or during a stop wins (22.260625ms)
✔ stop is accepted once (11.998083ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (10.271459ms)
✔ subagent calls keep their parent (3.046292ms)
✔ a run records the instruction files it loaded (1.856416ms)
ℹ tests 47
ℹ suites 0
ℹ pass 47
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5761.307708
```

## Run 2

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/loops/loops.test.ts test/core/app.test.ts test/docs/docs.test.ts`

End of the output:

```
✔ defaultDataDir is ~/.sdlcopilot (0.499375ms)
✔ first start prints the token link, a restart names SDLCopilot and keeps the token (74.200542ms)
✔ a second start on a busy port says the lab is already running, before it opens the database (6.472708ms)
✔ the server refuses to run from a ticket's worktree, and runs from anywhere else (5.6035ms)
✔ settings saved in the app override the environment's, DATA_DIR excepted, and apply at once (58.209917ms)
✔ the server installs the item-by-item build (tasks), so a plan of three or more items is built item by item (7.908125ms)
✔ proof: the data folder is private to you (0700): it holds lab.db, the token hash and every worktree (10.673625ms)
✔ a flag beats the environment, a saved value beats the flag at once, and reset falls back (28.993792ms)
✔ LOOP_LIMIT saves 0, 2 and 5 and needs no restart (26.399875ms)
✔ a saved setting longer than 4000 characters is refused with 400 and nothing is saved (12.704875ms)
✔ invalid values are refused, on save and at start (34.097084ms)
✔ PORT and OPEN_BROWSER need a restart; every other setting applies live (29.14925ms)
✔ a saved REPO_ROOTS changes the repos offered without a restart (42.70075ms)
✔ relative links in Markdown point at existing files (44.501375ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (136.170875ms)
✔ LICENSE is MIT and package metadata declares it (0.697167ms)
✔ README: sections in order, badges, screenshots, no developer content (1.235ms)
✔ testing doc: four layers in order, what each catches and misses, #51 and links (0.249792ms)
✔ eval guide: task layout, adding a task, results and cost (0.195792ms)
✔ architecture doc: pipeline diagram and one paragraph per problem, each linked to a design note (0.218375ms)
✔ the user guide covers every topic (33.898166ms)
✔ the configuration guide has a table row for every setting the code reads (329.170042ms)
✔ the budget defaults in the configuration guide and the Settings screen are the code's (0.442417ms)
✔ visual-check guide covers R25 (0.188166ms)
✔ the upgrade note covers the rename (0.078833ms)
✔ developer doc has layout, commands and screenshots (0.087792ms)
✔ demo segments: idle sped up to fit, too much normal time is an error (0.947167ms)
✔ the configuration guide states the priority order, the flag syntax and the restart-only settings (0.109417ms)
✔ three identical failures stop the run, naming the command and the count (12.858416ms)
✔ failures that differ only in timings count as the same (12.939666ms)
✔ normalizeOutput ignores durations and timestamps, not counts (0.208542ms)
✔ a failing command whose output changes is not stopped (14.205167ms)
✔ different exit codes, or a success, don't count (110.989125ms)
✔ identical failures count across other calls (17.250541ms)
✔ a subagent's failing calls count (20.244042ms)
✔ undoing the same edit three times stops the run (48.976625ms)
✔ writing back earlier content three times stops the run (13.117083ms)
✔ a reply after a trip starts counting from zero (26.888375ms)
✔ auto-approve tickets stop the same way (12.008458ms)
✔ the run's Debug record names the loop (25.312667ms)
✔ LOOP_LIMIT 0 turns it off (17.08975ms)
✔ a changed limit applies to the next run (23.456291ms)
✔ loopLimit accepts 0 or a whole number of 2 or more, and names the setting (1.925125ms)
✔ only one trip per run (27.519041ms)
ℹ tests 44
ℹ suites 0
ℹ pass 44
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 764.8785
```

## Run 3

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/debug/model.test.ts test/core/ui-style.test.ts test/core/ui-doc.test.ts`

End of the output:

```
✔ sections split on ## headings, keeping the text before the first (0.742708ms)
✔ criteria reads the common shapes and joins continuation lines (0.215833ms)
✔ blocks keeps everything that isn't a parsed criterion, in place (0.132583ms)
✔ a section with no criterion ids is all other text, so the screen can show it as written (0.142709ms)
✔ feature and core stylesheets use tokens, not raw colours (3.835375ms)
✔ no decorative gradients or glows (3.712875ms)
✔ no emoji in the page chrome (6.312833ms)
✔ no remote assets (0.672375ms)
✔ the Settings screen's styles stay on it: every selector starts with #settings (3.090584ms)
✔ timeSplit: AC1 split (0.82675ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (1.807666ms)
✔ costByPhase: AC2 (0.350167ms)
✔ askGroups: AC3 (0.853292ms)
✔ filters: AC4 (0.311208ms)
✔ filters: AC5 (0.153292ms)
✔ oneLine: AC6 (0.1485ms)
✔ outcome: AC7 (0.282709ms)
✔ checkPasses: AC8 (0.194625ms)
✔ contextOf: AC9 (0.367667ms)
✔ buildTree: AC10 (0.146583ms)
✔ buildTree: AC12 (0.141333ms)
✔ costByPhase: counts failed runs per phase (0.074625ms)
✔ outcome names a stopped run's reason (0.044459ms)
ℹ tests 23
ℹ suites 0
ℹ pass 23
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 131.247792
```

## Run 4

Command: `npx tsc && npm test`

End of the output:

```
o the branch it started from, only into a clean checkout on that branch (1435.662791ms)
✔ a merge conflict leaves your checkout as it was (1177.01175ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (436.338125ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1508.445417ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.550459ms)
✔ decidedSection: the approved plan's decisions and the build's, in two groups (0.067167ms)
✔ decidedSection: empty groups are left out, and earlier plans and planning runs don't count (0.091916ms)
✔ the PR body groups the plan's and the build's decisions (1648.343042ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (2597.5555ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (2327.115416ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (2028.320709ms)
✔ the server answers while the push is slow: shipping doesn't stall it (1882.031083ms)
✔ the PR branch moved on GitHub: the lab merges it in, then pushes, never forced (2316.88375ms)
✔ the PR branch on GitHub conflicts with the ticket's commits: the agent resolves it, the lab pushes the merge (2369.662333ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (2341.261084ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1604.136209ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1441.68525ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (1081.137833ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (1441.418417ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1343.977709ms)
✔ a PR run over the cap is held and doesn't count (769.763625ms)
✔ CI still running, or no CI at all: the lab waits and never merges (759.940458ms)
✔ review comments: only people with write access, not bots, each comment once (1835.019875ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1010.487333ms)
✔ proof: a reviewer's CHANGES_REQUESTED stops the auto-merge, even with CI green, and waits for you (783.54075ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1162.893792ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1277.483291ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1708.299667ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (3123.26725ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (4616.878208ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (2090.34525ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.36925ms)
✔ an open PR's CI is kept per check, with when it was read (1209.390541ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (381.08ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (812.902542ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.168375ms)
✔ the PR line: review, CI count and merging, each left out when unknown (854.874416ms)
✔ the PR's opening time is kept across polls (1333.490375ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (1172.5025ms)
✔ the PR description, from the features' parts, is as before: the issue's Closes line, the Screenshots section, the audit trail's footer (1105.309459ms)
✔ a push to an open PR updates only the Screenshots section (2055.00125ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (2032.001417ms)
✔ a closed PR deletes the ticket's image branch, here and on GitHub (2490.46675ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (2058.942542ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (2307.16775ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (2732.095708ms)
Reading main of /private/tmp/claude/sdlt-9Qqtv6/lab-ship-bH8RNp/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (4462.34925ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (2765.640125ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (3630.877583ms)
✔ pending checks hold the decision even when one has failed (1714.651125ms)
✔ no CI on the merge commit gives up after the default 120 minutes (2011.204709ms)
✔ checks still running keep the watch past the limit, up to 24 hours (2042.698292ms)
✔ a gave-up watch after GitHub errors says the last error (1801.669291ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (3039.514667ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (1848.140625ms)
✔ an open failure ticket pauses lab merges into that branch with one note (1406.69625ms)
✔ a paused PR still gets comment and CI-fix runs (3993.977958ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (1275.431375ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (1592.183292ms)
✔ cancelling the failure ticket resumes merging (990.076958ms)
✔ a later green commit on the base branch ends the pause (1344.4625ms)
✔ the pause covers only that repo and branch (3658.173917ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (828.736583ms)
✔ risky: a docs-only PR merges as before (957.544958ms)
✔ risky: RISKY_PATHS="" turns the hold off (915.991292ms)
✔ risky: custom globs replace the defaults (2525.442709ms)
✔ risky: a rename away from a risky path is held (775.693584ms)
✔ risky: only the PR's own files count, not files from merging the base (1517.981667ms)
✔ risky: unreadable files never merge; a later good read does (868.218208ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1359.412292ms)
✔ risky: reverting the risky file lets it auto-merge (881.251208ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1669.397583ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (966.120542ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (855.03375ms)
✔ risky: Merge refuses when the head moved since the hold (1336.146ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (1450.40525ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (4563.550292ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1646.745ms)
✔ risky: the board line says it waits for you instead of merges when green (1666.704625ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (989.35475ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (1781.704833ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (895.660791ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (1432.803667ms)
✔ beforeOf (1.303291ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.105416ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.472125ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1104.241334ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (5730.397875ms)
✔ item 3 check fails: a fix in its session, then item 4 (5494.37825ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (4242.840041ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (2863.903833ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (2442.087ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (2280.488375ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (2244.144416ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (4244.014042ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (3671.235458ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (6245.892125ms)
✔ noteOf: the first paragraph, cut at 300 characters, with its Decided section (0.817292ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (1.089667ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (11.400084ms)
✔ npm ci installs into the worktree; a missing tool says so (1373.217166ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (232.703542ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (488.365834ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.22025ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.350625ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.160292ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.303083ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (660.764416ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1649.987292ms)
✔ sync git chains block the event loop when each git call is slow (a loaded CI runner) (747.576208ms)
✔ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (1711.97975ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (1068.49975ms)
✔ a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed (368.321458ms)
✔ after GitHub's default branch is renamed, a new ticket starts from the new default branch (942.739458ms)
✔ a new ticket's Planner decides: on unless turned off, and on with Auto-approve (1618.508ms)
✔ proof: two follow-ups sent at once start one run, not two (792.883208ms)
✔ proof: Continue on a ticket at its cost cap still works after a restart (252.087125ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1433.102375ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.280667ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (631.13875ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.518375ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (932.2425ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (1264.040291ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (1042.998833ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (2995.971292ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (750.561541ms)
✔ prerequisites: Windows skips everything (AC25) (0.675375ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.10425ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.078875ms)
✔ prerequisites: Linux desktop names each missing tool (0.152042ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.077958ms)
✔ prerequisites: web and terminal need the lab's chromium (0.071625ms)
✔ a missing prerequisite skips without running anything (1.293125ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (2.617667ms)
✔ a driver that wrote no result is a failure with the sandbox output (1.04475ms)
✔ a timeout is reported as one (0.93575ms)
✔ the driver's result is returned with absolute file paths (1.260125ms)
✔ proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read (2.026625ms)
✔ two darwin desktop captures run one after the other (AC6) (218.316042ms)
✔ web captures on darwin are not queued (37.943875ms)
✔ the sandbox can read the folder playwright-core loads from (1.270875ms)
✔ the base checkout runs none of the repo's git hooks (816.026959ms)
✔ a valid visual check parses unchanged and renders for approval (1.148416ms)
✔ skip, malformed and view-less checks are skips with a reason (0.168917ms)
✔ touchesUi matches globs against changed files (9.735708ms)
✔ web: 2 views × 2 schemes = 4 shots (3.499917ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (1.070041ms)
✔ mac desktop captures only the window (0.685791ms)
✔ android uses uimode, screencap, emu kill (4.1765ms)
✔ terminal renders at size (1.601ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (1.041208ms)
✔ stop runs on success, failure and timeout (1.568ms)
✔ windows and iOS on Linux fail every shot without starting anything (1.619958ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (3.213709ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (12.395917ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.734833ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (10.299833ms)
✔ the base is captured once for the same commit and config (11.151666ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (10.937458ms)
✔ a view that is gone from the branch is 'removed' with its before image (6.205167ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (5.978666ms)
✔ AC23: the route serves the latest images as data URLs (10.145917ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.389125ms)
✔ the reviewer is told which views were captured, and how to look at them (6.26225ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (389.118417ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (1.021ms)
✔ cursor moves place text (0.214417ms)
✔ erasing line and display (0.30325ms)
✔ the alternate screen shows its own content and restores the main one (0.133291ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.139458ms)
ℹ tests 692
ℹ suites 0
ℹ pass 678
ℹ fail 0
ℹ cancelled 0
ℹ skipped 14
ℹ todo 0
ℹ duration_ms 156594.815458
```

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; the macOS run here covers the same steps
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime's windows-install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04; needs Playwright's Chromium and apt packages
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Uses GH_TOKEN to set a commit status
- `gh issue list/create/comment/close` (test.yml / nightly report; nightly): needs secrets, Uses GH_TOKEN to manage the nightly issue
