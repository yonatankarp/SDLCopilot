# Verification: Escalate a stuck review fix to the strong tier before stopping

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-24 11:04:52 UTC | item 1 | build | passed | 0 | 2.1s |
| 2 | 2026-12-24 11:05:36 UTC | item 2 | build | failed | 1 | 1.1s |
| 3 | 2026-12-24 11:05:47 UTC | item 2 | after fix 1 | passed | 0 | 1.0s |
| 4 | 2026-12-24 11:05:55 UTC | item 3 | build | passed | 0 | 0.6s |
| 5 | 2026-12-24 11:08:34 UTC | full check | build | passed | 0 | 159.2s |

## Run 1

Command: `npx tsc && node --import ./test/tmp.ts --test test/core/runner.test.ts`

End of the output:

```
✔ Bash waits for approval, then the run completes and is stored (8.560667ms)
✔ the run moves on at its result, without waiting for an agent that never exits, and closes it (1.965ms)
✔ AskUserQuestion answers are keyed by the question text (2.373667ms)
✔ cancel settles a pending request and marks the ticket cancelled (3.468583ms)
✔ mark done closes a ticket waiting for your decision as done; a running ticket can't be marked done (23.430667ms)
✔ a run that throws is marked failed with the error (1.755ms)
✔ an error result followed by the SDK's throw shows one error, not two (1.783333ms)
✔ resume passes the stored session id (1.865625ms)
✔ restart marks unfinished tickets and open requests as interrupted (1.181875ms)
✔ a resumed session's run cost is its own, not the session's running total (2.376459ms)
✔ view adds the owning feature's summary (0.718083ms)
✔ view uses coreSummary for core statuses (0.68275ms)
✔ summary is null when the owner has none or it throws (0.857375ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.398209ms)
✔ function schema resolved per run (2.898167ms)
✔ a job's own model wins over the phase's: it runs on it and its result says so (2.1785ms)
✔ build runs use the build budget, other phases the run budget (25.832458ms)
✔ no cap: the full budget and no cost_cap (12.561375ms)
✔ a run under the cap gets what's left (12.15075ms)
✔ hitting the cut-down budget stops at the cap, not failed (13.253625ms)
✔ the full budget running out still fails (11.649792ms)
✔ a lab-started run over the cap is held (1.836625ms)
✔ continueHeld runs it once with the full budget (12.685375ms)
✔ after a restart, Continue runs the held run the cap card saved (12.700958ms)
✔ a reply drops the held run (13.533416ms)
✔ cancel at the cap (1.305667ms)
✔ a ticket at the cap doesn't hold a slot (12.22825ms)
✔ after a byYou run, a lab follow-up is held again (11.853208ms)
✔ checks still run while the review is held (11.278958ms)
✔ the plan's weekly window: the last run's 7-day rate_limit_event; other windows leave it (1.738166ms)
✔ maxTurns and budgets are read per run (23.56075ms)
✔ a phase's own turn limit caps MAX_TURNS, never raises it; each run gets another tier's model as its fallback (33.533875ms)
✔ lowering maxParallel stops no running ticket and starts none until under the limit (46.200125ms)
✔ models follow the env for new tickets only (35.046792ms)
✔ a request carries the agent's words before the call as its reason, whether they reach the loop before or after it asks (14.123667ms)
✔ proof: the agent's session doesn't inherit the server's secrets (GH_TOKEN, cloud keys) (1.611416ms)
✔ agentEnv: secrets out, Claude Code's own sign-in and the cloud it names in (0.141833ms)
✔ proof: a cancel that lands while the run is closing cancels it, instead of the spec going on to review (42.910416ms)
✔ proof: a cancelled run's spend still counts toward the ticket's cost (7.722333ms)
✔ proof: a resumed run whose result reports $0 doesn't lower the ticket's cost (2.064542ms)
ℹ tests 40
ℹ suites 0
ℹ pass 40
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1075.77875
```

## Run 2

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/review/review.test.ts`

End of the output:

```
src/core/review-step.ts(34,63): error TS2344: Type 'Round' does not satisfy the constraint 'Counts'.
  Property 'escalated' is incompatible with index signature.
    Type 'boolean' is not assignable to type 'number'.
src/core/review-step.ts(40,127): error TS2345: Argument of type '{ escalated?: boolean; round: number; }' is not assignable to parameter of type 'Counts'.
  Property 'escalated' is incompatible with index signature.
    Type 'boolean' is not assignable to type 'number'.
src/core/review-step.ts(40,146): error TS2344: Type 'Round' does not satisfy the constraint 'Counts'.
  Property 'escalated' is incompatible with index signature.
    Type 'boolean' is not assignable to type 'number'.
src/core/review-step.ts(58,42): error TS2344: Type 'Round' does not satisfy the constraint 'Counts'.
  Property 'escalated' is incompatible with index signature.
    Type 'boolean' is not assignable to type 'number'.
src/core/review-step.ts(63,160): error TS2322: Type 'boolean' is not assignable to type 'number'.
```

## Run 3

Command: `npx tsc && node --import ./test/tmp.ts --test test/features/review/review.test.ts`

End of the output:

```
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (11.407041ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (32.46275ms)
✔ a stuck review after a balanced fix tries one fix on the strong tier with the same findings; stuck again, it stops for you (ticket 1a22) (26.951667ms)
✔ a stuck review after a fix on a strong build stops for you, as today: no strong round (9.126917ms)
✔ a stuck review with less budget left than one build run stops for you and says it didn't try strong (8.997333ms)
✔ a stuck review at the round limit fails as today: no strong round (8.0855ms)
✔ after a strong round that made progress, the next fix runs on the build tier again (15.762ms)
✔ a new cycle (a follow-up after the review) follows up on the last review and reads what changed since it (10.9265ms)
✔ on an open PR, a run that changed no code since the last passing review isn't reviewed or pushed: it goes back to watching (fbd2) (11.228833ms)
✔ a build that changed nothing isn't reviewed and waits for you, on auto-approve too; a reviewer without a findings list stops the ticket for you (8.978375ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.128ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (3.068708ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (4.881958ms)
✔ visual text and blocking rule in prompt (0.080958ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.07725ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.143792ms)
✔ followUp: a follow-up matches its finding by id, whatever the title (0.032334ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.118125ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.093166ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (5.59475ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.210667ms)
✔ the reviewer's security flag is stored in meta.security (3.851208ms)
✔ the review's schema asks for security relevance with a reason (0.037958ms)
✔ every fix prompt has the run check a blocker again before listing it under Needs you (0.099375ms)
✔ ticket 7629: a decision you send after the spec reaches the next code review and the security review, and wins over the spec (4.917292ms)
✔ re-roll#294: the linked issue as GitHub has it now reaches the code and security reviews, and a failed read is said, not fatal (10.64825ms)
✔ proof: a previous finding the reviewer reports again in other words is one finding, and a fix that fixed nothing is stuck (0.141917ms)
✔ the reviewer's context comes from the features (reviewContext): the docs, the issue and the screens land in the prompt as before; the first feature to give a part wins (4.900666ms)
ℹ tests 28
ℹ suites 0
ℹ pass 28
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 347.708958
```

## Run 4

Command: `node --import ./test/tmp.ts --test test/docs/docs.test.ts`

End of the output:

```
✔ relative links in Markdown point at existing files (37.462416ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (107.072625ms)
✔ LICENSE is MIT and package metadata declares it (0.414541ms)
✔ README: sections in order, badges, screenshots, no developer content (0.851292ms)
✔ testing doc: four layers in order, what each catches and misses, #51 and links (0.214459ms)
✔ eval guide: task layout, adding a task, results and cost (0.190208ms)
✔ architecture doc: pipeline diagram and one paragraph per problem, each linked to a design note (0.477458ms)
✔ the user guide covers every topic (20.635041ms)
✔ the configuration guide has a table row for every setting the code reads (230.707583ms)
✔ the budget defaults in the configuration guide and the Settings screen are the code's (0.459958ms)
✔ visual-check guide covers R25 (0.155917ms)
✔ the upgrade note covers the rename (0.071709ms)
✔ developer doc has layout, commands and screenshots (0.083292ms)
✔ demo segments: idle sped up to fit, too much normal time is an error (0.969416ms)
✔ the configuration guide states the priority order, the flag syntax and the restart-only settings (0.105ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 494.052583
```

## Run 5

Command: `npx tsc && npm test`

End of the output:

```
h it started from, only into a clean checkout on that branch (1301.248167ms)
✔ a merge conflict leaves your checkout as it was (1023.873958ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (358.836708ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1607.081708ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.6225ms)
✔ decidedSection: the approved plan's decisions and the build's, in two groups (0.083333ms)
✔ decidedSection: empty groups are left out, and earlier plans and planning runs don't count (0.127042ms)
✔ the PR body groups the plan's and the build's decisions (1357.056875ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1561.191084ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1729.740083ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (2333.519125ms)
✔ the server answers while the push is slow: shipping doesn't stall it (2111.921875ms)
✔ the PR branch moved on GitHub: the lab merges it in, then pushes, never forced (2388.882625ms)
✔ the PR branch on GitHub conflicts with the ticket's commits: the agent resolves it, the lab pushes the merge (3272.063208ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (2538.835666ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1455.358042ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1598.63ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (1008.723042ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (1262.466458ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1258.988167ms)
✔ a PR run over the cap is held and doesn't count (915.318833ms)
✔ CI still running, or no CI at all: the lab waits and never merges (755.490459ms)
✔ review comments: only people with write access, not bots, each comment once (1852.5175ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1034.728166ms)
✔ proof: a reviewer's CHANGES_REQUESTED stops the auto-merge, even with CI green, and waits for you (692.151667ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (909.605167ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (852.805958ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1399.228958ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (2589.845333ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (4903.07825ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1996.836084ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.488458ms)
✔ an open PR's CI is kept per check, with when it was read (845.665917ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (443.7535ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (1023.365041ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.169458ms)
✔ the PR line: review, CI count and merging, each left out when unknown (1932.158166ms)
✔ the PR's opening time is kept across polls (1227.781167ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (1382.399625ms)
✔ the PR description, from the features' parts, is as before: the issue's Closes line, the Screenshots section, the audit trail's footer (1414.790459ms)
✔ a push to an open PR updates only the Screenshots section (2722.703584ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (3132.300292ms)
✔ a closed PR deletes the ticket's image branch, here and on GitHub (2976.300584ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (2083.702959ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (1993.543458ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (1999.375958ms)
Reading main of /private/tmp/claude/sdlt-yI5C70/lab-ship-DbKlZT/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (2346.053542ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (2153.866375ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (2865.396417ms)
✔ pending checks hold the decision even when one has failed (1493.526042ms)
✔ no CI on the merge commit gives up after the default 120 minutes (1097.961041ms)
✔ checks still running keep the watch past the limit, up to 24 hours (1591.19375ms)
✔ a gave-up watch after GitHub errors says the last error (1084.649583ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (2137.077917ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (1748.5655ms)
✔ an open failure ticket pauses lab merges into that branch with one note (1472.065916ms)
✔ a paused PR still gets comment and CI-fix runs (4066.555916ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (973.089709ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (1313.891917ms)
✔ cancelling the failure ticket resumes merging (1828.404875ms)
✔ a later green commit on the base branch ends the pause (1624.081958ms)
✔ the pause covers only that repo and branch (4436.215209ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (1397.16375ms)
✔ risky: a docs-only PR merges as before (1789.963916ms)
✔ risky: RISKY_PATHS="" turns the hold off (968.866417ms)
✔ risky: custom globs replace the defaults (2898.992708ms)
✔ risky: a rename away from a risky path is held (726.578666ms)
✔ risky: only the PR's own files count, not files from merging the base (1689.542125ms)
✔ risky: unreadable files never merge; a later good read does (1151.334833ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1492.874ms)
✔ risky: reverting the risky file lets it auto-merge (1141.335625ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1944.635791ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (944.855625ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (908.839333ms)
✔ risky: Merge refuses when the head moved since the hold (1151.225667ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (1022.218542ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (4112.403375ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (2835.011875ms)
✔ risky: the board line says it waits for you instead of merges when green (2111.386709ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (1640.657583ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (3600.412542ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (1619.165667ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (2826.394042ms)
✔ beforeOf (0.529625ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.088125ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.173375ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1176.308417ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (4267.739625ms)
✔ item 3 check fails: a fix in its session, then item 4 (4050.148083ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (4366.540667ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (2701.574542ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1617.48875ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1694.681833ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1949.929292ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3569.19425ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (2787.536458ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (4846.541709ms)
✔ noteOf: the first paragraph, cut at 300 characters, with its Decided section (0.946167ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.210459ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.528125ms)
✔ npm ci installs into the worktree; a missing tool says so (1492.2045ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (304.210542ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (432.809791ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.844958ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.609375ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.21325ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.484958ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (552.475167ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1595.329209ms)
✔ sync git chains block the event loop when each git call is slow (a loaded CI runner) (688.377084ms)
✔ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (1785.06775ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (625.87575ms)
✔ a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed (242.332542ms)
✔ after GitHub's default branch is renamed, a new ticket starts from the new default branch (790.522584ms)
✔ a new ticket's Planner decides: on unless turned off, and on with Auto-approve (1149.630625ms)
✔ proof: two follow-ups sent at once start one run, not two (926.753542ms)
✔ proof: Continue on a ticket at its cost cap still works after a restart (181.076791ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1015.2735ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (4.418875ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (450.254542ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (3.077708ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (667.46275ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (808.243958ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (991.138417ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (1976.04575ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (467.281417ms)
✔ prerequisites: Windows skips everything (AC25) (0.606625ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.101667ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.082209ms)
✔ prerequisites: Linux desktop names each missing tool (0.142959ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.066166ms)
✔ prerequisites: web and terminal need the lab's chromium (0.065375ms)
✔ a missing prerequisite skips without running anything (1.275ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (2.516708ms)
✔ a driver that wrote no result is a failure with the sandbox output (0.852ms)
✔ a timeout is reported as one (0.788208ms)
✔ the driver's result is returned with absolute file paths (1.249166ms)
✔ proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read (11.555709ms)
✔ two darwin desktop captures run one after the other (AC6) (97.930084ms)
✔ web captures on darwin are not queued (34.565334ms)
✔ the sandbox can read the folder playwright-core loads from (3.1405ms)
✔ the base checkout runs none of the repo's git hooks (634.840875ms)
✔ a valid visual check parses unchanged and renders for approval (0.93825ms)
✔ skip, malformed and view-less checks are skips with a reason (0.153792ms)
✔ touchesUi matches globs against changed files (2.61ms)
✔ web: 2 views × 2 schemes = 4 shots (10.308ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (1.584292ms)
✔ mac desktop captures only the window (3.23075ms)
✔ android uses uimode, screencap, emu kill (2.616375ms)
✔ terminal renders at size (1.617042ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (1.231041ms)
✔ stop runs on success, failure and timeout (1.776417ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.707667ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (2.998167ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (118.953917ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.3725ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (7.439292ms)
✔ the base is captured once for the same commit and config (9.377791ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (4.399166ms)
✔ a view that is gone from the branch is 'removed' with its before image (5.347333ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (8.427708ms)
✔ AC23: the route serves the latest images as data URLs (7.149292ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (2.941875ms)
✔ the reviewer is told which views were captured, and how to look at them (68.110042ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (155.805167ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (1.026458ms)
✔ cursor moves place text (0.20925ms)
✔ erasing line and display (3.414292ms)
✔ the alternate screen shows its own content and restores the main one (0.184958ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.150875ms)
ℹ tests 674
ℹ suites 0
ℹ pass 660
ℹ fail 0
ℹ cancelled 0
ℹ skipped 14
ℹ todo 0
ℹ duration_ms 158496.817375
```

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap sandbox; here checks run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the Windows sandbox install
- `node ci/audit.ts --base-lock …` (test.yml / audit; pull request, push, nightly, manual): network, Fetches the base branch lockfile from github.com (git fetch origin) and queries advisories
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): other, Needs the Playwright Chromium download (npx playwright install --with-deps), which the empty sandbox HOME doesn't have
- `gh issue list/create/comment/close (nightly report)` (test.yml / nightly-report; nightly): needs secrets, Uses GH_TOKEN (github.token)
- `node ci/eval-reminder.ts` (evals.yml / reminder; pull request): needs secrets, Sets a commit status with GH_TOKEN
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT; Dependabot PRs only
