# Verification: Budgets: a separate build budget and a per-ticket cost cap

| # | Time | Round | Result | Exit | Duration |
|---|---|---|---|---|---|
| 1 | 2026-12-13 20:09:11 UTC | build | passed | 0 | 35.3s |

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
