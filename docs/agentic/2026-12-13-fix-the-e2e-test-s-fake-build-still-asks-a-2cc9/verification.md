# Verification: Fix: The e2e test's fake build still asks a question, which a real build can't

| # | Time | Round | Result | Exit | Duration |
|---|---|---|---|---|---|
| 1 | 2026-12-13 13:05:00 UTC | build | passed | 0 | 55.0s |
| 2 | 2026-12-13 13:12:58 UTC | build | passed | 0 | 59.2s |

## Run 1

Command: `npx tsc && npm test`

End of the output:

````
)
✔ decide: anything under .git asks, because it controls what git runs (0.556333ms)
✔ isSafeNetwork: fetch from origin, read the PR's CI; one command, nothing riding along (0.457792ms)
✔ runs up to maxParallel tickets at once; finishing one starts the next (274.104916ms)
✔ a run waiting for your answer frees its slot (45.733167ms)
✔ cancel stops only its own ticket (39.859417ms)
✔ the agent's Bash: sandboxed in the build, test files read-only in a fix run, none in the plan (163.636708ms)
✔ a sandboxed command the SDK's own check flagged (a sed with `\]`) runs without asking; one that leaves the sandbox asks (2.411583ms)
✔ Bash waits for approval, then the run completes and is stored (4.313375ms)
✔ AskUserQuestion answers are keyed by the question text (1.476459ms)
✔ cancel settles a pending request and marks the ticket cancelled (81.853083ms)
✔ a run that throws is marked failed with the error (31.475584ms)
✔ an error result followed by the SDK's throw shows one error, not two (3.251625ms)
✔ resume passes the stored session id (40.769333ms)
✔ restart marks unfinished tickets and open requests as interrupted (23.025958ms)
✔ a resumed session's run cost is its own, not the session's running total (4.092958ms)
✔ view adds the owning feature's summary (0.687416ms)
✔ view uses coreSummary for core statuses (0.60125ms)
✔ summary is null when the owner has none or it throws (0.684917ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.382375ms)
✔ the board has six columns in order (0.599667ms)
✔ core done stays in Done without ship (0.07675ms)
✔ a step-01 database is migrated in place: old tickets become build phase (86.912792ms)
✔ a feature's own tables: its migrations run once each, in order, tracked per feature (1.2625ms)
✔ statusSince is when the current status began, and survives reopening the store (11.766292ms)
✔ statusSince falls back to createdAt when the status log has no rows (0.545667ms)
✔ spentSince sums only cost increases at or after ts (1.498083ms)
✔ feature and core stylesheets use tokens, not raw colours (2.799125ms)
✔ no decorative gradients or glows (0.651958ms)
✔ no emoji in the page chrome (2.034084ms)
✔ no remote assets (0.56175ms)
✔ ticket names: a readable slug of the title plus the end of the id, for the branch and the folder (443.892834ms)
✔ reviewDiff: the ticket's change, committed or not, new files included, the audit trail left out (1281.063458ms)
✔ relative links in Markdown point at existing files (213.715917ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (84.628583ms)
✔ package.json is named sdlcopilot (0.132542ms)
✔ README: sections in order, badges, screenshots, no developer content (0.585417ms)
✔ the user guide covers every topic (63.251833ms)
✔ the upgrade note covers the rename (0.156959ms)
✔ design notes keep every step and lesson (0.31125ms)
✔ the UI redesign rules cover every shared requirement (0.230875ms)
✔ developer doc has layout, commands and screenshots (0.121708ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (25.368792ms)
✔ parseChoice: tier/effort, checked (0.51025ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1340.147208ms)
✔ the budget: no new build starts once it is spent (1505.586541ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.726375ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (728.905375ms)
✔ only the artifacts are committed; the agent's code stays as it is (762.020709ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1346.569042ms)
✔ the server's commit runs no hooks, even ones the agent could write (776.411917ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.716125ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (296.625917ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (1.902417ms)
✔ no agreed command: the build finishes without checks (3.122459ms)
✔ failing checks go back to the agent, which fixes them in the same session (268.896834ms)
✔ only the last fix round escalates to the plan model (151.105291ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (306.744375ms)
✔ a timed-out check counts as failed (92.32675ms)
✔ cancelling while checks run stops them and cancels the ticket (1.570792ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (1333.081792ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (792.402459ms)
✔ a fix round that changes a file gets another round (800.17225ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (944.6165ms)
✔ checks_failed summary counts consecutive failures and detects the same error (2.564542ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (2.377459ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.120792ms)
﹣ a check runs in the worktree and reports exit code and output (0.048208ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-33223-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.039709ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-33223-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.039125ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-33223-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.033625ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-33223-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.046167ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-33223-0.sock

﹣ a check that runs too long is killed, with what it started (0.03375ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-33223-0.sock

﹣ cancelling the ticket kills the check (0.04675ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-33223-0.sock

﹣ checks get a private HOME and none of your other env vars (0.0705ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-33223-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.041166ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-33223-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.226166ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.037292ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-33223-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (5.345375ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (3.831417ms)
✔ importPath: relative to the importing file, never outside the repo (0.844542ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1081.572083ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (9.26575ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (1203.588625ms)
✔ readInstructions reports each file's size (394.4645ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (20.392333ms)
✔ subagent calls keep their parent (1.941667ms)
✔ a run records the instruction files it loaded (1.340708ms)
✔ timeSplit: AC1 split (0.808875ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.106625ms)
✔ costByPhase: AC2 (0.195292ms)
✔ askGroups: AC3 (17.267083ms)
✔ filters: AC4 (0.339542ms)
✔ filters: AC5 (1.724292ms)
✔ oneLine: AC6 (0.232209ms)
✔ outcome: AC7 (1.160292ms)
✔ checkPasses: AC8 (0.137042ms)
✔ contextOf: AC9 (0.307459ms)
✔ buildTree: AC10 (0.122958ms)
✔ buildTree: AC12 (0.126917ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (6.784916ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (2.788875ms)
✔ requesting changes re-runs planning with the feedback, still read-only (12.663667ms)
✔ cancelling while a plan waits closes the plan (14.414083ms)
✔ planning returns structured output: the plan and a proposed check command (3.880209ms)
✔ approving saves the command as edited; the build is checked and passes (206.677125ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (132.734416ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (120.1825ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (263.783167ms)
✔ cancelling a spec waiting for review (22.958292ms)
✔ a plan you sent back comes back to you, not to the plan check (7.589083ms)
✔ spec_review summary counts the spec's acceptance criteria (2.185916ms)
✔ the request: the issue's body, and only the comments of people with write access (0.649458ms)
✔ getIssue reads what gh returns, with each comment's role (0.407791ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (223.786875ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (4.197375ms)
✔ the lab's built-in forms have no example placeholders (0.339958ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.23975ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.135666ms)
✔ unfence: GitHub's ```text fence comes off (0.682083ms)
✔ unfence: backticks inside stay (0.0825ms)
✔ unfence: anything but one whole block is left as is (0.074666ms)
✔ unfence: an empty block is empty (0.61425ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (15.000875ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.181667ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.266416ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.491166ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (414.844875ms)
✔ review.md: each round with its verdict and who reviewed (523.325959ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (234.354458ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (270.754667ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (3.245125ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.138625ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (59.97325ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (143.839125ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2897.825333ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (2364.732167ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (1371.45825ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (2328.709334ms)
✔ a closed PR keeps its branch: the work is nowhere else (1961.079625ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (2958.921084ms)
✔ a merge conflict leaves your checkout as it was (1381.56425ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (626.991ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1727.216166ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.613042ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (2303.4435ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (2764.118708ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (2737.312ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (3346.100667ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (2592.549583ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (2094.135ms)
✔ CI still running, or no CI at all: the lab waits and never merges (1507.767375ms)
✔ review comments: only people with write access, not bots, each comment once (2505.411375ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1927.808292ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1695.180958ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1748.845167ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (2311.6245ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.171625ms)
✔ the PR line: review, CI count and merging, each left out when unknown (1500.582375ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (1549.257333ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (32.452416ms)
✔ npm ci installs into the worktree; a missing tool says so (2602.369ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (414.980291ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (786.733959ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (2.932625ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (1.86225ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.226834ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (1.071208ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1721.873292ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.306208ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (898.306666ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.451042ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (789.316875ms)
ℹ tests 194
ℹ suites 0
ℹ pass 184
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 52105.372708
````

## Run 2

Command: `npx tsc && npm test`

End of the output:

````
ssion id (3.629542ms)
✔ restart marks unfinished tickets and open requests as interrupted (3.037791ms)
✔ a resumed session's run cost is its own, not the session's running total (1.903708ms)
✔ view adds the owning feature's summary (0.675042ms)
✔ view uses coreSummary for core statuses (0.665583ms)
✔ summary is null when the owner has none or it throws (1.262458ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.409125ms)
✔ the board has six columns in order (0.59725ms)
✔ core done stays in Done without ship (0.078ms)
✔ a step-01 database is migrated in place: old tickets become build phase (7.854917ms)
✔ a feature's own tables: its migrations run once each, in order, tracked per feature (0.801917ms)
✔ statusSince is when the current status began, and survives reopening the store (3.026291ms)
✔ statusSince falls back to createdAt when the status log has no rows (0.530833ms)
✔ spentSince sums only cost increases at or after ts (0.6625ms)
✔ sections split on ## headings, keeping the text before the first (0.71525ms)
✔ criteria reads the common shapes and joins continuation lines (0.206833ms)
✔ blocks keeps everything that isn't a parsed criterion, in place (0.125292ms)
✔ a section with no criterion ids is all other text, so the screen can show it as written (0.107084ms)
✔ feature and core stylesheets use tokens, not raw colours (2.206416ms)
✔ no decorative gradients or glows (0.573541ms)
✔ no emoji in the page chrome (3.058708ms)
✔ no remote assets (17.05175ms)
✔ ticket names: a readable slug of the title plus the end of the id, for the branch and the folder (511.383042ms)
✔ reviewDiff: the ticket's change, committed or not, new files included, the audit trail left out (1220.05275ms)
✔ relative links in Markdown point at existing files (346.717792ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (79.773375ms)
✔ package.json is named sdlcopilot (0.120542ms)
✔ README: sections in order, badges, screenshots, no developer content (0.522334ms)
✔ the user guide covers every topic (96.174875ms)
✔ the upgrade note covers the rename (9.351416ms)
✔ design notes keep every step and lesson (0.365ms)
✔ the UI redesign rules cover every shared requirement (0.290333ms)
✔ developer doc has layout, commands and screenshots (0.129209ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (10.51675ms)
✔ parseChoice: tier/effort, checked (0.519291ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1160.051458ms)
✔ the budget: no new build starts once it is spent (1009.840917ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.513791ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (773.998333ms)
✔ only the artifacts are committed; the agent's code stays as it is (624.646625ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1108.930458ms)
✔ the server's commit runs no hooks, even ones the agent could write (594.1475ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.702625ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (268.479167ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (1.907583ms)
✔ no agreed command: the build finishes without checks (3.000958ms)
✔ failing checks go back to the agent, which fixes them in the same session (397.340958ms)
✔ only the last fix round escalates to the plan model (88.169833ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (359.188042ms)
✔ a timed-out check counts as failed (168.893666ms)
✔ cancelling while checks run stops them and cancels the ticket (1.505ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (1088.229667ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (637.169125ms)
✔ a fix round that changes a file gets another round (740.285042ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (755.488667ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (59.5685ms)
✔ a retry that fails again returns to checks_failed with the new output (69.104083ms)
✔ retry is refused unless the checks failed (0.973917ms)
✔ cancelling a retry ends the ticket as cancelled (56.591041ms)
✔ checks_failed summary counts consecutive failures and detects the same error (4.110584ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (0.943333ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.116375ms)
﹣ a check runs in the worktree and reports exit code and output (0.049667ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-20383-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.042375ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-20383-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.038125ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-20383-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.034958ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-20383-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.050292ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-20383-0.sock

﹣ a check that runs too long is killed, with what it started (0.034416ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-20383-0.sock

﹣ cancelling the ticket kills the check (0.050916ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-20383-0.sock

﹣ checks get a private HOME and none of your other env vars (0.072375ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-20383-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.045125ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-20383-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.227667ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.03975ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-20383-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (1.257875ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (1.825708ms)
✔ importPath: relative to the importing file, never outside the repo (0.419875ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1300.676917ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (32.970792ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (881.430375ms)
✔ readInstructions reports each file's size (382.134583ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (4.31275ms)
✔ subagent calls keep their parent (56.566ms)
✔ a run records the instruction files it loaded (51.870167ms)
✔ timeSplit: AC1 split (2.030792ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.130709ms)
✔ costByPhase: AC2 (0.250458ms)
✔ askGroups: AC3 (1.274125ms)
✔ filters: AC4 (0.645791ms)
✔ filters: AC5 (0.120958ms)
✔ oneLine: AC6 (0.198708ms)
✔ outcome: AC7 (0.193833ms)
✔ checkPasses: AC8 (0.127ms)
✔ contextOf: AC9 (0.863708ms)
✔ buildTree: AC10 (0.35375ms)
✔ buildTree: AC12 (0.316875ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (8.83725ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (3.553334ms)
✔ requesting changes re-runs planning with the feedback, still read-only (2.062583ms)
✔ cancelling while a plan waits closes the plan (9.012042ms)
✔ planning returns structured output: the plan and a proposed check command (1.469625ms)
✔ approving saves the command as edited; the build is checked and passes (208.220542ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (82.713ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (124.23375ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (126.700166ms)
✔ cancelling a spec waiting for review (3.35825ms)
✔ a plan you sent back comes back to you, not to the plan check (4.173833ms)
✔ spec_review summary counts the spec's acceptance criteria (1.894584ms)
✔ the request: the issue's body, and only the comments of people with write access (1.05775ms)
✔ getIssue reads what gh returns, with each comment's role (0.911083ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (177.913625ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.601041ms)
✔ the lab's built-in forms have no example placeholders (0.23025ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.145584ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.133875ms)
✔ unfence: GitHub's ```text fence comes off (0.559916ms)
✔ unfence: backticks inside stay (0.076416ms)
✔ unfence: anything but one whole block is left as is (0.086875ms)
✔ unfence: an empty block is empty (0.049958ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (2.930959ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.147333ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.229291ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.065292ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (452.46275ms)
✔ review.md: each round with its verdict and who reviewed (684.252042ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (186.92425ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (300.78725ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (7.565583ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.146125ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (2.401917ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (124.440625ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2636.64425ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (2341.802208ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (1362.631541ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (2355.665875ms)
✔ a closed PR keeps its branch: the work is nowhere else (1546.677167ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (2520.486292ms)
✔ a merge conflict leaves your checkout as it was (1636.296666ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (578.41ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (2089.168958ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.983417ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (3172.479542ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (2664.21775ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (2801.081875ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (3131.360667ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (2481.342ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (2027.21225ms)
✔ CI still running, or no CI at all: the lab waits and never merges (1367.610917ms)
✔ review comments: only people with write access, not bots, each comment once (2439.425667ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1821.610834ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1742.151875ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1571.072125ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (2236.714166ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.27175ms)
✔ an open PR's CI is kept per check, with when it was read (1498.933042ms)
✔ the detail has no changes and says why once the worktree is removed (832.277958ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (1726.080416ms)
✔ a draft PR with green CI is not merged (1648.393667ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.229958ms)
✔ the PR line: review, CI count and merging, each left out when unknown (1673.808333ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (1585.541666ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (40.35275ms)
✔ npm ci installs into the worktree; a missing tool says so (1736.611584ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (406.616291ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (645.327458ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.202667ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.349875ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.152875ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.299875ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1458.350458ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.288541ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (656.858541ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (2.045167ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (824.35725ms)
ℹ tests 207
ℹ suites 0
ℹ pass 197
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 56141.272167
````
