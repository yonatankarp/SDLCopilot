# Verification: Add an open-source LICENSE and a license badge

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-14 11:24:08 UTC | full check | build | passed | 0 | 33.6s |

## Run 1

Command: `npx tsc && npm test`

End of the output:

````
cause it controls what git runs (0.509208ms)
✔ isSafeNetwork: fetch from origin, read the PR's CI; one command, nothing riding along (0.451583ms)
✔ runs up to maxParallel tickets at once; finishing one starts the next (102.139375ms)
✔ a run waiting for your answer frees its slot (27.454291ms)
✔ cancel stops only its own ticket (71.073667ms)
✔ the agent's Bash: sandboxed in the build, test files read-only in a fix run, none in the plan (160.730333ms)
✔ a sandboxed command the SDK's own check flagged (a sed with `\]`) runs without asking; one that leaves the sandbox asks (5.892958ms)
✔ Bash waits for approval, then the run completes and is stored (4.160167ms)
✔ AskUserQuestion answers are keyed by the question text (1.414ms)
✔ cancel settles a pending request and marks the ticket cancelled (1.115ms)
✔ a run that throws is marked failed with the error (0.888209ms)
✔ an error result followed by the SDK's throw shows one error, not two (23.678375ms)
✔ resume passes the stored session id (5.12925ms)
✔ restart marks unfinished tickets and open requests as interrupted (0.998541ms)
✔ a resumed session's run cost is its own, not the session's running total (6.662958ms)
✔ view adds the owning feature's summary (0.733166ms)
✔ view uses coreSummary for core statuses (12.065ms)
✔ summary is null when the owner has none or it throws (0.812417ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.4045ms)
✔ the board has six columns in order (1.776084ms)
✔ core done stays in Done without ship (0.086875ms)
✔ a step-01 database is migrated in place: old tickets become build phase (45.694208ms)
✔ a feature's own tables: its migrations run once each, in order, tracked per feature (0.974459ms)
✔ statusSince is when the current status began, and survives reopening the store (16.4665ms)
✔ statusSince falls back to createdAt when the status log has no rows (1.404958ms)
✔ spentSince sums only cost increases at or after ts (1.442375ms)
✔ feature and core stylesheets use tokens, not raw colours (6.126041ms)
✔ no decorative gradients or glows (1.559ms)
✔ no emoji in the page chrome (15.269583ms)
✔ no remote assets (0.831666ms)
✔ ticket names: a readable slug of the title plus the end of the id, for the branch and the folder (393.40625ms)
✔ reviewDiff: the ticket's change, committed or not, new files included, the audit trail left out (1267.360166ms)
✔ relative links in Markdown point at existing files (129.501833ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (72.054708ms)
✔ package.json is named sdlcopilot (0.45675ms)
✔ LICENSE is MIT and package metadata declares it (0.485083ms)
✔ README: sections in order, badges, screenshots, no developer content (1.127208ms)
✔ the user guide covers every topic (67.232125ms)
✔ the upgrade note covers the rename (0.568375ms)
✔ design notes keep every step and lesson (0.612042ms)
✔ the UI redesign rules cover every shared requirement (12.801125ms)
✔ developer doc has layout, commands and screenshots (1.041542ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (10.584917ms)
✔ parseChoice: tier/effort, checked (0.504959ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1221.924792ms)
✔ the budget: no new build starts once it is spent (956.78425ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.483ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (746.942916ms)
✔ only the artifacts are committed; the agent's code stays as it is (734.254ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1182.275ms)
✔ the server's commit runs no hooks, even ones the agent could write (797.626875ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.679792ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (168.419042ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (7.408208ms)
✔ no agreed command: the build finishes without checks (3.049167ms)
✔ failing checks go back to the agent, which fixes them in the same session (140.067041ms)
✔ only the last fix round escalates to the plan model (98.450375ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (218.558959ms)
✔ a timed-out check counts as failed (58.661875ms)
✔ cancelling while checks run stops them and cancels the ticket (1.76475ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (968.21375ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (528.042875ms)
✔ a fix round that changes a file gets another round (749.548416ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (1034.746791ms)
✔ checks_failed summary counts consecutive failures and detects the same error (1.029708ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (0.860209ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.111959ms)
﹣ a check runs in the worktree and reports exit code and output (0.053083ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-70701-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.043333ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-70701-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.038167ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-70701-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.036875ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-70701-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.040958ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-70701-0.sock

﹣ a check that runs too long is killed, with what it started (0.034291ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-70701-0.sock

﹣ cancelling the ticket kills the check (0.049583ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-70701-0.sock

﹣ checks get a private HOME and none of your other env vars (0.083125ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-70701-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.0425ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-70701-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.2115ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.041292ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-70701-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (1.291375ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (10.2625ms)
✔ importPath: relative to the importing file, never outside the repo (0.477875ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1081.920958ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (9.085583ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (940.231791ms)
✔ readInstructions reports each file's size (465.28275ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (5.163208ms)
✔ subagent calls keep their parent (86.677208ms)
✔ a run records the instruction files it loaded (27.613167ms)
✔ timeSplit: AC1 split (12.774917ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (2.905583ms)
✔ costByPhase: AC2 (0.251459ms)
✔ askGroups: AC3 (6.006375ms)
✔ filters: AC4 (0.355125ms)
✔ filters: AC5 (0.090792ms)
✔ oneLine: AC6 (0.180875ms)
✔ outcome: AC7 (1.951541ms)
✔ checkPasses: AC8 (0.144375ms)
✔ contextOf: AC9 (13.108084ms)
✔ buildTree: AC10 (0.177833ms)
✔ buildTree: AC12 (1.267167ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (3.535667ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (15.855125ms)
✔ requesting changes re-runs planning with the feedback, still read-only (23.559041ms)
✔ cancelling while a plan waits closes the plan (1.389125ms)
✔ planning returns structured output: the plan and a proposed check command (1.15925ms)
✔ approving saves the command as edited; the build is checked and passes (94.396958ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (18.639708ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (38.832375ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (86.44825ms)
✔ cancelling a spec waiting for review (1.372584ms)
✔ a plan you sent back comes back to you, not to the plan check (4.827083ms)
✔ spec_review summary counts the spec's acceptance criteria (2.53425ms)
✔ the request: the issue's body, and only the comments of people with write access (0.627125ms)
✔ getIssue reads what gh returns, with each comment's role (10.563083ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (35.048208ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.601333ms)
✔ the lab's built-in forms have no example placeholders (0.2215ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.13175ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.117666ms)
✔ unfence: GitHub's ```text fence comes off (0.538625ms)
✔ unfence: backticks inside stay (0.070584ms)
✔ unfence: anything but one whole block is left as is (0.071958ms)
✔ unfence: an empty block is empty (0.054041ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (25.050667ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (1.983667ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.28575ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.085125ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (275.688666ms)
✔ review.md: each round with its verdict and who reviewed (428.266458ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (24.982958ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (184.303917ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (23.64175ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.206667ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (14.074917ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (64.371333ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2712.581625ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1434.576834ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (730.9955ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1113.689541ms)
✔ a closed PR keeps its branch: the work is nowhere else (938.399375ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1606.263709ms)
✔ a merge conflict leaves your checkout as it was (906.883542ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (359.008166ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1150.5095ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.597291ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1403.876167ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1681.952334ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1790.654333ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (2057.433083ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1636.107917ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1317.342792ms)
✔ CI still running, or no CI at all: the lab waits and never merges (913.309708ms)
✔ review comments: only people with write access, not bots, each comment once (1558.298417ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1090.69825ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1081.412458ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1069.734917ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1377.92525ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.211708ms)
✔ the PR line: review, CI count and merging, each left out when unknown (967.830834ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (886.893084ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (7.887125ms)
✔ npm ci installs into the worktree; a missing tool says so (1194.116708ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (299.227458ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (720.838625ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.608375ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.346291ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.149583ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.330625ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1396.60525ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.289166ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (906.652667ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.52375ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (510.899833ms)
ℹ tests 195
ℹ suites 0
ℹ pass 185
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 32039.325292
````
