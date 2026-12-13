# Verification: A per-ticket timing and cost report

| # | Time | Round | Result | Exit | Duration |
|---|---|---|---|---|---|
| 1 | 2026-12-13 20:07:17 UTC | build | failed | 1 | 29.9s |
| 2 | 2026-12-13 21:42:01 UTC | after fix 1 | passed | 0 | 26.2s |

## Run 1

Command: `npm run check && npm test`

End of the output:

````
uns per phase (0.0665ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (4.951083ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (2.752292ms)
✔ requesting changes re-runs planning with the feedback, still read-only (2.1135ms)
✔ cancelling while a plan waits closes the plan (1.340875ms)
✔ planning returns structured output: the plan and a proposed check command (1.129375ms)
✔ approving saves the command as edited; the build is checked and passes (22.566209ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (22.496875ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (9.582625ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (15.974958ms)
✔ cancelling a spec waiting for review (1.361458ms)
✔ a plan you sent back comes back to you, not to the plan check (2.259333ms)
✔ spec_review summary counts the spec's acceptance criteria (0.610166ms)
✔ the request: the issue's body, and only the comments of people with write access (0.604417ms)
✔ getIssue reads what gh returns, with each comment's role (0.397084ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (23.168084ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.571333ms)
✔ the lab's built-in forms have no example placeholders (0.224459ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.122375ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.105959ms)
✔ unfence: GitHub's ```text fence comes off (0.572959ms)
✔ unfence: backticks inside stay (0.076916ms)
✔ unfence: anything but one whole block is left as is (0.071917ms)
✔ unfence: an empty block is empty (0.054209ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.519584ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.120417ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.173375ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.070041ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (304.654666ms)
✔ statusRows and split: AC2 (1.544667ms)
✔ asks: AC3 (0.500709ms)
✔ phases: AC4 (0.7995ms)
✔ partial timing: AC5 (0.336875ms)
✔ partial runs (0.174166ms)
✔ no asks: AC6 (0.093458ms)
✔ markdown sections: AC1 content (0.280792ms)
✔ same numbers as the Debug tab: AC8 (0.24725ms)
✔ aggregate: AC10 (0.338917ms)
✔ aggregate: empty: AC12 (0.1ms)
✔ matchesFilter: AC9 (0.910875ms)
✔ filters by repo and date: AC9 (4.156333ms)
✔ no match: AC12 (0.631917ms)
✔ bad date gives 400 (0.563167ms)
✔ a running ticket grows and is active: AC11 (0.72ms)
✔ artifacts gives report.md (0.760708ms)
✔ review.md: each round with its verdict and who reviewed (315.631ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (21.23125ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (125.537041ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (32.67125ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.163167ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (5.7025ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (14.704792ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2101.914917ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1456.147958ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (638.371125ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (956.579375ms)
✔ a closed PR keeps its branch: the work is nowhere else (775.872625ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1341.68775ms)
✔ a merge conflict leaves your checkout as it was (702.097208ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (331.852708ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (988.291666ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.640458ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1211.814958ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (2071.488291ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1622.710792ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1763.162583ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1338.215291ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1554.572583ms)
✔ CI still running, or no CI at all: the lab waits and never merges (1580.631375ms)
✔ review comments: only people with write access, not bots, each comment once (1709.926542ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1027.147291ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (946.27375ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (925.535833ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1204.188458ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.191167ms)
✔ the PR line: review, CI count and merging, each left out when unknown (837.611042ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (758.925834ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (21.071417ms)
✔ npm ci installs into the worktree; a missing tool says so (966.399917ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (262.993708ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (633.219791ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.461ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.356042ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.154416ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.348917ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1142.545709ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.233166ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (464.595167ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.48075ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (522.360583ms)
ℹ tests 213
ℹ suites 0
ℹ pass 201
ℹ fail 2
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 29422.571125

✖ failing tests:

test at test/core/architecture.test.ts:42:1
✖ page: the same rule for public/js (1.921833ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
  + [
  +   'public/js/features/report/model.js (report) imports public/js/features/debug/model.js'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-mxlx7ap5-a7d7/test/core/architecture.test.ts:43:10)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: [ 'public/js/features/report/model.js (report) imports public/js/features/debug/model.js' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at test/core/ui-style.test.ts:14:1
✖ feature and core stylesheets use tokens, not raw colours (1.167583ms)
  AssertionError [ERR_ASSERTION]: public/css/features/report.css
      at TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-mxlx7ap5-a7d7/test/core/ui-style.test.ts:16:12)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '#report { padding: 1rem; overflow: auto; }\n#report[hidden] { display: none; }\n.report-filters { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; margin-bottom: .5rem; }\n#report table { border-collapse: collapse; }\n#report th, #report td { padding: .25rem .6rem; text-align: left; border-bottom: 1px solid #8884; }\n.report-table { width: 100%; }\n.report-row { cursor: pointer; }\n.report-row:hover { background: #8881; }\n.report-table tfoot td { font-weight: 600; border-top: 2px solid #8888; }\n#report .pill { font-size: .75em; padding: .05rem .4rem; border-radius: 1em; border: 1px solid #8888; white-space: nowrap; }\n.report-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); gap: 1rem; margin-top: 1rem; }\n.report-card { border: 1px solid #8884; border-radius: .5rem; padding: .75rem; }\n',
    expected: /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i,
    operator: 'doesNotMatch',
    diff: 'simple'
  }

<sandbox_violations>
git(86544) deny(1) sysctl-read kern.iossupportversion
git(86584) deny(1) sysctl-read kern.iossupportversion
git(86584) deny(1) sysctl-read kern.iossupportversion
git(86623) deny(1) sysctl-read kern.iossupportversion
git(86623) deny(1) sysctl-read kern.iossupportversion
git(86647) deny(1) sysctl-read kern.iossupportversion
git(86647) deny(1) sysctl-read kern.iossupportversion
git(86681) deny(1) sysctl-read kern.iossupportversion
git(86705) deny(1) sysctl-read kern.iossupportversion
git(86705) deny(1) sysctl-read kern.iossupportversion
git(86744) deny(1) sysctl-read kern.iossupportversion
git(86744) deny(1) sysctl-read kern.iossupportversion
sh(86761) deny(1) sysctl-read kern.iossupportversion
bash(86761) deny(1) sysctl-read kern.iossupportversion
git(86761) deny(1) sysctl-read kern.iossupportversion
git(86778) deny(1) sysctl-read kern.iossupportversion
git(86779) deny(1) sysctl-read kern.iossupportversion
git(86796) deny(1) sysctl-read kern.iossupportversion
git(86797) deny(1) sysctl-read kern.iossupportversion
git(86815) deny(1) sysctl-read kern.iossupportversion
git(86857) deny(1) sysctl-read kern.iossupportversion
git(86857) deny(1) sysctl-read kern.iossupportversion
git(86896) deny(1) sysctl-read kern.iossupportversion
git(86896) deny(1) sysctl-read kern.iossupportversion
git(86935) deny(1) sysctl-read kern.iossupportversion
git(86935) deny(1) sysctl-read kern.iossupportversion
git(86974) deny(1) sysctl-read kern.iossupportversion
git(86974) deny(1) sysctl-read kern.iossupportversion
git(87013) deny(1) sysctl-read kern.iossupportversion
git(87013) deny(1) sysctl-read kern.iossupportversion
git(87068) deny(1) sysctl-read kern.iossupportversion
git(87068) deny(1) sysctl-read kern.iossupportversion
git(87107) deny(1) sysctl-read kern.iossupportversion
git(87107) deny(1) sysctl-read kern.iossupportversion
git(87146) deny(1) sysctl-read kern.iossupportversion
git(87146) deny(1) sysctl-read kern.iossupportversion
git(87163) deny(1) sysctl-read kern.iossupportversion
git(87187) deny(1) sysctl-read kern.iossupportversion
git(87187) deny(1) sysctl-read kern.iossupportversion
git(87226) deny(1) sysctl-read kern.iossupportversion
git(87226) deny(1) sysctl-read kern.iossupportversion
git(87265) deny(1) sysctl-read kern.iossupportversion
git(87265) deny(1) sysctl-read kern.iossupportversion
sh(87284) deny(1) sysctl-read kern.iossupportversion
bash(87284) deny(1) sysctl-read kern.iossupportversion
git(87284) deny(1) sysctl-read kern.iossupportversion
git(87287) deny(1) sysctl-read kern.iossupportversion
git(87288) deny(1) sysctl-read kern.iossupportversion
git(87305) deny(1) sysctl-read kern.iossupportversion
git(87306) deny(1) sysctl-read kern.iossupportversion
git(87307) deny(1) sysctl-read kern.iossupportversion
git(87348) deny(1) sysctl-read kern.iossupportversion
git(87348) deny(1) sysctl-read kern.iossupportversion
git(87387) deny(1) sysctl-read kern.iossupportversion
git(87387) deny(1) sysctl-read kern.iossupportversion
git(87388) deny(1) sysctl-read kern.iossupportversion
git(87405) deny(1) sysctl-read kern.iossupportversion
git(87429) deny(1) sysctl-read kern.iossupportversion
git(87429) deny(1) sysctl-read kern.iossupportversion
git(87474) deny(1) sysctl-read kern.iossupportversion
git(87474) deny(1) sysctl-read kern.iossupportversion
git(87513) deny(1) sysctl-read kern.iossupportversion
git(87513) deny(1) sysctl-read kern.iossupportversion
git(87554) deny(1) sysctl-read kern.iossupportversion
git(87554) deny(1) sysctl-read kern.iossupportversion
git(87593) deny(1) sysctl-read kern.iossupportversion
git(87593) deny(1) sysctl-read kern.iossupportversion
git(87632) deny(1) sysctl-read kern.iossupportversion
git(87632) deny(1) sysctl-read kern.iossupportversion
git(87656) deny(1) sysctl-read kern.iossupportversion
git(87656) deny(1) sysctl-read kern.iossupportversion
git(87682) deny(1) sysctl-read kern.iossupportversion
git(87682) deny(1) sysctl-read kern.iossupportversion
git(87707) deny(1) sysctl-read kern.iossupportversion
git(87707) deny(1) sysctl-read kern.iossupportversion
git(87747) deny(1) sysctl-read kern.iossupportversion
git(87747) deny(1) sysctl-read kern.iossupportversion
git(87786) deny(1) sysctl-read kern.iossupportversion
git(87786) deny(1) sysctl-read kern.iossupportversion
git(87811) deny(1) sysctl-read kern.iossupportversion
git(87811) deny(1) sysctl-read kern.iossupportversion
git(87850) deny(1) sysctl-read kern.iossupportversion
git(87850) deny(1) sysctl-read kern.iossupportversion
git(87867) deny(1) sysctl-read kern.iossupportversion
git(87907) deny(1) sysctl-read kern.iossupportversion
git(87907) deny(1) sysctl-read kern.iossupportversion
git(87932) deny(1) sysctl-read kern.iossupportversion
git(87932) deny(1) sysctl-read kern.iossupportversion
sh(87949) deny(1) sysctl-read kern.iossupportversion
bash(87949) deny(1) sysctl-read kern.iossupportversion
git(87949) deny(1) sysctl-read kern.iossupportversion
git(87966) deny(1) sysctl-read kern.iossupportversion
git(87967) deny(1) sysctl-read kern.iossupportversion
git(87970) deny(1) sysctl-read kern.iossupportversion
git(87987) deny(1) sysctl-read kern.iossupportversion
git(87988) deny(1) sysctl-read kern.iossupportversion
git(88044) deny(1) sysctl-read kern.iossupportversion
git(88044) deny(1) sysctl-read kern.iossupportversion
git(88068) deny(1) sysctl-read kern.iossupportversion
git(88068) deny(1) sysctl-read kern.iossupportversion
</sandbox_violations>
````

## Run 2

Command: `npm run check && npm test`

End of the output:

````
rs are keyed by the question text (1.527125ms)
✔ cancel settles a pending request and marks the ticket cancelled (1.326417ms)
✔ a run that throws is marked failed with the error (0.881625ms)
✔ an error result followed by the SDK's throw shows one error, not two (3.530916ms)
✔ resume passes the stored session id (1.385416ms)
✔ restart marks unfinished tickets and open requests as interrupted (1.301209ms)
✔ a resumed session's run cost is its own, not the session's running total (1.817375ms)
✔ view adds the owning feature's summary (0.790083ms)
✔ view uses coreSummary for core statuses (0.759083ms)
✔ summary is null when the owner has none or it throws (1.008916ms)
✔ leftForYou: a fix run's "Needs you" section with something in it (0.390833ms)
✔ the board has six columns in order (0.614625ms)
✔ core done stays in Done without ship (0.075ms)
✔ a step-01 database is migrated in place: old tickets become build phase (9.143042ms)
✔ a feature's own tables: its migrations run once each, in order, tracked per feature (0.802541ms)
✔ statusSince is when the current status began, and survives reopening the store (3.854958ms)
✔ statusSince falls back to createdAt when the status log has no rows (0.526041ms)
✔ spentSince sums only cost increases at or after ts (0.7525ms)
✔ feature and core stylesheets use tokens, not raw colours (0.967375ms)
✔ no decorative gradients or glows (0.410833ms)
✔ no emoji in the page chrome (2.556709ms)
✔ no remote assets (0.570375ms)
✔ ticket names: a readable slug of the title plus the end of the id, for the branch and the folder (297.460791ms)
✔ reviewDiff: the ticket's change, committed or not, new files included, the audit trail left out (1243.050791ms)
✔ relative links in Markdown point at existing files (68.397ms)
✔ the old name appears only in the design notes, the upgrade note, eval results and audit trails (71.204708ms)
✔ package.json is named sdlcopilot (0.113792ms)
✔ README: sections in order, badges, screenshots, no developer content (0.537875ms)
✔ the user guide covers every topic (56.244459ms)
✔ the upgrade note covers the rename (0.234667ms)
✔ design notes keep every step and lesson (0.285125ms)
✔ the UI redesign rules cover every shared requirement (0.245209ms)
✔ developer doc has layout, commands and screenshots (0.125041ms)
✔ the tasks load, each with a request, a plan, its code and hidden tests (7.798584ms)
✔ parseChoice: tier/effort, checked (0.473333ms)
✔ a build passes only if the hidden tests pass; the agent never saw them (1068.581583ms)
✔ the budget: no new build starts once it is spent (966.714458ms)
✔ evalQuery: Bash only in the SDK's sandbox, and nobody to ask: what the core wouldn't allow is denied (0.538333ms)
✔ intent, plan, verification and approvals are rendered from the database and committed (834.897792ms)
✔ only the artifacts are committed; the agent's code stays as it is (733.1405ms)
✔ nothing new: no commit; a tampered file is restored, and the history shows it (954.479541ms)
✔ the server's commit runs no hooks, even ones the agent could write (406.340333ms)
✔ report.md is committed with the other artifacts: AC1 (319.086625ms)
✔ the agent can read the audit artifacts but writing them asks (the artifacts feature's rule, then the core's) (0.712208ms)
✔ artifacts are recorded when the plan is approved and when the ticket stops, not on every run (80.879792ms)
✔ a failure to record shows as an error card and doesn't stop the ticket (2.001208ms)
✔ a report section that throws becomes an error card: AC7 (1.748416ms)
✔ no agreed command: the build finishes without checks (3.107875ms)
✔ failing checks go back to the agent, which fixes them in the same session (74.598916ms)
✔ only the last fix round escalates to the plan model (55.750791ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (164.443292ms)
✔ a timed-out check counts as failed (18.449292ms)
✔ cancelling while checks run stops them and cancels the ticket (1.345ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (971.361584ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (500.892542ms)
✔ a fix round that changes a file gets another round (521.621542ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (555.809458ms)
✔ checks_failed summary counts consecutive failures and detects the same error (0.9585ms)
✔ each OS gets the policy it can enforce: per command, or (Windows) granted at start (2.33325ms)
✔ parentFolders: every folder above the grants, once, drive root left out (0.253625ms)
﹣ a check runs in the worktree and reports exit code and output (0.099667ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11140-0.sock

﹣ reads: worktree and toolchains yes, the rest of home no (0.100625ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11140-0.sock

﹣ writes: worktree and check home yes, elsewhere no (0.097792ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11140-0.sock

﹣ network: loopback for the check's own processes yes, outside no (0.136166ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11140-0.sock

﹣ no Unix sockets in home (Docker's lives there), even with network on (0.118292ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11140-0.sock

﹣ a check that runs too long is killed, with what it started (1.506041ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11140-0.sock

﹣ cancelling the ticket kills the check (0.067833ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11140-0.sock

﹣ checks get a private HOME and none of your other env vars (0.455959ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11140-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.12775ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11140-0.sock

✔ toolchainDirs: the top folder in home of each PATH entry, never home itself (1.842875ms)
﹣ Ctrl+C and kill still stop a process that started the sandbox (0.142292ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/srt-mux-11140-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (1.191833ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (1.491792ms)
✔ importPath: relative to the importing file, never outside the repo (0.439459ms)
✔ instructions: CLAUDE.md files and their imports at the base commit; mentions in code, e-mails and escapes are not imports (1109.354ms)
✔ a skill copy keeps only its description and its folder's name: allowed-tools would skip your approval (7.863292ms)
✔ skills: copied from the base commit as a plugin with their files; a skill added later, or none, gives nothing (860.883709ms)
✔ readInstructions reports each file's size (270.446125ms)
✔ the Debug tab's record: one run item (setup, then stats), tool results with how each call was allowed (4.200625ms)
✔ subagent calls keep their parent (1.995292ms)
✔ a run records the instruction files it loaded (1.283458ms)
✔ timeSplit: AC1 split (0.857292ms)
✔ timeSplit: queued row shown when > 0, current status counts to now (0.120959ms)
✔ costByPhase: AC2 (0.215458ms)
✔ askGroups: AC3 (0.606ms)
✔ filters: AC4 (0.387708ms)
✔ filters: AC5 (0.096458ms)
✔ oneLine: AC6 (0.16975ms)
✔ outcome: AC7 (0.171958ms)
✔ checkPasses: AC8 (0.122875ms)
✔ contextOf: AC9 (0.268167ms)
✔ buildTree: AC10 (0.131125ms)
✔ buildTree: AC12 (0.124375ms)
✔ costByPhase: counts failed runs per phase (0.061125ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (3.68ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (2.403375ms)
✔ requesting changes re-runs planning with the feedback, still read-only (1.704709ms)
✔ cancelling while a plan waits closes the plan (1.167834ms)
✔ planning returns structured output: the plan and a proposed check command (1.084083ms)
✔ approving saves the command as edited; the build is checked and passes (35.416875ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (20.162334ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (26.94475ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (19.327ms)
✔ cancelling a spec waiting for review (1.312834ms)
✔ a plan you sent back comes back to you, not to the plan check (2.681375ms)
✔ spec_review summary counts the spec's acceptance criteria (0.994ms)
✔ the request: the issue's body, and only the comments of people with write access (0.607291ms)
✔ getIssue reads what gh returns, with each comment's role (0.388167ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (13.318625ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.620292ms)
✔ the lab's built-in forms have no example placeholders (0.357334ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.158417ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.117584ms)
✔ unfence: GitHub's ```text fence comes off (0.530084ms)
✔ unfence: backticks inside stay (0.0735ms)
✔ unfence: anything but one whole block is left as is (0.075541ms)
✔ unfence: an empty block is empty (0.055625ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.492917ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.123458ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.236125ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.061ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (278.743917ms)
✔ statusRows and split: AC2 (1.187333ms)
✔ asks: AC3 (1.138792ms)
✔ phases: AC4 (0.240708ms)
✔ partial timing: AC5 (0.329458ms)
✔ partial runs (0.161625ms)
✔ no asks: AC6 (0.093916ms)
✔ markdown sections: AC1 content (0.411458ms)
✔ same numbers as the Debug tab: AC8 (0.260292ms)
✔ aggregate: AC10 (0.345791ms)
✔ aggregate: empty: AC12 (0.098083ms)
✔ matchesFilter: AC9 (1.323625ms)
✔ filters by repo and date: AC9 (3.044958ms)
✔ no match: AC12 (1.348958ms)
✔ bad date gives 400 (1.151666ms)
✔ a running ticket grows and is active: AC11 (0.845958ms)
✔ artifacts gives report.md (0.759ms)
✔ review.md: each round with its verdict and who reviewed (284.80125ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (24.621459ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (118.188917ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (4.209ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.159709ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (6.894834ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (27.808916ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2139.139584ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1284.464584ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (607.220042ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (888.990584ms)
✔ a closed PR keeps its branch: the work is nowhere else (753.953375ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1182.018041ms)
✔ a merge conflict leaves your checkout as it was (726.024375ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (306.809584ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (922.193291ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.899125ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (1152.106542ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (1330.233ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (1438.166833ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1642.118542ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1315.6345ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1083.329167ms)
✔ CI still running, or no CI at all: the lab waits and never merges (743.160167ms)
✔ review comments: only people with write access, not bots, each comment once (1305.747875ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (948.798375ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (872.98975ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (874.516ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1127.76ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.183166ms)
✔ the PR line: review, CI count and merging, each left out when unknown (838.301417ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (733.555041ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (4.965666ms)
✔ npm ci installs into the worktree; a missing tool says so (621.3415ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (308.759542ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (588.968583ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.098542ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.310542ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.157958ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.317917ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1145.589375ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.249958ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (563.845916ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.458625ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (532.392917ms)
ℹ tests 213
ℹ suites 0
ℹ pass 203
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 25706.356916
````
