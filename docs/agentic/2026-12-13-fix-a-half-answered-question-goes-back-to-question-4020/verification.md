# Verification: Fix: A half-answered question goes back to question 1 when the Now screen redraws

| # | Time | Round | Result | Exit | Duration |
|---|---|---|---|---|---|
| 1 | 2026-12-13 14:13:46 UTC | build | passed | 0 | 39.3s |
| 2 | 2026-12-13 18:25:12 UTC | build | passed | 0 | 41.0s |
| 3 | 2026-12-13 20:06:05 UTC | build | passed | 0 | 35.0s |
| 4 | 2026-12-13 20:12:28 UTC | build | passed | 0 | 46.8s |

## Run 1

Command: `npx tsc && npm test`

End of the output:

````
ommands skip the prompt (2.070542ms)
✔ decide: anything under .git asks, because it controls what git runs (0.360167ms)
✔ isSafeNetwork: fetch from origin, read the PR's CI; one command, nothing riding along (0.440041ms)
✔ runs up to maxParallel tickets at once; finishing one starts the next (47.364ms)
✔ a run waiting for your answer frees its slot (31.883458ms)
✔ cancel stops only its own ticket (40.651958ms)
✔ the agent's Bash: sandboxed in the build, test files read-only in a fix run, none in the plan (172.252208ms)
✔ a sandboxed command the SDK's own check flagged (a sed with `\]`) runs without asking; one that leaves the sandbox asks (2.358333ms)
✔ Bash waits for approval, then the run completes and is stored (29.849625ms)
✔ AskUserQuestion answers are keyed by the question text (1.602416ms)
✔ cancel settles a pending request and marks the ticket cancelled (32.474625ms)
✔ a run that throws is marked failed with the error (1.068917ms)
✔ an error result followed by the SDK's throw shows one error, not two (25.285584ms)
✔ resume passes the stored session id (1.3885ms)
✔ restart marks unfinished tickets and open requests as interrupted (1.029625ms)
✔ a resumed session's run cost is its own, not the session's running total (1.723625ms)
✔ view adds the owning feature's summary (0.6085ms)
✔ view uses coreSummary for core statuses (0.595833ms)
✔ summary is null when the owner has none or it throws (0.685833ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.388417ms)
✔ the board has six columns in order (0.598542ms)
✔ core done stays in Done without ship (0.079417ms)
✔ a step-01 database is migrated in place: old tickets become build phase (22.402292ms)
✔ a feature's own tables: its migrations run once each, in order, tracked per feature (2.544ms)
✔ statusSince is when the current status began, and survives reopening the store (29.241ms)
✔ statusSince falls back to createdAt when the status log has no rows (0.576375ms)
✔ spentSince sums only cost increases at or after ts (1.22ms)
✔ feature and core stylesheets use tokens, not raw colours (1.059875ms)
✔ no decorative gradients or glows (0.7255ms)
✔ no emoji in the page chrome (2.63425ms)
✔ no remote assets (0.60025ms)
✔ ticket names: a readable slug of the title plus the end of the id, for the branch and the folder (362.587042ms)
✔ reviewDiff: the ticket's change, committed or not, new files included, the audit trail left out (1218.926458ms)
✔ relative links in Markdown point at existing files (106.583708ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (91.0035ms)
✔ package.json is named sdlcopilot (0.158958ms)
✔ README: sections in order, badges, screenshots, no developer content (0.593834ms)
✔ the user guide covers every topic (61.9595ms)
✔ the upgrade note covers the rename (0.145333ms)
✔ design notes keep every step and lesson (0.258041ms)
✔ the UI redesign rules cover every shared requirement (0.247375ms)
✔ developer doc has layout, commands and screenshots (0.136375ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (8.23325ms)
✔ parseChoice: tier/effort, checked (0.53475ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1092.936791ms)
✔ the budget: no new build starts once it is spent (1097.67225ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.77575ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (688.938125ms)
✔ only the artifacts are committed; the agent's code stays as it is (764.053542ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1245.931917ms)
✔ the server's commit runs no hooks, even ones the agent could write (582.817625ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.736333ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (138.628542ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (3.815375ms)
✔ no agreed command: the build finishes without checks (3.110208ms)
✔ failing checks go back to the agent, which fixes them in the same session (202.190625ms)
✔ only the last fix round escalates to the plan model (42.537166ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (166.856583ms)
✔ a timed-out check counts as failed (67.827334ms)
✔ cancelling while checks run stops them and cancels the ticket (1.718667ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (1028.982875ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (590.904083ms)
✔ a fix round that changes a file gets another round (670.454333ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (736.026958ms)
✔ checks_failed summary counts consecutive failures and detects the same error (0.963834ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (0.831833ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.101666ms)
﹣ a check runs in the worktree and reports exit code and output (0.046292ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-50744-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.035834ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-50744-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.035083ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-50744-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.035209ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-50744-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.04ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-50744-0.sock

﹣ a check that runs too long is killed, with what it started (0.030125ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-50744-0.sock

﹣ cancelling the ticket kills the check (0.055875ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-50744-0.sock

﹣ checks get a private HOME and none of your other env vars (0.070167ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-50744-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.040875ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-50744-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.220625ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.0375ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-50744-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (2.318459ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (0.539416ms)
✔ importPath: relative to the importing file, never outside the repo (0.441458ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1082.613667ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (7.626583ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (987.715333ms)
✔ readInstructions reports each file's size (410.515125ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (4.58075ms)
✔ subagent calls keep their parent (144.983333ms)
✔ a run records the instruction files it loaded (1.462833ms)
✔ timeSplit: AC1 split (0.830458ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.105208ms)
✔ costByPhase: AC2 (0.189583ms)
✔ askGroups: AC3 (1.754208ms)
✔ filters: AC4 (0.767042ms)
✔ filters: AC5 (0.089125ms)
✔ oneLine: AC6 (0.16275ms)
✔ outcome: AC7 (0.162917ms)
✔ checkPasses: AC8 (0.12425ms)
✔ contextOf: AC9 (0.283833ms)
✔ buildTree: AC10 (0.124083ms)
✔ buildTree: AC12 (0.121958ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (6.398792ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (2.515042ms)
✔ requesting changes re-runs planning with the feedback, still read-only (14.223833ms)
✔ cancelling while a plan waits closes the plan (1.455959ms)
✔ planning returns structured output: the plan and a proposed check command (1.179625ms)
✔ approving saves the command as edited; the build is checked and passes (112.909708ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (73.289125ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (39.857541ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (100.287167ms)
✔ cancelling a spec waiting for review (1.8825ms)
✔ a plan you sent back comes back to you, not to the plan check (4.341583ms)
✔ spec_review summary counts the spec's acceptance criteria (0.769375ms)
✔ the request: the issue's body, and only the comments of people with write access (1.128458ms)
✔ getIssue reads what gh returns, with each comment's role (0.431833ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (52.725958ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (1.13275ms)
✔ the lab's built-in forms have no example placeholders (0.249458ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.161041ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.129917ms)
✔ unfence: GitHub's ```text fence comes off (0.544334ms)
✔ unfence: backticks inside stay (0.07575ms)
✔ unfence: anything but one whole block is left as is (0.068584ms)
✔ unfence: an empty block is empty (0.053083ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (17.70225ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.1935ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.253583ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.0665ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (313.141042ms)
✔ review.md: each round with its verdict and who reviewed (375.933417ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (156.52275ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (121.697041ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (3.209708ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.138833ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (16.571875ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (58.59625ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2468.416625ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1833.48075ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (1097.563458ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1049.661708ms)
✔ a closed PR keeps its branch: the work is nowhere else (944.83725ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1432.2065ms)
✔ a merge conflict leaves your checkout as it was (838.838708ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (463.233583ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1306.908375ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.554917ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1481.28025ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (2201.467292ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (2582.989125ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (2271.381ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1893.91275ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1348.42075ms)
✔ CI still running, or no CI at all: the lab waits and never merges (991.379041ms)
✔ review comments: only people with write access, not bots, each comment once (2531.763083ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (2234.070667ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1535.446041ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1539.091833ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1694.976833ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.168834ms)
✔ the PR line: review, CI count and merging, each left out when unknown (1126.509042ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (1206.747041ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (3.185083ms)
✔ npm ci installs into the worktree; a missing tool says so (1487.082083ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (286.688875ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (644.414917ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.377042ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.341292ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.299ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.477667ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1324.4855ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.589958ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (722.305333ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.751542ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (636.598292ms)
ℹ tests 200
ℹ suites 0
ℹ pass 190
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 38312.689375
````

## Run 2

Command: `npx tsc && npm test`

End of the output:

````
sdlcopilot (0.503375ms)
✔ README: sections in order, badges, screenshots, no developer content (1.551417ms)
✔ the user guide covers every topic (54.76725ms)
✔ the upgrade note covers the rename (0.15625ms)
✔ design notes keep every step and lesson (0.24625ms)
✔ the UI redesign rules cover every shared requirement (0.227542ms)
✔ developer doc has layout, commands and screenshots (0.121333ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (10.961417ms)
✔ parseChoice: tier/effort, checked (0.889834ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (965.222042ms)
✔ the budget: no new build starts once it is spent (967.106ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.528583ms)
✔ a Bash command with \| keeps four cells (7.415208ms)
✔ truncating at 300 characters can't leave a dangling escape (0.105541ms)
✔ answers with backslashes and pipes keep four cells (0.084541ms)
✔ plain commands render as before (0.062666ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (650.850083ms)
✔ only the artifacts are committed; the agent's code stays as it is (677.93725ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1085.761333ms)
✔ the server's commit runs no hooks, even ones the agent could write (377.766666ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.671667ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (50.943167ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (2.678959ms)
✔ no agreed command: the build finishes without checks (3.002584ms)
✔ failing checks go back to the agent, which fixes them in the same session (97.670125ms)
✔ only the last fix round escalates to the plan model (112.368709ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (124.688709ms)
✔ a timed-out check counts as failed (24.027125ms)
✔ cancelling while checks run stops them and cancels the ticket (1.639542ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (939.473958ms)
✔ treeOf: a same-size edit in the index's own second still counts (racy git) (750.964166ms)
✔ treeOf: a same-size edit in the index's own second counts (racily clean) (468.039208ms)
✔ treeOf: leaves the agent's index alone (278.51525ms)
✔ treeOf: works without an index and always cleans up (135.110667ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (324.259584ms)
✔ a fix round that changes a file gets another round (373.238166ms)
✔ an unknown fingerprint (not a repo) never stops the rounds (8.829542ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (471.925125ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (6.281625ms)
✔ a retry that fails again returns to checks_failed with the new output (5.524042ms)
✔ retry is refused unless the checks failed (0.857125ms)
✔ cancelling a retry ends the ticket as cancelled (36.041875ms)
✔ checks_failed summary counts consecutive failures and detects the same error (1.235042ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (0.82825ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.105292ms)
﹣ a check runs in the worktree and reports exit code and output (0.044208ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-41716-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.039625ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-41716-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.040833ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-41716-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.036708ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-41716-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.040917ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-41716-0.sock

﹣ a check that runs too long is killed, with what it started (0.032167ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-41716-0.sock

﹣ cancelling the ticket kills the check (0.040125ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-41716-0.sock

﹣ checks get a private HOME and none of your other env vars (0.072292ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-41716-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.263125ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-41716-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.8975ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.047709ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-41716-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (2.830667ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (0.481291ms)
✔ treeOf: a same-size edit in the index's second counts (672.643209ms)
✔ treeOf: a repo with no commits and no index (403.918875ms)
✔ importPath: relative to the importing file, never outside the repo (0.423ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1005.8435ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (6.52125ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (885.5885ms)
✔ readInstructions reports each file's size (335.796917ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (24.986917ms)
✔ subagent calls keep their parent (1.4785ms)
✔ a run records the instruction files it loaded (16.988666ms)
✔ timeSplit: AC1 split (1.051333ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.126458ms)
✔ costByPhase: AC2 (0.222208ms)
✔ askGroups: AC3 (1.891167ms)
✔ filters: AC4 (0.818042ms)
✔ filters: AC5 (0.223042ms)
✔ oneLine: AC6 (0.501416ms)
✔ outcome: AC7 (0.205958ms)
✔ checkPasses: AC8 (0.138375ms)
✔ contextOf: AC9 (0.312416ms)
✔ buildTree: AC10 (0.124458ms)
✔ buildTree: AC12 (0.136083ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (43.122375ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (3.308541ms)
✔ requesting changes re-runs planning with the feedback, still read-only (1.839166ms)
✔ cancelling while a plan waits closes the plan (1.972542ms)
✔ planning returns structured output: the plan and a proposed check command (2.152ms)
✔ approving saves the command as edited; the build is checked and passes (10.616875ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (12.81225ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (12.76025ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (146.440916ms)
✔ cancelling a spec waiting for review (1.515333ms)
✔ a plan you sent back comes back to you, not to the plan check (3.150875ms)
✔ spec_review summary counts the spec's acceptance criteria (1.160916ms)
✔ a check command with \| keeps the Checks row to two cells (0.577667ms)
✔ pipes, backslashes and trailing backslashes keep two cells (0.091166ms)
✔ a multi-line check command stays on one line (0.060209ms)
✔ no command shows none; a plain command is unchanged (0.058834ms)
✔ the request: the issue's body, and only the comments of people with write access (0.716416ms)
✔ getIssue reads what gh returns, with each comment's role (0.409584ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (21.393167ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.677458ms)
✔ the lab's built-in forms have no example placeholders (0.253667ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.134625ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.113875ms)
✔ a restart: a running ticket's issue says stopped, not building (23.189834ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (22.222ms)
✔ a restart: every status it cuts off is stopped on the issue (23.779791ms)
✔ a restart leaves the issues of tickets it doesn't move alone (21.669333ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (21.949958ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (103.330833ms)
✔ a restart tells no other feature: no status hook, no milestone (23.016125ms)
✔ unfence: GitHub's ```text fence comes off (0.635166ms)
✔ unfence: backticks inside stay (0.073417ms)
✔ unfence: anything but one whole block is left as is (6.424875ms)
✔ unfence: an empty block is empty (1.267458ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.593625ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.137917ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (3.447458ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (1.506541ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (231.054709ms)
✔ review.md: each round with its verdict and who reviewed (296.716334ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (41.752625ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (163.795542ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (3.194ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.134209ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (6.170375ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (71.156166ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2062.8665ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1611.654542ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (808.294666ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1136.66575ms)
✔ a closed PR keeps its branch: the work is nowhere else (960.259792ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1461.492708ms)
✔ a merge conflict leaves your checkout as it was (917.387167ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (336.97925ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1082.821375ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.534042ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1409.089083ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1645.002292ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1781.376291ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1957.274041ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1571.313208ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1238.366709ms)
✔ CI still running, or no CI at all: the lab waits and never merges (861.335916ms)
✔ review comments: only people with write access, not bots, each comment once (1521.505875ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1062.124208ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1126.892334ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1082.229083ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1393.729042ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1889.082666ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (2887.032917ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1678.409541ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.329875ms)
✔ an open PR's CI is kept per check, with when it was read (891.45925ms)
✔ the detail has no changes and says why once the worktree is removed (533.30775ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (908.531916ms)
✔ a draft PR with green CI is not merged (842.68125ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.161208ms)
✔ the PR line: review, CI count and merging, each left out when unknown (911.876708ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (870.627208ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (5.1675ms)
✔ npm ci installs into the worktree; a missing tool says so (852.389541ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (243.179041ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (561.048834ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.1465ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.305625ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.146416ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.284917ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1038.4575ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.225875ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (453.547292ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.671875ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (582.792458ms)
ℹ tests 254
ℹ suites 0
ℹ pass 244
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 40433.419334
````

## Run 3

Command: `npx tsc && npm test`

End of the output:

````
json is named sdlcopilot (0.113916ms)
✔ README: sections in order, badges, screenshots, no developer content (0.543292ms)
✔ the user guide covers every topic (64.414125ms)
✔ the upgrade note covers the rename (1.7825ms)
✔ design notes keep every step and lesson (0.649375ms)
✔ the UI redesign rules cover every shared requirement (0.302042ms)
✔ developer doc has layout, commands and screenshots (0.174209ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (35.6675ms)
✔ parseChoice: tier/effort, checked (0.505167ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1144.918916ms)
✔ the budget: no new build starts once it is spent (1009.333541ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.777416ms)
✔ a Bash command with \| keeps four cells (10.042875ms)
✔ truncating at 300 characters can't leave a dangling escape (0.127167ms)
✔ answers with backslashes and pipes keep four cells (0.088ms)
✔ plain commands render as before (0.061708ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (719.864958ms)
✔ only the artifacts are committed; the agent's code stays as it is (733.588667ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1020.016709ms)
✔ the server's commit runs no hooks, even ones the agent could write (331.224875ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.708667ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (73.729875ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (3.392083ms)
✔ no agreed command: the build finishes without checks (2.970709ms)
✔ failing checks go back to the agent, which fixes them in the same session (86.328833ms)
✔ only the last fix round escalates to the plan model (69.146125ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (208.211458ms)
✔ a timed-out check counts as failed (34.565125ms)
✔ cancelling while checks run stops them and cancels the ticket (1.372583ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (983.904792ms)
✔ treeOf: a same-size edit in the index's own second still counts (racy git) (711.072791ms)
✔ treeOf: a same-size edit in the index's own second counts (racily clean) (458.874417ms)
✔ treeOf: leaves the agent's index alone (264.125291ms)
✔ treeOf: works without an index and always cleans up (126.283666ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (276.608ms)
✔ a fix round that changes a file gets another round (363.316875ms)
✔ an unknown fingerprint (not a repo) never stops the rounds (8.819917ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (428.188917ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (6.684541ms)
✔ a retry that fails again returns to checks_failed with the new output (8.347125ms)
✔ retry is refused unless the checks failed (0.865166ms)
✔ cancelling a retry ends the ticket as cancelled (36.731792ms)
✔ checks_failed summary counts consecutive failures and detects the same error (1.146084ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (3.019084ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.12ms)
﹣ a check runs in the worktree and reports exit code and output (0.048791ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-4199-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.045958ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-4199-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.040125ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-4199-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.03375ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-4199-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (1.546959ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-4199-0.sock

﹣ a check that runs too long is killed, with what it started (0.085291ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-4199-0.sock

﹣ cancelling the ticket kills the check (4.740375ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-4199-0.sock

﹣ checks get a private HOME and none of your other env vars (0.112208ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-4199-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.0455ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-4199-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (3.299708ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.05725ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-4199-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (1.878958ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (0.451958ms)
✔ treeOf: a same-size edit in the index's second counts (675.110541ms)
✔ treeOf: a repo with no commits and no index (396.7995ms)
✔ importPath: relative to the importing file, never outside the repo (0.427208ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1127.448208ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (11.465083ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (895.525916ms)
✔ readInstructions reports each file's size (280.858167ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (10.001292ms)
✔ subagent calls keep their parent (1.578792ms)
✔ a run records the instruction files it loaded (1.277416ms)
✔ timeSplit: AC1 split (0.836667ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.112666ms)
✔ costByPhase: AC2 (0.210541ms)
✔ askGroups: AC3 (1.426625ms)
✔ filters: AC4 (0.291417ms)
✔ filters: AC5 (0.080292ms)
✔ oneLine: AC6 (0.152042ms)
✔ outcome: AC7 (0.157584ms)
✔ checkPasses: AC8 (0.109875ms)
✔ contextOf: AC9 (0.255375ms)
✔ buildTree: AC10 (0.126042ms)
✔ buildTree: AC12 (0.115834ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (3.506166ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (4.573208ms)
✔ requesting changes re-runs planning with the feedback, still read-only (1.884542ms)
✔ cancelling while a plan waits closes the plan (1.2315ms)
✔ planning returns structured output: the plan and a proposed check command (1.124583ms)
✔ approving saves the command as edited; the build is checked and passes (21.423ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (36.937834ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (53.60325ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (96.842458ms)
✔ cancelling a spec waiting for review (1.547834ms)
✔ a plan you sent back comes back to you, not to the plan check (3.71375ms)
✔ spec_review summary counts the spec's acceptance criteria (0.879083ms)
✔ a check command with \| keeps the Checks row to two cells (0.638708ms)
✔ pipes, backslashes and trailing backslashes keep two cells (0.102125ms)
✔ a multi-line check command stays on one line (0.061583ms)
✔ no command shows none; a plain command is unchanged (0.064375ms)
✔ the request: the issue's body, and only the comments of people with write access (2.659292ms)
✔ getIssue reads what gh returns, with each comment's role (0.993209ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (6.895834ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.523458ms)
✔ the lab's built-in forms have no example placeholders (0.203292ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.112375ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.100917ms)
✔ a restart: a running ticket's issue says stopped, not building (23.32975ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (22.744334ms)
✔ a restart: every status it cuts off is stopped on the issue (22.934375ms)
✔ a restart leaves the issues of tickets it doesn't move alone (23.108208ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (22.163792ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (103.701875ms)
✔ a restart tells no other feature: no status hook, no milestone (21.580375ms)
✔ unfence: GitHub's ```text fence comes off (0.790417ms)
✔ unfence: backticks inside stay (0.091333ms)
✔ unfence: anything but one whole block is left as is (0.093917ms)
✔ unfence: an empty block is empty (0.142375ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.549208ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.131625ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.196792ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.065708ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (223.900291ms)
✔ review.md: each round with its verdict and who reviewed (249.419583ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (10.134125ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (184.310792ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (49.236ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.167083ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (28.815458ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (28.077125ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (1999.8455ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1458.840084ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (631.957791ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (956.886208ms)
✔ a closed PR keeps its branch: the work is nowhere else (774.590959ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1258.068417ms)
✔ a merge conflict leaves your checkout as it was (719.097792ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (294.945333ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (925.562ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.696125ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1196.471417ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1367.272ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1459.002583ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1703.429959ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1362.854292ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1105.448042ms)
✔ CI still running, or no CI at all: the lab waits and never merges (749.494917ms)
✔ review comments: only people with write access, not bots, each comment once (1300.327666ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (974.572333ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (945.220042ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (857.632875ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1144.356458ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1506.01425ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (2455.272792ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1355.021583ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.281583ms)
✔ an open PR's CI is kept per check, with when it was read (757.954542ms)
✔ the detail has no changes and says why once the worktree is removed (427.912292ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (760.057292ms)
✔ a draft PR with green CI is not merged (733.318708ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.149125ms)
✔ the PR line: review, CI count and merging, each left out when unknown (754.004292ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (707.499625ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (5.0505ms)
✔ npm ci installs into the worktree; a missing tool says so (798.40475ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (267.367209ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (554.164292ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.134459ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.317542ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.141083ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.295292ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1001.689459ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.231167ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (446.425792ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.451292ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (511.058458ms)
ℹ tests 254
ℹ suites 0
ℹ pass 244
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 34398.5995
````

## Run 4

Command: `npx tsc && npm test`

End of the output:

````
 named sdlcopilot (0.664542ms)
✔ README: sections in order, badges, screenshots, no developer content (1.712625ms)
✔ the user guide covers every topic (64.634458ms)
✔ the upgrade note covers the rename (0.128125ms)
✔ design notes keep every step and lesson (0.239333ms)
✔ the UI redesign rules cover every shared requirement (0.229792ms)
✔ developer doc has layout, commands and screenshots (0.113666ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (36.28ms)
✔ parseChoice: tier/effort, checked (0.502833ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1221.387875ms)
✔ the budget: no new build starts once it is spent (1082.206958ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.4685ms)
✔ a Bash command with \| keeps four cells (41.117125ms)
✔ truncating at 300 characters can't leave a dangling escape (0.644625ms)
✔ answers with backslashes and pipes keep four cells (0.090333ms)
✔ plain commands render as before (0.243167ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (836.554958ms)
✔ only the artifacts are committed; the agent's code stays as it is (721.796042ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1233.08375ms)
✔ the server's commit runs no hooks, even ones the agent could write (533.585458ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (14.294875ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (92.890166ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (1.987375ms)
✔ no agreed command: the build finishes without checks (22.640542ms)
✔ failing checks go back to the agent, which fixes them in the same session (88.956625ms)
✔ only the last fix round escalates to the plan model (196.449625ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (233.35825ms)
✔ a timed-out check counts as failed (38.262333ms)
✔ cancelling while checks run stops them and cancels the ticket (1.419667ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (1225.174958ms)
✔ treeOf: a same-size edit in the index's own second still counts (racy git) (797.175792ms)
✔ treeOf: a same-size edit in the index's own second counts (racily clean) (588.971875ms)
✔ treeOf: leaves the agent's index alone (303.528375ms)
✔ treeOf: works without an index and always cleans up (162.336542ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (349.929667ms)
✔ a fix round that changes a file gets another round (488.979625ms)
✔ an unknown fingerprint (not a repo) never stops the rounds (15.942292ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (495.833666ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (9.599375ms)
✔ a retry that fails again returns to checks_failed with the new output (6.460709ms)
✔ retry is refused unless the checks failed (0.696959ms)
✔ cancelling a retry ends the ticket as cancelled (35.203583ms)
✔ checks_failed summary counts consecutive failures and detects the same error (1.285417ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (4.827333ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.150542ms)
﹣ a check runs in the worktree and reports exit code and output (0.059333ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-69139-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.049458ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-69139-0.sock

﹣ writes: worktree and check home yes, elsewhere no (1.745875ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-69139-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.616334ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-69139-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.085334ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-69139-0.sock

﹣ a check that runs too long is killed, with what it started (0.045375ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-69139-0.sock

﹣ cancelling the ticket kills the check (0.059333ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-69139-0.sock

﹣ checks get a private HOME and none of your other env vars (0.082ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-69139-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.046667ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-69139-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.246667ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.040333ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-69139-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (3.251416ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (1.72525ms)
✔ treeOf: a same-size edit in the index's second counts (810.885416ms)
✔ treeOf: a repo with no commits and no index (522.492ms)
✔ importPath: relative to the importing file, never outside the repo (0.425625ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1114.028792ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (5.643667ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (977.557833ms)
✔ readInstructions reports each file's size (456.448042ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (77.885375ms)
✔ subagent calls keep their parent (42.64625ms)
✔ a run records the instruction files it loaded (48.706208ms)
✔ timeSplit: AC1 split (0.799708ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.103667ms)
✔ costByPhase: AC2 (0.200209ms)
✔ askGroups: AC3 (0.587667ms)
✔ filters: AC4 (0.5425ms)
✔ filters: AC5 (0.110917ms)
✔ oneLine: AC6 (0.315375ms)
✔ outcome: AC7 (0.202042ms)
✔ checkPasses: AC8 (0.137208ms)
✔ contextOf: AC9 (0.30875ms)
✔ buildTree: AC10 (0.117792ms)
✔ buildTree: AC12 (0.154458ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (6.693875ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (5.999709ms)
✔ requesting changes re-runs planning with the feedback, still read-only (3.790583ms)
✔ cancelling while a plan waits closes the plan (1.40525ms)
✔ planning returns structured output: the plan and a proposed check command (1.135416ms)
✔ approving saves the command as edited; the build is checked and passes (82.667125ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (17.6945ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (142.1775ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (115.672792ms)
✔ cancelling a spec waiting for review (1.494334ms)
✔ a plan you sent back comes back to you, not to the plan check (4.310042ms)
✔ spec_review summary counts the spec's acceptance criteria (1.061084ms)
✔ a check command with \| keeps the Checks row to two cells (1.373875ms)
✔ pipes, backslashes and trailing backslashes keep two cells (0.145875ms)
✔ a multi-line check command stays on one line (0.090542ms)
✔ no command shows none; a plain command is unchanged (0.074291ms)
✔ the request: the issue's body, and only the comments of people with write access (0.709292ms)
✔ getIssue reads what gh returns, with each comment's role (0.404209ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (10.953958ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.962958ms)
✔ the lab's built-in forms have no example placeholders (0.370542ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.165542ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.122167ms)
✔ a restart: a running ticket's issue says stopped, not building (36.955ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (23.15975ms)
✔ a restart: every status it cuts off is stopped on the issue (23.386167ms)
✔ a restart leaves the issues of tickets it doesn't move alone (55.199166ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (64.730167ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (114.427542ms)
✔ a restart tells no other feature: no status hook, no milestone (22.91475ms)
✔ unfence: GitHub's ```text fence comes off (7.587708ms)
✔ unfence: backticks inside stay (0.4245ms)
✔ unfence: anything but one whole block is left as is (0.115208ms)
✔ unfence: an empty block is empty (0.063459ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.567792ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.127542ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.201583ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.349334ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (275.88075ms)
✔ review.md: each round with its verdict and who reviewed (440.089667ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (138.767917ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (217.65975ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (3.023541ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.131041ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (5.432292ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (18.484ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2346.097ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1705.017166ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (798.940209ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1039.5055ms)
✔ a closed PR keeps its branch: the work is nowhere else (814.551375ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1362.357833ms)
✔ a merge conflict leaves your checkout as it was (784.736917ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (331.35675ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1050.99525ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.543083ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1174.505417ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1361.942167ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1477.902ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1642.400291ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1307.72175ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1992.999ms)
✔ CI still running, or no CI at all: the lab waits and never merges (1977.446583ms)
✔ review comments: only people with write access, not bots, each comment once (3394.306458ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1920.902791ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1594.919333ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1471.244542ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1712.500042ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (2028.001625ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (3264.824292ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1698.173625ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.303ms)
✔ an open PR's CI is kept per check, with when it was read (900.14225ms)
✔ the detail has no changes and says why once the worktree is removed (557.859792ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (864.409083ms)
✔ a draft PR with green CI is not merged (793.153ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.155708ms)
✔ the PR line: review, CI count and merging, each left out when unknown (869.759125ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (831.82975ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (4.564917ms)
✔ npm ci installs into the worktree; a missing tool says so (913.410667ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (365.017792ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (605.732833ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (3.88575ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.381791ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.156708ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.3745ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1218.126208ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.253709ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (558.488375ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.459209ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (632.50625ms)
ℹ tests 254
ℹ suites 0
ℹ pass 244
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 45949.952542
````
