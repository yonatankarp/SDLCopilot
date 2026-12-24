# Verification: Repo memory: give a ticket the findings and friction from past tickets that touched the same files

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-24 11:04:58 UTC | item 1 | build | passed | 0 | 5.4s |
| 2 | 2026-12-24 11:06:45 UTC | item 2 | build | passed | 0 | 6.0s |
| 3 | 2026-12-24 11:09:46 UTC | item 3 | build | passed | 0 | 158.6s |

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

## Run 3

Command: `npx tsc && npm test`

End of the output:

```
tarted from, only into a clean checkout on that branch (1421.116542ms)
✔ a merge conflict leaves your checkout as it was (1020.419041ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (393.893541ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1354.549958ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.515458ms)
✔ decidedSection: the approved plan's decisions and the build's, in two groups (0.069625ms)
✔ decidedSection: empty groups are left out, and earlier plans and planning runs don't count (0.086333ms)
✔ the PR body groups the plan's and the build's decisions (877.685167ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (2111.625292ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (2189.13525ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (2836.634625ms)
✔ the server answers while the push is slow: shipping doesn't stall it (2281.292666ms)
✔ the PR branch moved on GitHub: the lab merges it in, then pushes, never forced (2878.552792ms)
✔ the PR branch on GitHub conflicts with the ticket's commits: the agent resolves it, the lab pushes the merge (2890.803709ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (3129.2515ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (2158.456459ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (2052.793541ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (2021.399084ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (1561.067ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1463.575791ms)
✔ a PR run over the cap is held and doesn't count (779.275541ms)
✔ CI still running, or no CI at all: the lab waits and never merges (962.253625ms)
✔ review comments: only people with write access, not bots, each comment once (1484.514791ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1022.740583ms)
✔ proof: a reviewer's CHANGES_REQUESTED stops the auto-merge, even with CI green, and waits for you (946.818167ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1101.081125ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1092.557292ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1361.499667ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1807.092ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (3325.517ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1785.435542ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.7425ms)
✔ an open PR's CI is kept per check, with when it was read (891.893041ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (455.640167ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (1082.343625ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.386458ms)
✔ the PR line: review, CI count and merging, each left out when unknown (1149.64225ms)
✔ the PR's opening time is kept across polls (1678.632417ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (1493.095791ms)
✔ the PR description, from the features' parts, is as before: the issue's Closes line, the Screenshots section, the audit trail's footer (1770.622333ms)
✔ a push to an open PR updates only the Screenshots section (4074.87125ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (2980.438958ms)
✔ a closed PR deletes the ticket's image branch, here and on GitHub (2981.4095ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (2935.086292ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (2297.762666ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (2404.254542ms)
Reading main of /private/tmp/claude/sdlt-qLac1h/lab-ship-SfOBQh/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (2217.801375ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (2223.31325ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (2621.055416ms)
✔ pending checks hold the decision even when one has failed (1346.980833ms)
✔ no CI on the merge commit gives up after the default 120 minutes (1750.824084ms)
✔ checks still running keep the watch past the limit, up to 24 hours (1787.288667ms)
✔ a gave-up watch after GitHub errors says the last error (1780.077834ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (2442.66625ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (1553.923792ms)
✔ an open failure ticket pauses lab merges into that branch with one note (964.699417ms)
✔ a paused PR still gets comment and CI-fix runs (2735.429167ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (1286.657583ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (1052.794875ms)
✔ cancelling the failure ticket resumes merging (1069.254334ms)
✔ a later green commit on the base branch ends the pause (951.957125ms)
✔ the pause covers only that repo and branch (3411.530459ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (834.47825ms)
✔ risky: a docs-only PR merges as before (1034.983167ms)
✔ risky: RISKY_PATHS="" turns the hold off (1076.642667ms)
✔ risky: custom globs replace the defaults (2769.13025ms)
✔ risky: a rename away from a risky path is held (879.467542ms)
✔ risky: only the PR's own files count, not files from merging the base (1653.886625ms)
✔ risky: unreadable files never merge; a later good read does (1267.707459ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1410.070333ms)
✔ risky: reverting the risky file lets it auto-merge (894.274417ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (2480.453791ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (1155.588292ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (1650.550167ms)
✔ risky: Merge refuses when the head moved since the hold (1615.417916ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (1598.608792ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (5040.407958ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (2266.504125ms)
✔ risky: the board line says it waits for you instead of merges when green (1831.840833ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (1054.903292ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (1744.835041ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (835.95525ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (1268.679833ms)
✔ beforeOf (0.52775ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.089334ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (1.119125ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1058.601167ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (4800.04175ms)
✔ item 3 check fails: a fix in its session, then item 4 (5456.481042ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (5146.048583ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (2176.260083ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1987.822125ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1826.125917ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (2547.059375ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3613.450584ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (3165.915333ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (5172.153417ms)
✔ noteOf: the first paragraph, cut at 300 characters, with its Decided section (0.898584ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (1.040875ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.779333ms)
✔ npm ci installs into the worktree; a missing tool says so (1493.989042ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (204.93225ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (549.975041ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (4.325875ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.675625ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.553167ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (2.562416ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (548.4305ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1827.656083ms)
✔ sync git chains block the event loop when each git call is slow (a loaded CI runner) (626.031791ms)
✔ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (1622.651042ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (772.285917ms)
✔ a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed (538.225791ms)
✔ after GitHub's default branch is renamed, a new ticket starts from the new default branch (1114.054875ms)
✔ a new ticket's Planner decides: on unless turned off, and on with Auto-approve (1265.180791ms)
✔ proof: two follow-ups sent at once start one run, not two (951.220333ms)
✔ proof: Continue on a ticket at its cost cap still works after a restart (246.707166ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1109.288334ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.359667ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (443.317042ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (1.471333ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (670.074625ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (956.99925ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (1003.003542ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (2531.142417ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (668.724375ms)
✔ prerequisites: Windows skips everything (AC25) (6.196833ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.123625ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.123708ms)
✔ prerequisites: Linux desktop names each missing tool (0.183459ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.463166ms)
✔ prerequisites: web and terminal need the lab's chromium (0.291416ms)
✔ a missing prerequisite skips without running anything (2.054875ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (4.919ms)
✔ a driver that wrote no result is a failure with the sandbox output (1.728083ms)
✔ a timeout is reported as one (1.492625ms)
✔ the driver's result is returned with absolute file paths (1.660625ms)
✔ proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read (2.6305ms)
✔ two darwin desktop captures run one after the other (AC6) (62.729084ms)
✔ web captures on darwin are not queued (32.782917ms)
✔ the sandbox can read the folder playwright-core loads from (4.003916ms)
✔ the base checkout runs none of the repo's git hooks (556.140334ms)
✔ a valid visual check parses unchanged and renders for approval (0.918666ms)
✔ skip, malformed and view-less checks are skips with a reason (0.154209ms)
✔ touchesUi matches globs against changed files (2.287833ms)
✔ web: 2 views × 2 schemes = 4 shots (4.325292ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (0.905291ms)
✔ mac desktop captures only the window (1.680958ms)
✔ android uses uimode, screencap, emu kill (1.369042ms)
✔ terminal renders at size (1.625042ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (1.06725ms)
✔ stop runs on success, failure and timeout (1.928916ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.7115ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (8.977417ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (49.849ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (3.990333ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (11.303291ms)
✔ the base is captured once for the same commit and config (13.115209ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (32.509708ms)
✔ a view that is gone from the branch is 'removed' with its before image (8.523833ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (4.561791ms)
✔ AC23: the route serves the latest images as data URLs (7.454208ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.479958ms)
✔ the reviewer is told which views were captured, and how to look at them (8.18375ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (264.203959ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (1.063ms)
✔ cursor moves place text (0.280958ms)
✔ erasing line and display (0.970875ms)
✔ the alternate screen shows its own content and restores the main one (0.119042ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.216459ms)
ℹ tests 683
ℹ suites 0
ℹ pass 669
ℹ fail 0
ℹ cancelled 0
ℹ skipped 14
ℹ todo 0
ℹ duration_ms 157421.712792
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
