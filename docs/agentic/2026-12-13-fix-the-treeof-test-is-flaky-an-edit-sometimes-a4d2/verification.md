# Verification: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree

| # | Time | Round | Result | Exit | Duration |
|---|---|---|---|---|---|
| 1 | 2026-12-13 13:18:08 UTC | build | passed | 0 | 33.6s |
| 2 | 2026-12-13 13:25:34 UTC | build | passed | 0 | 40.6s |

## Run 1

Command: `npx tsc && npm test`

End of the output:

````
at git runs (0.756ms)
✔ isSafeNetwork: fetch from origin, read the PR's CI; one command, nothing riding along (0.405292ms)
✔ runs up to maxParallel tickets at once; finishing one starts the next (41.974791ms)
✔ a run waiting for your answer frees its slot (23.778542ms)
✔ cancel stops only its own ticket (45.739708ms)
✔ the agent's Bash: sandboxed in the build, test files read-only in a fix run, none in the plan (156.816542ms)
✔ a sandboxed command the SDK's own check flagged (a sed with `\]`) runs without asking; one that leaves the sandbox asks (2.394375ms)
✔ Bash waits for approval, then the run completes and is stored (4.116ms)
✔ AskUserQuestion answers are keyed by the question text (1.3965ms)
✔ cancel settles a pending request and marks the ticket cancelled (1.073417ms)
✔ a run that throws is marked failed with the error (0.83475ms)
✔ an error result followed by the SDK's throw shows one error, not two (2.761334ms)
✔ resume passes the stored session id (1.292292ms)
✔ restart marks unfinished tickets and open requests as interrupted (0.952875ms)
✔ a resumed session's run cost is its own, not the session's running total (35.669459ms)
✔ view adds the owning feature's summary (0.903792ms)
✔ view uses coreSummary for core statuses (0.713041ms)
✔ summary is null when the owner has none or it throws (0.775708ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.392708ms)
✔ the board has six columns in order (0.640917ms)
✔ core done stays in Done without ship (0.07675ms)
✔ a step-01 database is migrated in place: old tickets become build phase (11.794458ms)
✔ a feature's own tables: its migrations run once each, in order, tracked per feature (0.845542ms)
✔ statusSince is when the current status began, and survives reopening the store (4.022166ms)
✔ statusSince falls back to createdAt when the status log has no rows (0.55175ms)
✔ spentSince sums only cost increases at or after ts (0.672167ms)
✔ feature and core stylesheets use tokens, not raw colours (3.204333ms)
✔ no decorative gradients or glows (0.49725ms)
✔ no emoji in the page chrome (2.200125ms)
✔ no remote assets (0.606416ms)
✔ ticket names: a readable slug of the title plus the end of the id, for the branch and the folder (291.02525ms)
✔ reviewDiff: the ticket's change, committed or not, new files included, the audit trail left out (1258.906792ms)
✔ relative links in Markdown point at existing files (63.400083ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (53.183708ms)
✔ package.json is named sdlcopilot (0.114792ms)
✔ README: sections in order, badges, screenshots, no developer content (0.567917ms)
✔ the user guide covers every topic (40.9775ms)
✔ the upgrade note covers the rename (0.128833ms)
✔ design notes keep every step and lesson (0.262958ms)
✔ the UI redesign rules cover every shared requirement (0.220542ms)
✔ developer doc has layout, commands and screenshots (0.131208ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (26.08525ms)
✔ parseChoice: tier/effort, checked (0.497541ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1145.821166ms)
✔ the budget: no new build starts once it is spent (1021.039917ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.558958ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (870.89225ms)
✔ only the artifacts are committed; the agent's code stays as it is (702.06025ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (954.083708ms)
✔ the server's commit runs no hooks, even ones the agent could write (366.512083ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.727667ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (118.980875ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (1.895459ms)
✔ no agreed command: the build finishes without checks (4.564375ms)
✔ failing checks go back to the agent, which fixes them in the same session (96.069375ms)
✔ only the last fix round escalates to the plan model (168.11275ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (149.956291ms)
✔ a timed-out check counts as failed (8.962458ms)
✔ cancelling while checks run stops them and cancels the ticket (1.6295ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (1055.092959ms)
✔ treeOf: a same-size edit in the index's own second still counts (racy git) (606.254791ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (383.674583ms)
✔ a fix round that changes a file gets another round (411.334875ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (489.052791ms)
✔ checks_failed summary counts consecutive failures and detects the same error (0.832875ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (0.831417ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.105792ms)
﹣ a check runs in the worktree and reports exit code and output (0.046708ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-95215-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.040541ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-95215-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.038792ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-95215-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.034875ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-95215-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (6.54075ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-95215-0.sock

﹣ a check that runs too long is killed, with what it started (0.058042ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-95215-0.sock

﹣ cancelling the ticket kills the check (0.052291ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-95215-0.sock

﹣ checks get a private HOME and none of your other env vars (0.123625ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-95215-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (7.516791ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-95215-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.2835ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.036667ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-95215-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (1.236791ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (5.060458ms)
✔ importPath: relative to the importing file, never outside the repo (1.51ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1221.843375ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (7.706584ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (834.498167ms)
✔ readInstructions reports each file's size (297.518709ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (9.088875ms)
✔ subagent calls keep their parent (3.160542ms)
✔ a run records the instruction files it loaded (3.492084ms)
✔ timeSplit: AC1 split (0.806542ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.10475ms)
✔ costByPhase: AC2 (0.192166ms)
✔ askGroups: AC3 (0.622208ms)
✔ filters: AC4 (3.689292ms)
✔ filters: AC5 (0.092958ms)
✔ oneLine: AC6 (0.175958ms)
✔ outcome: AC7 (0.1715ms)
✔ checkPasses: AC8 (0.114792ms)
✔ contextOf: AC9 (0.261167ms)
✔ buildTree: AC10 (0.114208ms)
✔ buildTree: AC12 (0.111916ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (11.550458ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (2.330708ms)
✔ requesting changes re-runs planning with the feedback, still read-only (1.741292ms)
✔ cancelling while a plan waits closes the plan (1.21375ms)
✔ planning returns structured output: the plan and a proposed check command (1.088916ms)
✔ approving saves the command as edited; the build is checked and passes (74.813625ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (11.965834ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (10.63275ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (18.259084ms)
✔ cancelling a spec waiting for review (1.372791ms)
✔ a plan you sent back comes back to you, not to the plan check (2.550416ms)
✔ spec_review summary counts the spec's acceptance criteria (0.708417ms)
✔ the request: the issue's body, and only the comments of people with write access (0.680083ms)
✔ getIssue reads what gh returns, with each comment's role (0.420083ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (39.518709ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.565333ms)
✔ the lab's built-in forms have no example placeholders (0.218542ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.136667ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.125708ms)
✔ unfence: GitHub's ```text fence comes off (1.082292ms)
✔ unfence: backticks inside stay (0.126166ms)
✔ unfence: anything but one whole block is left as is (0.105666ms)
✔ unfence: an empty block is empty (0.06225ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.531042ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.123917ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.187875ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.074417ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (364.509792ms)
✔ review.md: each round with its verdict and who reviewed (436.83775ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (25.736584ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (147.749458ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (4.004ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (2.447791ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (5.460292ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (20.912792ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2057.236583ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1420.219792ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (789.365917ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1015.8695ms)
✔ a closed PR keeps its branch: the work is nowhere else (1079.2405ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1357.788708ms)
✔ a merge conflict leaves your checkout as it was (794.449875ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (331.153667ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1072.454459ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.607875ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1352.101584ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1684.325417ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1855.594875ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (2140.47825ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1706.223167ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1359.389333ms)
✔ CI still running, or no CI at all: the lab waits and never merges (880.65075ms)
✔ review comments: only people with write access, not bots, each comment once (1580.323792ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1121.502834ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1133.786916ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1465.784167ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1849.445625ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.190833ms)
✔ the PR line: review, CI count and merging, each left out when unknown (1302.864459ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (1284.275791ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (7.586ms)
✔ npm ci installs into the worktree; a missing tool says so (806.57175ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (281.536625ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (537.178667ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.521375ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.380875ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.151667ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.302041ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1091.358042ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.512666ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (517.821833ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.464958ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (565.586417ms)
ℹ tests 195
ℹ suites 0
ℹ pass 185
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 32223.979833
````

## Run 2

Command: `npx tsc && npm test`

End of the output:

````
6625ms)
✔ summary is null when the owner has none or it throws (0.720625ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.386792ms)
✔ the board has six columns in order (7.0485ms)
✔ core done stays in Done without ship (0.137458ms)
✔ a step-01 database is migrated in place: old tickets become build phase (8.745334ms)
✔ a feature's own tables: its migrations run once each, in order, tracked per feature (0.828042ms)
✔ statusSince is when the current status began, and survives reopening the store (3.791375ms)
✔ statusSince falls back to createdAt when the status log has no rows (0.5725ms)
✔ spentSince sums only cost increases at or after ts (0.672542ms)
✔ sections split on ## headings, keeping the text before the first (0.731833ms)
✔ criteria reads the common shapes and joins continuation lines (0.21575ms)
✔ blocks keeps everything that isn't a parsed criterion, in place (0.131416ms)
✔ a section with no criterion ids is all other text, so the screen can show it as written (0.11725ms)
✔ feature and core stylesheets use tokens, not raw colours (1.006333ms)
✔ no decorative gradients or glows (0.409291ms)
✔ no emoji in the page chrome (8.614292ms)
✔ no remote assets (3.035042ms)
✔ ticket names: a readable slug of the title plus the end of the id, for the branch and the folder (402.394042ms)
✔ reviewDiff: the ticket's change, committed or not, new files included, the audit trail left out (1182.80725ms)
✔ relative links in Markdown point at existing files (69.97375ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (51.911125ms)
✔ package.json is named sdlcopilot (0.110041ms)
✔ README: sections in order, badges, screenshots, no developer content (1.978459ms)
✔ the user guide covers every topic (51.152125ms)
✔ the upgrade note covers the rename (0.129541ms)
✔ design notes keep every step and lesson (0.228292ms)
✔ the UI redesign rules cover every shared requirement (0.210792ms)
✔ developer doc has layout, commands and screenshots (0.100042ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (14.947375ms)
✔ parseChoice: tier/effort, checked (0.534916ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1068.431167ms)
✔ the budget: no new build starts once it is spent (946.884625ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.564833ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (676.614917ms)
✔ only the artifacts are committed; the agent's code stays as it is (653.298791ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1000.404125ms)
✔ the server's commit runs no hooks, even ones the agent could write (340.012ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.710708ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (181.06575ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (13.578166ms)
✔ no agreed command: the build finishes without checks (3.017167ms)
✔ failing checks go back to the agent, which fixes them in the same session (146.019083ms)
✔ only the last fix round escalates to the plan model (129.236083ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (161.639625ms)
✔ a timed-out check counts as failed (98.31775ms)
✔ cancelling while checks run stops them and cancels the ticket (2.149292ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (905.367083ms)
✔ treeOf: a same-size edit in the index's own second still counts (racy git) (588.670792ms)
✔ treeOf: a same-size edit in the index's own second counts (racily clean) (421.169625ms)
✔ treeOf: leaves the agent's index alone (253.130959ms)
✔ treeOf: works without an index and always cleans up (137.922042ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (334.601708ms)
✔ a fix round that changes a file gets another round (649.195375ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (520.184375ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (27.197166ms)
✔ a retry that fails again returns to checks_failed with the new output (44.173959ms)
✔ retry is refused unless the checks failed (0.947042ms)
✔ cancelling a retry ends the ticket as cancelled (41.765167ms)
✔ checks_failed summary counts consecutive failures and detects the same error (0.955333ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (0.846208ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.103917ms)
﹣ a check runs in the worktree and reports exit code and output (0.043ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-38069-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.037541ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-38069-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.042916ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-38069-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.035958ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-38069-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.043167ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-38069-0.sock

﹣ a check that runs too long is killed, with what it started (0.03175ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-38069-0.sock

﹣ cancelling the ticket kills the check (0.041333ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-38069-0.sock

﹣ checks get a private HOME and none of your other env vars (0.07ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-38069-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.042459ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-38069-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.2225ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.040208ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-38069-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (2.862167ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (1.855833ms)
✔ importPath: relative to the importing file, never outside the repo (0.434583ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1019.518333ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (7.000834ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (879.645958ms)
✔ readInstructions reports each file's size (276.016ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (5.558083ms)
✔ subagent calls keep their parent (1.459583ms)
✔ a run records the instruction files it loaded (1.269208ms)
✔ timeSplit: AC1 split (0.8325ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.111959ms)
✔ costByPhase: AC2 (0.193708ms)
✔ askGroups: AC3 (0.602875ms)
✔ filters: AC4 (1.080167ms)
✔ filters: AC5 (0.08675ms)
✔ oneLine: AC6 (0.161917ms)
✔ outcome: AC7 (0.156125ms)
✔ checkPasses: AC8 (0.11925ms)
✔ contextOf: AC9 (0.260291ms)
✔ buildTree: AC10 (0.121917ms)
✔ buildTree: AC12 (0.125ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (39.250667ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (8.623542ms)
✔ requesting changes re-runs planning with the feedback, still read-only (1.805666ms)
✔ cancelling while a plan waits closes the plan (1.2545ms)
✔ planning returns structured output: the plan and a proposed check command (1.118291ms)
✔ approving saves the command as edited; the build is checked and passes (39.070042ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (57.865583ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (74.834ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (109.919625ms)
✔ cancelling a spec waiting for review (1.694167ms)
✔ a plan you sent back comes back to you, not to the plan check (2.949042ms)
✔ spec_review summary counts the spec's acceptance criteria (0.835667ms)
✔ the request: the issue's body, and only the comments of people with write access (0.661333ms)
✔ getIssue reads what gh returns, with each comment's role (5.147834ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (64.923458ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (6.803834ms)
✔ the lab's built-in forms have no example placeholders (0.546916ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.175792ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.676333ms)
✔ unfence: GitHub's ```text fence comes off (0.603541ms)
✔ unfence: backticks inside stay (0.074292ms)
✔ unfence: anything but one whole block is left as is (0.072ms)
✔ unfence: an empty block is empty (0.052125ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.515125ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.123333ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.188084ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.063167ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (248.315375ms)
✔ review.md: each round with its verdict and who reviewed (395.492292ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (88.855542ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (113.204709ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (7.176291ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.170584ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (6.518166ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (29.325ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (1923.147917ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1958.672417ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (891.373875ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1657.287084ms)
✔ a closed PR keeps its branch: the work is nowhere else (1093.567458ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1409.071917ms)
✔ a merge conflict leaves your checkout as it was (887.730042ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (351.188291ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1066.291417ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.569416ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1392.297084ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (2625.106917ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (2831.362375ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (2384.096459ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (2031.5755ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1518.244375ms)
✔ CI still running, or no CI at all: the lab waits and never merges (1027.895584ms)
✔ review comments: only people with write access, not bots, each comment once (1764.999833ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1243.085042ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1108.101584ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1192.028167ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1598.859833ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.323625ms)
✔ an open PR's CI is kept per check, with when it was read (870.963125ms)
✔ the detail has no changes and says why once the worktree is removed (561.617375ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (976.157917ms)
✔ a draft PR with green CI is not merged (1051.47625ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.207125ms)
✔ the PR line: review, CI count and merging, each left out when unknown (1136.023333ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (1206.504333ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.991625ms)
✔ npm ci installs into the worktree; a missing tool says so (995.815ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (267.743875ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (495.637541ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.350625ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.355375ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.429583ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (1.226542ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (996.679167ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.28275ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (445.092167ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.525542ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (821.527875ms)
ℹ tests 213
ℹ suites 0
ℹ pass 203
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 39738.444333
````
