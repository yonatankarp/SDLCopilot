# Verification: Budgets: a separate build budget and a per-ticket cost cap

| # | Time | Round | Result | Exit | Duration |
|---|---|---|---|---|---|
| 1 | 2026-12-13 20:09:11 UTC | build | passed | 0 | 35.3s |
| 2 | 2026-12-13 20:14:40 UTC | build | passed | 0 | 34.7s |

## Run 1

Command: `npm run check && npm test`

End of the output:

````
tles a pending request and marks the ticket cancelled (1.103333ms)
✔ a run that throws is marked failed with the error (0.8355ms)
✔ an error result followed by the SDK's throw shows one error, not two (32.946458ms)
✔ resume passes the stored session id (1.482792ms)
✔ restart marks unfinished tickets and open requests as interrupted (0.98675ms)
✔ a resumed session's run cost is its own, not the session's running total (2.201667ms)
✔ view adds the owning feature's summary (0.727666ms)
✔ view uses coreSummary for core statuses (0.684958ms)
✔ summary is null when the owner has none or it throws (0.734333ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.397583ms)
✔ build runs use the build budget, other phases the run budget (109.488667ms)
✔ no cap: the full budget and no cost_cap (37.991875ms)
✔ a run under the cap gets what's left (33.116375ms)
✔ hitting the cut-down budget stops at the cap, not failed (32.711375ms)
✔ the full budget running out still fails (34.156ms)
✔ a lab-started run over the cap is held (37.168667ms)
✔ continueHeld runs it once with the full budget (64.273583ms)
✔ a reply drops the held run (68.261083ms)
✔ cancel at the cap (32.316041ms)
✔ a ticket at the cap doesn't hold a slot (33.076792ms)
✔ after a byYou run, a lab follow-up is held again (49.091083ms)
✔ checks still run while the review is held (46.917709ms)
✔ the board has six columns in order (0.601542ms)
✔ core done stays in Done without ship (0.083375ms)
✔ a step-01 database is migrated in place: old tickets become build phase (12.869208ms)
✔ a feature's own tables: its migrations run once each, in order, tracked per feature (2.686209ms)
✔ statusSince is when the current status began, and survives reopening the store (8.449625ms)
✔ statusSince falls back to createdAt when the status log has no rows (0.665708ms)
✔ spentSince sums only cost increases at or after ts (1.02975ms)
✔ feature and core stylesheets use tokens, not raw colours (0.995083ms)
✔ no decorative gradients or glows (6.3555ms)
✔ no emoji in the page chrome (2.427208ms)
✔ no remote assets (0.524583ms)
✔ ticket names: a readable slug of the title plus the end of the id, for the branch and the folder (296.73975ms)
✔ reviewDiff: the ticket's change, committed or not, new files included, the audit trail left out (1306.702375ms)
✔ relative links in Markdown point at existing files (78.848584ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (70.444625ms)
✔ package.json is named sdlcopilot (0.124417ms)
✔ README: sections in order, badges, screenshots, no developer content (0.552458ms)
✔ the user guide covers every topic (56.555583ms)
✔ the upgrade note covers the rename (0.122375ms)
✔ design notes keep every step and lesson (0.301291ms)
✔ the UI redesign rules cover every shared requirement (0.280166ms)
✔ developer doc has layout, commands and screenshots (0.133875ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (9.064083ms)
✔ parseChoice: tier/effort, checked (0.489791ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1122.209792ms)
✔ the budget: no new build starts once it is spent (1068.668833ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.524959ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (851.0355ms)
✔ only the artifacts are committed; the agent's code stays as it is (751.603542ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1301.553625ms)
✔ the server's commit runs no hooks, even ones the agent could write (466.591708ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.686959ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (174.492583ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (8.312167ms)
✔ no agreed command: the build finishes without checks (5.374291ms)
✔ failing checks go back to the agent, which fixes them in the same session (199.364791ms)
✔ only the last fix round escalates to the plan model (148.470083ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (216.86575ms)
✔ a timed-out check counts as failed (73.164875ms)
✔ cancelling while checks run stops them and cancels the ticket (2.708708ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (1196.433292ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (603.848208ms)
✔ a fix round that changes a file gets another round (598.337209ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (639.292791ms)
✔ checks_failed summary counts consecutive failures and detects the same error (0.98425ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (0.936625ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.168959ms)
﹣ a check runs in the worktree and reports exit code and output (0.059416ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-37685-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.048875ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-37685-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.042333ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-37685-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.0345ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-37685-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.042042ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-37685-0.sock

﹣ a check that runs too long is killed, with what it started (1.323416ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-37685-0.sock

﹣ cancelling the ticket kills the check (0.199542ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-37685-0.sock

﹣ checks get a private HOME and none of your other env vars (0.098291ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-37685-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.04775ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-37685-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.243875ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.039792ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-37685-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (2.39625ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (0.67ms)
✔ importPath: relative to the importing file, never outside the repo (0.41575ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1261.730667ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (9.406875ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (1140.832625ms)
✔ readInstructions reports each file's size (388.202334ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (6.112542ms)
✔ subagent calls keep their parent (1.448875ms)
✔ a run records the instruction files it loaded (1.6925ms)
✔ timeSplit: AC1 split (0.7955ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.107875ms)
✔ costByPhase: AC2 (0.192125ms)
✔ askGroups: AC3 (1.270416ms)
✔ filters: AC4 (0.350833ms)
✔ filters: AC5 (0.09225ms)
✔ oneLine: AC6 (0.161375ms)
✔ outcome: AC7 (0.167791ms)
✔ checkPasses: AC8 (0.12525ms)
✔ contextOf: AC9 (6.879292ms)
✔ buildTree: AC10 (19.198542ms)
✔ buildTree: AC12 (0.189583ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (5.264958ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (3.38325ms)
✔ requesting changes re-runs planning with the feedback, still read-only (2.323958ms)
✔ cancelling while a plan waits closes the plan (1.370792ms)
✔ planning returns structured output: the plan and a proposed check command (1.153333ms)
✔ approving saves the command as edited; the build is checked and passes (46.179875ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (131.443ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (52.790791ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (80.527083ms)
✔ cancelling a spec waiting for review (3.050458ms)
✔ a plan you sent back comes back to you, not to the plan check (7.395792ms)
✔ spec_review summary counts the spec's acceptance criteria (1.651458ms)
✔ approving over the cap runs the next phase (23.077ms)
✔ the request: the issue's body, and only the comments of people with write access (0.598084ms)
✔ getIssue reads what gh returns, with each comment's role (0.400042ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (58.305916ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.544083ms)
✔ the lab's built-in forms have no example placeholders (0.230542ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.13725ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.171167ms)
✔ unfence: GitHub's ```text fence comes off (1.303292ms)
✔ unfence: backticks inside stay (0.1065ms)
✔ unfence: anything but one whole block is left as is (0.083875ms)
✔ unfence: an empty block is empty (0.057333ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.539917ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.117916ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.194708ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.057417ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (375.349583ms)
✔ review.md: each round with its verdict and who reviewed (403.701416ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (16.998833ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (236.32975ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (3.193083ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.13075ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (150.413125ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (24.545291ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2433.663125ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1630.609292ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (875.724958ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1264.840708ms)
✔ a closed PR keeps its branch: the work is nowhere else (1004.620708ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1601.5845ms)
✔ a merge conflict leaves your checkout as it was (927.031458ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (409.641958ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1193.208542ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.556458ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1507.859625ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1786.124292ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (2020.802917ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (2252.896209ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1806.687792ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1334.989708ms)
✔ a PR run over the cap is held and doesn't count (966.671333ms)
✔ CI still running, or no CI at all: the lab waits and never merges (945.629667ms)
✔ review comments: only people with write access, not bots, each comment once (1710.294041ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1221.088708ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1017.615917ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1232.801667ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1344.040667ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.199709ms)
✔ the PR line: review, CI count and merging, each left out when unknown (986.227792ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (924.673041ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (7.085875ms)
✔ npm ci installs into the worktree; a missing tool says so (738.31875ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (282.9975ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (673.093708ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.135667ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.323084ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.151833ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.29175ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1391.522917ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.224583ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (604.218417ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.663834ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (624.954459ms)
ℹ tests 211
ℹ suites 0
ℹ pass 201
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 34676.416459
````

## Run 2

Command: `npm run check && npm test`

End of the output:

````
er guide covers every topic (52.400542ms)
✔ the upgrade note covers the rename (0.12025ms)
✔ design notes keep every step and lesson (0.215542ms)
✔ the UI redesign rules cover every shared requirement (0.222208ms)
✔ developer doc has layout, commands and screenshots (0.128166ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (7.823708ms)
✔ parseChoice: tier/effort, checked (0.492042ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1183.66575ms)
✔ the budget: no new build starts once it is spent (1001.931334ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.67275ms)
✔ a Bash command with \| keeps four cells (2.500875ms)
✔ truncating at 300 characters can't leave a dangling escape (0.096875ms)
✔ answers with backslashes and pipes keep four cells (0.072958ms)
✔ plain commands render as before (0.063417ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (845.712792ms)
✔ only the artifacts are committed; the agent's code stays as it is (713.66325ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1046.462708ms)
✔ the server's commit runs no hooks, even ones the agent could write (349.539166ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.681333ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (27.552708ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (1.777292ms)
✔ no agreed command: the build finishes without checks (3.2745ms)
✔ failing checks go back to the agent, which fixes them in the same session (40.925625ms)
✔ only the last fix round escalates to the plan model (11.785ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (19.109917ms)
✔ a timed-out check counts as failed (7.005458ms)
✔ cancelling while checks run stops them and cancels the ticket (1.448708ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (1017.235167ms)
✔ treeOf: a same-size edit in the index's own second still counts (racy git) (786.926959ms)
✔ treeOf: a same-size edit in the index's own second counts (racily clean) (567.479125ms)
✔ treeOf: leaves the agent's index alone (294.739458ms)
✔ treeOf: works without an index and always cleans up (140.954875ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (281.835375ms)
✔ a fix round that changes a file gets another round (356.270834ms)
✔ an unknown fingerprint (not a repo) never stops the rounds (13.13125ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (418.041792ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (5.809458ms)
✔ a retry that fails again returns to checks_failed with the new output (5.389334ms)
✔ retry is refused unless the checks failed (0.884542ms)
✔ cancelling a retry ends the ticket as cancelled (35.99275ms)
✔ checks_failed summary counts consecutive failures and detects the same error (1.118667ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (0.817292ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.105166ms)
﹣ a check runs in the worktree and reports exit code and output (0.046917ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11014-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.041083ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11014-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.775291ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11014-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.0955ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11014-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.079167ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11014-0.sock

﹣ a check that runs too long is killed, with what it started (0.081542ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11014-0.sock

﹣ cancelling the ticket kills the check (0.12125ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11014-0.sock

﹣ checks get a private HOME and none of your other env vars (0.1025ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11014-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.0665ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11014-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.332875ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.06375ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11014-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (1.974167ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (0.526166ms)
✔ treeOf: a same-size edit in the index's second counts (595.6015ms)
✔ treeOf: a repo with no commits and no index (388.92425ms)
✔ importPath: relative to the importing file, never outside the repo (0.429042ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1028.014541ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (6.604042ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (905.750292ms)
✔ readInstructions reports each file's size (288.4455ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (4.289584ms)
✔ subagent calls keep their parent (1.431125ms)
✔ a run records the instruction files it loaded (1.253334ms)
✔ timeSplit: AC1 split (0.880917ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.117208ms)
✔ costByPhase: AC2 (0.203417ms)
✔ askGroups: AC3 (0.671333ms)
✔ filters: AC4 (1.829291ms)
✔ filters: AC5 (0.097375ms)
✔ oneLine: AC6 (0.572417ms)
✔ outcome: AC7 (0.243333ms)
✔ checkPasses: AC8 (0.143458ms)
✔ contextOf: AC9 (0.298541ms)
✔ buildTree: AC10 (0.133ms)
✔ buildTree: AC12 (0.137333ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (6.068834ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (5.390417ms)
✔ requesting changes re-runs planning with the feedback, still read-only (4.273291ms)
✔ cancelling while a plan waits closes the plan (2.820959ms)
✔ planning returns structured output: the plan and a proposed check command (3.305916ms)
✔ approving saves the command as edited; the build is checked and passes (22.784375ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (30.312834ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (11.738083ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (46.454042ms)
✔ cancelling a spec waiting for review (1.422917ms)
✔ a plan you sent back comes back to you, not to the plan check (2.666084ms)
✔ spec_review summary counts the spec's acceptance criteria (0.698208ms)
✔ approving over the cap runs the next phase (22.918875ms)
✔ a check command with \| keeps the Checks row to two cells (0.612417ms)
✔ pipes, backslashes and trailing backslashes keep two cells (0.111709ms)
✔ a multi-line check command stays on one line (0.058083ms)
✔ no command shows none; a plain command is unchanged (0.058083ms)
✔ the request: the issue's body, and only the comments of people with write access (0.720209ms)
✔ getIssue reads what gh returns, with each comment's role (0.409667ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (15.033833ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (4.688167ms)
✔ the lab's built-in forms have no example placeholders (0.239042ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.13325ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.11525ms)
✔ a restart: a running ticket's issue says stopped, not building (24.064042ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (22.144292ms)
✔ a restart: every status it cuts off is stopped on the issue (21.683291ms)
✔ a restart leaves the issues of tickets it doesn't move alone (24.154459ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (21.491875ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (103.540333ms)
✔ a restart tells no other feature: no status hook, no milestone (22.2585ms)
✔ unfence: GitHub's ```text fence comes off (0.54375ms)
✔ unfence: backticks inside stay (0.076792ms)
✔ unfence: anything but one whole block is left as is (0.066916ms)
✔ unfence: an empty block is empty (0.049125ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.674292ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.143583ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.188292ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.063667ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (206.826333ms)
✔ review.md: each round with its verdict and who reviewed (271.48175ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (16.160042ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (133.406792ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (10.176042ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.140167ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (2.96175ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (12.78375ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2030.501375ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1397.61625ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (603.972667ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (929.35875ms)
✔ a closed PR keeps its branch: the work is nowhere else (752.525792ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1172.188667ms)
✔ a merge conflict leaves your checkout as it was (687.204334ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (288.441333ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (910.026458ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.679167ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1133.754292ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1394.941875ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1418.977333ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1628.174708ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1330.417542ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1037.239125ms)
✔ a PR run over the cap is held and doesn't count (716.764667ms)
✔ CI still running, or no CI at all: the lab waits and never merges (704.765125ms)
✔ review comments: only people with write access, not bots, each comment once (1240.331541ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (898.80475ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (893.196375ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (851.398375ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1101.176917ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1545.084792ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (2387.115958ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1342.133958ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.286042ms)
✔ an open PR's CI is kept per check, with when it was read (717.413083ms)
✔ the detail has no changes and says why once the worktree is removed (431.447917ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (748.121916ms)
✔ a draft PR with green CI is not merged (710.105958ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.165875ms)
✔ the PR line: review, CI count and merging, each left out when unknown (751.786792ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (709.247375ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.786292ms)
✔ npm ci installs into the worktree; a missing tool says so (758.890791ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (286.085375ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (589.101042ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.1475ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.303041ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.163042ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.326833ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1190.4095ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.232458ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (480.733625ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.450833ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (513.644ms)
ℹ tests 265
ℹ suites 0
ℹ pass 255
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 34238.653166
````
