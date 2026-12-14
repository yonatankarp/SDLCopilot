# Verification: Fix: An issue's `agent:` label lags after a server restart

| # | Time | Round | Result | Exit | Duration |
|---|---|---|---|---|---|
| 1 | 2026-12-13 13:07:23 UTC | build | passed | 0 | 52.7s |

## Run 1

Command: `npm run check && npm test && ! grep -rn "skips setStatus" src`

End of the output:

````
t leaves the sandbox asks (2.304291ms)
✔ Bash waits for approval, then the run completes and is stored (4.197584ms)
✔ AskUserQuestion answers are keyed by the question text (77.207708ms)
✔ cancel settles a pending request and marks the ticket cancelled (1.404167ms)
✔ a run that throws is marked failed with the error (62.624125ms)
✔ an error result followed by the SDK's throw shows one error, not two (47.051167ms)
✔ resume passes the stored session id (1.573875ms)
✔ restart marks unfinished tickets and open requests as interrupted (1.049375ms)
✔ a resumed session's run cost is its own, not the session's running total (125.74875ms)
✔ view adds the owning feature's summary (0.758833ms)
✔ view uses coreSummary for core statuses (0.603916ms)
✔ summary is null when the owner has none or it throws (0.703958ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.392917ms)
✔ the board has six columns in order (0.64325ms)
✔ core done stays in Done without ship (0.078625ms)
✔ a step-01 database is migrated in place: old tickets become build phase (18.474792ms)
✔ a feature's own tables: its migrations run once each, in order, tracked per feature (1.012791ms)
✔ statusSince is when the current status began, and survives reopening the store (4.818625ms)
✔ statusSince falls back to createdAt when the status log has no rows (0.748792ms)
✔ spentSince sums only cost increases at or after ts (0.935167ms)
✔ feature and core stylesheets use tokens, not raw colours (1.119666ms)
✔ no decorative gradients or glows (0.505042ms)
✔ no emoji in the page chrome (5.790458ms)
✔ no remote assets (0.856708ms)
✔ ticket names: a readable slug of the title plus the end of the id, for the branch and the folder (661.285292ms)
✔ reviewDiff: the ticket's change, committed or not, new files included, the audit trail left out (1179.47725ms)
✔ relative links in Markdown point at existing files (229.48075ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (153.303083ms)
✔ package.json is named sdlcopilot (0.1425ms)
✔ README: sections in order, badges, screenshots, no developer content (0.57ms)
✔ the user guide covers every topic (168.747667ms)
✔ the upgrade note covers the rename (0.152417ms)
✔ design notes keep every step and lesson (0.276167ms)
✔ the UI redesign rules cover every shared requirement (0.237334ms)
✔ developer doc has layout, commands and screenshots (0.124333ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (8.01525ms)
✔ parseChoice: tier/effort, checked (0.508917ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1486.360542ms)
✔ the budget: no new build starts once it is spent (1407.741167ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.496042ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (799.627041ms)
✔ only the artifacts are committed; the agent's code stays as it is (755.867292ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (1231.895333ms)
✔ the server's commit runs no hooks, even ones the agent could write (658.490708ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.694708ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (175.100875ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (2.154ms)
✔ no agreed command: the build finishes without checks (3.097875ms)
✔ failing checks go back to the agent, which fixes them in the same session (300.464916ms)
✔ only the last fix round escalates to the plan model (153.67475ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (412.384833ms)
✔ a timed-out check counts as failed (107.306541ms)
✔ cancelling while checks run stops them and cancels the ticket (2.672666ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (1248.24825ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (725.68225ms)
✔ a fix round that changes a file gets another round (752.393125ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (894.129375ms)
✔ checks_failed summary counts consecutive failures and detects the same error (1.063708ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (1.203417ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.151875ms)
﹣ a check runs in the worktree and reports exit code and output (0.774667ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-64565-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.046833ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-64565-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.043625ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-64565-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.034292ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-64565-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.045167ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-64565-0.sock

﹣ a check that runs too long is killed, with what it started (0.033458ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-64565-0.sock

﹣ cancelling the ticket kills the check (0.042959ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-64565-0.sock

﹣ checks get a private HOME and none of your other env vars (0.080834ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-64565-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.046041ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-64565-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (0.230375ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.041208ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-64565-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (140.666041ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (1.016125ms)
✔ importPath: relative to the importing file, never outside the repo (0.428ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1408.905625ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (17.770333ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (965.705959ms)
✔ readInstructions reports each file's size (487.369333ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (9.971667ms)
✔ subagent calls keep their parent (1.55175ms)
✔ a run records the instruction files it loaded (1.287667ms)
✔ timeSplit: AC1 split (0.81175ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.111208ms)
✔ costByPhase: AC2 (0.192208ms)
✔ askGroups: AC3 (0.593583ms)
✔ filters: AC4 (45.730334ms)
✔ filters: AC5 (0.119958ms)
✔ oneLine: AC6 (0.202834ms)
✔ outcome: AC7 (2.22975ms)
✔ checkPasses: AC8 (0.154833ms)
✔ contextOf: AC9 (0.766625ms)
✔ buildTree: AC10 (0.16975ms)
✔ buildTree: AC12 (0.145958ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (26.7645ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (151.62125ms)
✔ requesting changes re-runs planning with the feedback, still read-only (1.922ms)
✔ cancelling while a plan waits closes the plan (43.409041ms)
✔ planning returns structured output: the plan and a proposed check command (30.655583ms)
✔ approving saves the command as edited; the build is checked and passes (112.546416ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (100.5595ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (130.535417ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (290.001833ms)
✔ cancelling a spec waiting for review (1.414375ms)
✔ a plan you sent back comes back to you, not to the plan check (13.435166ms)
✔ spec_review summary counts the spec's acceptance criteria (1.275208ms)
✔ the request: the issue's body, and only the comments of people with write access (0.671625ms)
✔ getIssue reads what gh returns, with each comment's role (0.405709ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (292.119833ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (3.775041ms)
✔ the lab's built-in forms have no example placeholders (0.5155ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.161458ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.127708ms)
✔ a restart: a running ticket's issue says stopped, not building (33.646ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (35.656917ms)
✔ a restart: every status it cuts off is stopped on the issue (36.901292ms)
✔ a restart leaves the issues of tickets it doesn't move alone (24.682833ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (41.577375ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (109.357792ms)
✔ a restart tells no other feature: no status hook, no milestone (22.965917ms)
✔ unfence: GitHub's ```text fence comes off (2.190916ms)
✔ unfence: backticks inside stay (0.104458ms)
✔ unfence: anything but one whole block is left as is (0.079708ms)
✔ unfence: an empty block is empty (0.47775ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (1.633042ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.451625ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.438583ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.084208ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (569.475625ms)
✔ review.md: each round with its verdict and who reviewed (527.919583ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (233.208666ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (318.712083ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (5.764333ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.131875ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (2.864209ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (58.614208ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2964.908708ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (2560.908792ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (1286.036875ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1998.319917ms)
✔ a closed PR keeps its branch: the work is nowhere else (1533.781458ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (2517.460875ms)
✔ a merge conflict leaves your checkout as it was (1527.794708ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (650.753208ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (1787.181459ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (1.0865ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (2319.930583ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (2575.165417ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (2914.497666ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (3278.56125ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (2640.867375ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (2356.006583ms)
✔ CI still running, or no CI at all: the lab waits and never merges (1345.747208ms)
✔ review comments: only people with write access, not bots, each comment once (2456.009916ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1740.347083ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (1687.853708ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (1801.043708ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (2378.532833ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.442958ms)
✔ the PR line: review, CI count and merging, each left out when unknown (1656.327542ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (1522.191167ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.756583ms)
✔ npm ci installs into the worktree; a missing tool says so (2652.695333ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (473.182834ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (608.4335ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.898166ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.335542ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.158292ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.512625ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1476.647542ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.254291ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (711.120625ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (1.75725ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (914.396625ms)
ℹ tests 201
ℹ suites 0
ℹ pass 191
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 51593.908542
````
