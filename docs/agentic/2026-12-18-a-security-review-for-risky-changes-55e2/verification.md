# Verification: A security review for risky changes

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-18 10:58:48 UTC | item 1 | build | passed | 0 | 0.5s |
| 2 | 2026-12-18 10:59:34 UTC | item 2 | build | passed | 0 | 0.7s |
| 3 | 2026-12-18 11:32:56 UTC | item 3 | build | failed | 1 | 25.5s |
| 4 | 2026-12-18 11:33:40 UTC | item 3 | after fix 1 | passed | 0 | 25.5s |
| 5 | 2026-12-18 11:34:17 UTC | item 4 | build | passed | 0 | 25.4s |
| 6 | 2026-12-18 11:34:43 UTC | full check | build | passed | 0 | 25.8s |
| 7 | 2026-12-18 14:48:33 UTC | full check | build | passed | 0 | 29.1s |
| 8 | 2026-12-18 15:02:50 UTC | full check | build | passed | 0 | 28.3s |

## Run 1

Command: `npm run check && node --test "test/features/security/*.test.ts"`

End of the output:

```

> sdlcopilot@0.1.0 check
> tsc

✔ changedPaths reads diff headers (0.787959ms)
✔ a README-only change matches nothing (0.394375ms)
✔ a shell line matches pattern 2 with file and line (0.123667ms)
✔ a permissions path matches (0.080208ms)
✔ parsePatterns: undefined → built-in, '' → [], 'a,b' → two (0.07625ms)
✔ at most 10 matches (0.141542ms)
✔ validate keeps a complete blocking finding (0.662416ms)
✔ validate downgrades missing file / line 0 / empty exploit, each with its note (0.137833ms)
✔ judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking (0.214292ms)
✔ fixed drops it (0.075041ms)
✔ renderSecurity shows trigger, downgrade note, file:line (0.164666ms)
✔ securityPrompt contains trigger, diff, request, previous-findings in round 2 (0.188334ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 86.276667
```

## Run 2

Command: `npm run check && node --test "test/features/review/*.test.ts"`

End of the output:

```

> sdlcopilot@0.1.0 check
> tsc

✔ review.md: each round with its verdict and who reviewed (93.724708ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (9.431917ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (27.549375ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (5.582625ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.138333ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (2.690667ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (4.538917ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.162166ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.191875ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.171083ms)
✔ reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't (0.159875ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.108417ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (3.797584ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.218709ms)
✔ the reviewer's security flag is stored in meta.security (3.12175ms)
✔ the review prompt asks for security relevance and keeps the security-problem blocking clause (0.062083ms)
✔ the review fix keeps securityRound in counters (0.1825ms)
ℹ tests 17
ℹ suites 0
ℹ pass 17
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 244.9165
```

## Run 3

Command: `npm run check && npm test`

End of the output:

```
blocks (0.531958ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.234458ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.17975ms)
✔ reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't (0.161625ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.117834ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (4.067417ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.227ms)
✔ the reviewer's security flag is stored in meta.security (3.283583ms)
✔ the review prompt asks for security relevance and keeps the security-problem blocking clause (0.060375ms)
✔ the review fix keeps securityRound in counters (0.198416ms)
✔ changedPaths reads diff headers (0.805ms)
✔ a README-only change matches nothing (0.873875ms)
✔ a shell line matches pattern 2 with file and line (0.150792ms)
✔ a permissions path matches (0.077541ms)
✔ parsePatterns: undefined → built-in, '' → [], 'a,b' → two (0.080458ms)
✔ at most 10 matches (0.131083ms)
✔ validate keeps a complete blocking finding (1.071542ms)
✔ validate downgrades missing file / line 0 / empty exploit, each with its note (0.129959ms)
✔ judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking (0.198459ms)
✔ fixed drops it (0.075333ms)
✔ renderSecurity shows trigger, downgrade note, file:line (0.161792ms)
✔ securityPrompt contains trigger, diff, request, previous-findings in round 2 (0.187833ms)
✔ README change, reviewer not flagging: skipped item, done, 2 calls (5.860542ms)
✔ shell-pattern change: security runs before done; the trigger names the pattern and file (3.438333ms)
✔ no pattern but the reviewer flags: runs, flag recorded (3.574292ms)
✔ patterns [] and no flag: skipped; patterns [] and a flag: runs (4.421792ms)
✔ review blocking: no security run in that round (4.142167ms)
✔ the security call is read-only, fresh, strong and high (2.365208ms)
✔ blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings (4.15675ms)
✔ blocking without a line: a suggestion, ticket done (2.619625ms)
✔ suggestions only: done; in the item and security.md (2.621167ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove false) (11.879916ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove true) (6.077375ms)
✔ round 2 runs although the diff no longer matches (8.057292ms)
✔ no findings list, or a throwing query: security_failed with an error, no done (13.124167ms)
✔ round 2: a blocking finding with no follow-up stays blocking (7.717667ms)
✔ security.md has both rounds with trigger, file:line, exploit, fix and follow-ups (3.597792ms)
✔ status security_reviewing while running; cancel works; a restart marks it interrupted (2.280417ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2128.83325ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1957.076084ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (847.531417ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1015.4725ms)
✔ a closed PR keeps its branch: the work is nowhere else (757.709917ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (873.540208ms)
✔ a merge conflict leaves your checkout as it was (506.14625ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (224.578209ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (711.3465ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.558958ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (903.274792ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (829.522833ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (813.916667ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (935.958875ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (717.433375ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (558.983917ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (539.118042ms)
✔ a PR run over the cap is held and doesn't count (402.621667ms)
✔ CI still running, or no CI at all: the lab waits and never merges (410.666333ms)
✔ review comments: only people with write access, not bots, each comment once (685.630292ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (509.619709ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (489.232708ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (484.407833ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (609.08175ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (847.3845ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1293.636875ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (777.118458ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.302458ms)
✔ an open PR's CI is kept per check, with when it was read (414.352125ms)
✔ the detail has no changes and says why once the worktree is removed (241.763417ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (422.657542ms)
✔ a draft PR with green CI is not merged (398.646959ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.122792ms)
✔ the PR line: review, CI count and merging, each left out when unknown (420.300625ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (403.750084ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.109167ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1017.118583ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (3731.604584ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1726.761584ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (990.703208ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1199.849458ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1217.644291ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3132.589959ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (2117.669583ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (4080.319667ms)
✔ two items build in one run as today (331.860792ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (1715.002875ms)
✔ item 3 check fails: a fix in its session, then item 4 (1558.226416ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (755.464416ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (1308.921625ms)
✔ an item with no changes is done with no commit; tasks.md says so (574.886209ms)
✔ noteOf and renderProgress (0.25125ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.088ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.535834ms)
✔ npm ci installs into the worktree; a missing tool says so (554.737458ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (234.160125ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (528.771ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.417375ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.346208ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.174791ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.334042ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1023.820083ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.2435ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (565.203958ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.491584ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (726.499458ms)
ℹ tests 390
ℹ suites 0
ℹ pass 379
ℹ fail 1
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 24978.394958

✖ failing tests:

test at test/core/architecture.test.ts:37:1
✖ server: the core imports no feature; a feature imports only the core and itself (7.470583ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
  + [
  +   'src/features/security/index.ts (security) imports src/features/review/prompts.ts',
  +   'src/features/security/prompts.ts (security) imports src/features/review/prompts.ts'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-mxsv69sb-55e2/test/core/architecture.test.ts:38:10)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: [ 'src/features/security/index.ts (security) imports src/features/review/prompts.ts', 'src/features/security/prompts.ts (security) imports src/features/review/prompts.ts' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

<sandbox_violations>
bash(96100) deny(1) sysctl-read kern.iossupportversion
git(96100) deny(1) sysctl-read kern.iossupportversion
git(96100) deny(1) system-info vfs.disk-space
git(96100) deny(1) system-info vfs.disk-space
git(96101) deny(1) sysctl-read kern.iossupportversion
git(96101) deny(1) system-info vfs.disk-space
git(96101) deny(1) system-info vfs.disk-space
git(96102) deny(1) sysctl-read kern.iossupportversion
git(96102) deny(1) system-info vfs.disk-space
git(96102) deny(1) system-info vfs.disk-space
git(96103) deny(1) sysctl-read kern.iossupportversion
git(96103) deny(1) system-info vfs.disk-space
git(96103) deny(1) system-info vfs.disk-space
git(96104) deny(1) sysctl-read kern.iossupportversion
git(96104) deny(1) system-info vfs.disk-space
git(96104) deny(1) system-info vfs.disk-space
git(96100) deny(1) system-info vfs.disk-space
git(96100) deny(1) system-info vfs.disk-space
git(96105) deny(1) sysctl-read kern.iossupportversion
git(96105) deny(1) system-info vfs.disk-space
git(96105) deny(1) system-info vfs.disk-space
git(96099) deny(1) system-info vfs.disk-space
git(96128) deny(1) sysctl-read kern.iossupportversion
git(96150) deny(1) sysctl-read kern.iossupportversion
git(96150) deny(1) system-info vfs.disk-space
git(96150) deny(1) system-info vfs.disk-space
git(96151) deny(1) sysctl-read kern.iossupportversion
git(96151) deny(1) system-info vfs.disk-space
git(96151) deny(1) system-info vfs.disk-space
git(96151) deny(1) system-info net.link.addr
git(96151) deny(1) system-info net.link.addr
git(96150) deny(1) system-info net.link.addr
git(96150) deny(1) system-info net.link.addr
git(96152) deny(1) sysctl-read kern.iossupportversion
git(96152) deny(1) system-info vfs.disk-space
git(96152) deny(1) system-info vfs.disk-space
git(96152) deny(1) system-info net.link.addr
git(96152) deny(1) system-info net.link.addr
git(96152) deny(1) system-info vfs.disk-space
git(96174) deny(1) sysctl-read kern.iossupportversion
git(96196) deny(1) sysctl-read kern.iossupportversion
git(96218) deny(1) sysctl-read kern.iossupportversion
git(96240) deny(1) sysctl-read kern.iossupportversion
git(96240) deny(1) system-info vfs.disk-space
git(96240) deny(1) system-info vfs.disk-space
git(96262) deny(1) sysctl-read kern.iossupportversion
git(96284) deny(1) sysctl-read kern.iossupportversion
git(96284) deny(1) system-info vfs.disk-space
git(96284) deny(1) system-info vfs.disk-space
git(96306) deny(1) sysctl-read kern.iossupportversion
git(96306) deny(1) system-info vfs.disk-space
git(96306) deny(1) system-info vfs.disk-space
git(96328) deny(1) sysctl-read kern.iossupportversion
git(96350) deny(1) sysctl-read kern.iossupportversion
git(96372) deny(1) sysctl-read kern.iossupportversion
git(96394) deny(1) sysctl-read kern.iossupportversion
git(96394) deny(1) system-info vfs.disk-space
git(96394) deny(1) system-info vfs.disk-space
git(96416) deny(1) sysctl-read kern.iossupportversion
git(96416) deny(1) system-info vfs.disk-space
git(96416) deny(1) system-info vfs.disk-space
git(96438) deny(1) sysctl-read kern.iossupportversion
git(96438) deny(1) system-info vfs.disk-space
git(96438) deny(1) system-info vfs.disk-space
git(96439) deny(1) sysctl-read kern.iossupportversion
git(96439) deny(1) system-info vfs.disk-space
git(96439) deny(1) system-info vfs.disk-space
git(96438) deny(1) system-info vfs.disk-space
git(96440) deny(1) system-info vfs.disk-space
git(96462) deny(1) sysctl-read kern.iossupportversion
git(96484) deny(1) sysctl-read kern.iossupportversion
git(96484) deny(1) system-info vfs.disk-space
git(96484) deny(1) system-info vfs.disk-space
sh(96485) deny(1) sysctl-read kern.iossupportversion
bash(96485) deny(1) sysctl-read kern.iossupportversion
git(96485) deny(1) sysctl-read kern.iossupportversion
git(96485) deny(1) system-info vfs.disk-space
git(96485) deny(1) system-info vfs.disk-space
git(96484) deny(1) system-info vfs.disk-space
git(96484) deny(1) system-info vfs.disk-space
git(96486) deny(1) sysctl-read kern.iossupportversion
git(96486) deny(1) system-info vfs.disk-space
git(96486) deny(1) system-info vfs.disk-space
git(96487) deny(1) sysctl-read kern.iossupportversion
git(96487) deny(1) system-info vfs.disk-space
git(96487) deny(1) system-info vfs.disk-space
git(96488) deny(1) sysctl-read kern.iossupportversion
git(96488) deny(1) system-info vfs.disk-space
git(96488) deny(1) system-info vfs.disk-space
git(96489) deny(1) sysctl-read kern.iossupportversion
git(96489) deny(1) system-info vfs.disk-space
git(96489) deny(1) system-info vfs.disk-space
git(96485) deny(1) system-info vfs.disk-space
git(96485) deny(1) system-info vfs.disk-space
git(96490) deny(1) sysctl-read kern.iossupportversion
git(96490) deny(1) system-info vfs.disk-space
git(96490) deny(1) system-info vfs.disk-space
git(96484) deny(1) system-info vfs.disk-space
git(96513) deny(1) sysctl-read kern.iossupportversion
git(96535) deny(1) sysctl-read kern.iossupportversion
</sandbox_violations>
```

## Run 4

Command: `npm run check && npm test`

End of the output:

````
slashes keep two cells (0.280292ms)
✔ a multi-line check command stays on one line (0.159625ms)
✔ no command shows none; a plain command is unchanged (0.110042ms)
✔ the request: the issue's body, and only the comments of people with write access (0.69625ms)
✔ getIssue reads what gh returns, with each comment's role (0.410791ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (3.735958ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.55675ms)
✔ the lab's built-in forms have no example placeholders (0.205666ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.134334ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.112083ms)
✔ a restart: a running ticket's issue says stopped, not building (24.426833ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (23.714875ms)
✔ a restart: every status it cuts off is stopped on the issue (23.934792ms)
✔ a restart leaves the issues of tickets it doesn't move alone (23.527041ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (22.930542ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (105.685666ms)
✔ a restart tells no other feature: no status hook, no milestone (23.806375ms)
✔ unfence: GitHub's ```text fence comes off (0.535833ms)
✔ unfence: backticks inside stay (0.074334ms)
✔ unfence: anything but one whole block is left as is (0.071083ms)
✔ unfence: an empty block is empty (0.051917ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.499167ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.121417ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.182542ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.058916ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (124.692292ms)
✔ AC5: an empty status log shows no zero time, in either time section (0.861666ms)
✔ a log that exists still gets the split table (0.226833ms)
✔ table cells escape backslashes before pipes (1.411ms)
✔ statusRows and split: AC2 (1.511916ms)
✔ asks: AC3 (1.517334ms)
✔ phases: AC4 (0.311917ms)
✔ partial timing: AC5 (0.53475ms)
✔ partial runs (0.217167ms)
✔ no asks: AC6 (0.209791ms)
✔ markdown sections: AC1 content (0.33475ms)
✔ same numbers as the Debug tab: AC8 (0.291708ms)
✔ aggregate: AC10 (0.4115ms)
✔ aggregate: empty: AC12 (0.09725ms)
✔ matchesFilter: AC9 (0.844875ms)
✔ an incomplete status log never reads as 'never needed you' or 'No gates.' (0.988958ms)
✔ a complete log with no asks still says the ticket never needed you (0.132708ms)
✔ a retro's cost on the ticket is not missing run data (1.191209ms)
✔ cost no run or retro explains is still flagged (0.148834ms)
✔ filters by repo and date: AC9 (5.14425ms)
✔ no match: AC12 (0.655833ms)
✔ bad date gives 400 (0.626417ms)
✔ a running ticket grows and is active: AC11 (0.670875ms)
✔ artifacts gives report.md (0.783584ms)
✔ debug.js draws retro items and retro errors in a card (0.526667ms)
✔ retro.js gives proposal_review a Now screen with the three actions in the bar (0.424583ms)
✔ a proposal ticket builds like any ticket: a later ship run is a build run, not the tool-less retro phase (721.056042ms)
✔ a revision that proposes nothing keeps the previous changes, pending with buttons, in proposal_review (790.324916ms)
✔ a model failure during revision also returns to a pending proposal (859.624625ms)
✔ frictionOf: clean record → [] (0.779584ms)
✔ frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each (0.203208ms)
✔ merged with friction starts one retro (AC1) (472.580917ms)
✔ merged without friction: no query, no cost, no ticket (AC2) (334.435083ms)
✔ RETRO=off: no query on merge (AC3) (374.643ms)
✔ pr_closed / cancelled: no retro (AC4) (321.444792ms)
✔ merged proposal ticket: no retro (AC5) (750.16175ms)
✔ CI-fix evidence shown with file, text, reason, CI ref (AC6) and cost is logged (R21) (529.408875ms)
✔ validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir (AC7, AC17) (225.440416ms)
✔ validate drops text already in CLAUDE.md (AC8) (260.139209ms)
✔ validate drops text pending in another proposal for the same repo (AC9) (774.0235ms)
✔ empty changes → retro item "Proposed nothing.", no ticket (AC10) (384.548083ms)
✔ reject → proposal_rejected, files unchanged (AC11) (503.256209ms)
✔ revise with "drop change 2" → new proposal item without it, back in proposal_review (AC12) (534.740916ms)
✔ approve on GitHub repo → only instruction files changed, PR body contains evidence, base unchanged (AC13) (1298.034042ms)
✔ approve on local repo → status done, base unchanged until ship() (AC14) (386.064708ms)
✔ redact: token in CI log absent from prompt record and from proposal (AC15) (380.240833ms)
✔ query throws → source stays merged, error item with meta.retro, no proposal (AC16) (313.198375ms)
✔ no CLAUDE.md → append creates it (R19) (363.95ms)
✔ review.md: each round with its verdict and who reviewed (204.06525ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (19.644ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (75.250417ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (8.36475ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.14025ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (2.6825ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (5.883792ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.16725ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.228667ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.176042ms)
✔ reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't (0.143334ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.110416ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (4.273667ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.227208ms)
✔ the reviewer's security flag is stored in meta.security (3.538625ms)
✔ the review prompt asks for security relevance and keeps the security-problem blocking clause (0.067625ms)
✔ the review fix keeps securityRound in counters (0.202417ms)
✔ changedPaths reads diff headers (0.888042ms)
✔ a README-only change matches nothing (0.404625ms)
✔ a shell line matches pattern 2 with file and line (0.127208ms)
✔ a permissions path matches (0.07225ms)
✔ parsePatterns: undefined → built-in, '' → [], 'a,b' → two (0.087125ms)
✔ at most 10 matches (0.083209ms)
✔ validate keeps a complete blocking finding (0.619875ms)
✔ validate downgrades missing file / line 0 / empty exploit, each with its note (0.133166ms)
✔ judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking (0.172542ms)
✔ fixed drops it (0.066209ms)
✔ renderSecurity shows trigger, downgrade note, file:line (0.665084ms)
✔ securityPrompt contains trigger, diff, request, previous-findings in round 2 (0.256541ms)
✔ README change, reviewer not flagging: skipped item, done, 2 calls (5.703125ms)
✔ shell-pattern change: security runs before done; the trigger names the pattern and file (3.754667ms)
✔ no pattern but the reviewer flags: runs, flag recorded (2.625417ms)
✔ patterns [] and no flag: skipped; patterns [] and a flag: runs (5.960625ms)
✔ review blocking: no security run in that round (4.401708ms)
✔ the security call is read-only, fresh, strong and high (2.441959ms)
✔ blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings (4.255042ms)
✔ blocking without a line: a suggestion, ticket done (2.43475ms)
✔ suggestions only: done; in the item and security.md (2.503042ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove false) (6.031875ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove true) (4.847334ms)
✔ round 2 runs although the diff no longer matches (6.116166ms)
✔ no findings list, or a throwing query: security_failed with an error, no done (8.900375ms)
✔ round 2: a blocking finding with no follow-up stays blocking (3.311375ms)
✔ security.md has both rounds with trigger, file:line, exploit, fix and follow-ups (6.394083ms)
✔ status security_reviewing while running; cancel works; a restart marks it interrupted (2.425791ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2214.847ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1912.478834ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (844.454375ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1049.477042ms)
✔ a closed PR keeps its branch: the work is nowhere else (806.4615ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (910.542875ms)
✔ a merge conflict leaves your checkout as it was (472.403792ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (243.26725ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (720.353958ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.596542ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (897.252541ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (804.085458ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (808.446ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (934.695333ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (719.677833ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (557.230334ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (555.751333ms)
✔ a PR run over the cap is held and doesn't count (407.180208ms)
✔ CI still running, or no CI at all: the lab waits and never merges (405.045ms)
✔ review comments: only people with write access, not bots, each comment once (690.114833ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (500.068125ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (489.725083ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (483.913333ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (606.7215ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (841.64625ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1297.814125ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (771.997792ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.287375ms)
✔ an open PR's CI is kept per check, with when it was read (406.90725ms)
✔ the detail has no changes and says why once the worktree is removed (239.989084ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (426.1715ms)
✔ a draft PR with green CI is not merged (400.284375ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.12425ms)
✔ the PR line: review, CI count and merging, each left out when unknown (426.926375ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (412.761792ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.113875ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1119.225833ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (3699.200167ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1734.997542ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1003.055167ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1224.458334ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1199.220917ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3232.503459ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (2121.643708ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (4068.013708ms)
✔ two items build in one run as today (252.919791ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (1610.000916ms)
✔ item 3 check fails: a fix in its session, then item 4 (1628.452833ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (750.893958ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (1305.081ms)
✔ an item with no changes is done with no commit; tasks.md says so (635.348833ms)
✔ noteOf and renderProgress (0.179875ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.065334ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.992375ms)
✔ npm ci installs into the worktree; a missing tool says so (452.6395ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (224.332583ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (537.615833ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.131125ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.304041ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.1395ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.583458ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1008.895083ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.243458ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (571.562291ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.522292ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (727.4655ms)
ℹ tests 390
ℹ suites 0
ℹ pass 380
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 25025.319209
````

## Run 5

Command: `npm run check && npm test`

End of the output:

````
hes keep two cells (0.103042ms)
✔ a multi-line check command stays on one line (0.062208ms)
✔ no command shows none; a plain command is unchanged (0.057833ms)
✔ the request: the issue's body, and only the comments of people with write access (0.661833ms)
✔ getIssue reads what gh returns, with each comment's role (0.388791ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (6.112375ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.632666ms)
✔ the lab's built-in forms have no example placeholders (0.275167ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.145083ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.204333ms)
✔ a restart: a running ticket's issue says stopped, not building (22.948458ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (25.63475ms)
✔ a restart: every status it cuts off is stopped on the issue (25.277417ms)
✔ a restart leaves the issues of tickets it doesn't move alone (25.268875ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (23.925417ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (113.444917ms)
✔ a restart tells no other feature: no status hook, no milestone (30.690583ms)
✔ unfence: GitHub's ```text fence comes off (0.549917ms)
✔ unfence: backticks inside stay (0.075959ms)
✔ unfence: anything but one whole block is left as is (0.085458ms)
✔ unfence: an empty block is empty (0.0595ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.502333ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.11825ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.164584ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.059042ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (96.586083ms)
✔ AC5: an empty status log shows no zero time, in either time section (0.844125ms)
✔ a log that exists still gets the split table (0.22225ms)
✔ table cells escape backslashes before pipes (1.208625ms)
✔ statusRows and split: AC2 (1.824833ms)
✔ asks: AC3 (2.904333ms)
✔ phases: AC4 (0.307583ms)
✔ partial timing: AC5 (0.387208ms)
✔ partial runs (0.177ms)
✔ no asks: AC6 (0.097916ms)
✔ markdown sections: AC1 content (0.3095ms)
✔ same numbers as the Debug tab: AC8 (0.26425ms)
✔ aggregate: AC10 (0.377ms)
✔ aggregate: empty: AC12 (0.095541ms)
✔ matchesFilter: AC9 (0.919458ms)
✔ an incomplete status log never reads as 'never needed you' or 'No gates.' (0.982625ms)
✔ a complete log with no asks still says the ticket never needed you (0.119291ms)
✔ a retro's cost on the ticket is not missing run data (1.198667ms)
✔ cost no run or retro explains is still flagged (0.154958ms)
✔ filters by repo and date: AC9 (4.7005ms)
✔ no match: AC12 (0.623084ms)
✔ bad date gives 400 (0.668959ms)
✔ a running ticket grows and is active: AC11 (0.673583ms)
✔ artifacts gives report.md (0.786916ms)
✔ debug.js draws retro items and retro errors in a card (0.382ms)
✔ retro.js gives proposal_review a Now screen with the three actions in the bar (0.44325ms)
✔ a proposal ticket builds like any ticket: a later ship run is a build run, not the tool-less retro phase (725.345ms)
✔ a revision that proposes nothing keeps the previous changes, pending with buttons, in proposal_review (777.981167ms)
✔ a model failure during revision also returns to a pending proposal (755.414417ms)
✔ frictionOf: clean record → [] (0.792875ms)
✔ frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each (0.203416ms)
✔ merged with friction starts one retro (AC1) (489.172166ms)
✔ merged without friction: no query, no cost, no ticket (AC2) (359.121458ms)
✔ RETRO=off: no query on merge (AC3) (405.470875ms)
✔ pr_closed / cancelled: no retro (AC4) (340.091166ms)
✔ merged proposal ticket: no retro (AC5) (726.459958ms)
✔ CI-fix evidence shown with file, text, reason, CI ref (AC6) and cost is logged (R21) (640.304667ms)
✔ validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir (AC7, AC17) (251.194875ms)
✔ validate drops text already in CLAUDE.md (AC8) (239.882ms)
✔ validate drops text pending in another proposal for the same repo (AC9) (742.5855ms)
✔ empty changes → retro item "Proposed nothing.", no ticket (AC10) (427.964ms)
✔ reject → proposal_rejected, files unchanged (AC11) (510.08575ms)
✔ revise with "drop change 2" → new proposal item without it, back in proposal_review (AC12) (514.820167ms)
✔ approve on GitHub repo → only instruction files changed, PR body contains evidence, base unchanged (AC13) (1179.902625ms)
✔ approve on local repo → status done, base unchanged until ship() (AC14) (410.755667ms)
✔ redact: token in CI log absent from prompt record and from proposal (AC15) (385.788333ms)
✔ query throws → source stays merged, error item with meta.retro, no proposal (AC16) (305.75125ms)
✔ no CLAUDE.md → append creates it (R19) (384.906ms)
✔ review.md: each round with its verdict and who reviewed (244.261916ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (9.39475ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (85.390708ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (12.3885ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.166541ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (2.948083ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (5.050917ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.139292ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.192375ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.172625ms)
✔ reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't (0.144417ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.10725ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (3.868125ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.209792ms)
✔ the reviewer's security flag is stored in meta.security (3.222916ms)
✔ the review prompt asks for security relevance and keeps the security-problem blocking clause (0.060208ms)
✔ the review fix keeps securityRound in counters (0.346708ms)
✔ changedPaths reads diff headers (0.743875ms)
✔ a README-only change matches nothing (0.39625ms)
✔ a shell line matches pattern 2 with file and line (0.128458ms)
✔ a permissions path matches (0.067667ms)
✔ parsePatterns: undefined → built-in, '' → [], 'a,b' → two (0.080208ms)
✔ at most 10 matches (0.088625ms)
✔ validate keeps a complete blocking finding (0.663041ms)
✔ validate downgrades missing file / line 0 / empty exploit, each with its note (0.13675ms)
✔ judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking (0.165792ms)
✔ fixed drops it (0.066458ms)
✔ renderSecurity shows trigger, downgrade note, file:line (0.166208ms)
✔ securityPrompt contains trigger, diff, request, previous-findings in round 2 (0.869209ms)
✔ README change, reviewer not flagging: skipped item, done, 2 calls (6.371917ms)
✔ shell-pattern change: security runs before done; the trigger names the pattern and file (3.968709ms)
✔ no pattern but the reviewer flags: runs, flag recorded (2.723792ms)
✔ patterns [] and no flag: skipped; patterns [] and a flag: runs (4.254542ms)
✔ review blocking: no security run in that round (4.131667ms)
✔ the security call is read-only, fresh, strong and high (2.427667ms)
✔ blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings (4.627334ms)
✔ blocking without a line: a suggestion, ticket done (2.464166ms)
✔ suggestions only: done; in the item and security.md (2.4315ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove false) (5.71875ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove true) (5.036125ms)
✔ round 2 runs although the diff no longer matches (7.208542ms)
✔ no findings list, or a throwing query: security_failed with an error, no done (8.049666ms)
✔ round 2: a blocking finding with no follow-up stays blocking (3.25275ms)
✔ security.md has both rounds with trigger, file:line, exploit, fix and follow-ups (3.579333ms)
✔ status security_reviewing while running; cancel works; a restart marks it interrupted (2.239708ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2051.577541ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1914.901208ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (845.698208ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1075.208917ms)
✔ a closed PR keeps its branch: the work is nowhere else (753.756959ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (899.978417ms)
✔ a merge conflict leaves your checkout as it was (509.793875ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (240.699166ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (696.853042ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.576958ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (898.087792ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (870.183375ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (805.903584ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (927.308375ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (727.736291ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (552.551458ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (546.033167ms)
✔ a PR run over the cap is held and doesn't count (404.228417ms)
✔ CI still running, or no CI at all: the lab waits and never merges (411.0885ms)
✔ review comments: only people with write access, not bots, each comment once (683.387584ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (493.054792ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (491.158833ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (483.931667ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (606.806625ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (850.206541ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1297.221625ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (775.680541ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.2885ms)
✔ an open PR's CI is kept per check, with when it was read (410.411917ms)
✔ the detail has no changes and says why once the worktree is removed (236.646625ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (434.097208ms)
✔ a draft PR with green CI is not merged (407.718042ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.134625ms)
✔ the PR line: review, CI count and merging, each left out when unknown (481.168542ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (430.235959ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.112334ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1160.538334ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (3664.193958ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1684.185125ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1011.069083ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1249.151084ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1191.033958ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3120.310209ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (2167.084125ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (4105.142166ms)
✔ two items build in one run as today (374.132042ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (1644.434375ms)
✔ item 3 check fails: a fix in its session, then item 4 (1529.023208ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (722.277042ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (1283.82325ms)
✔ an item with no changes is done with no commit; tasks.md says so (580.456416ms)
✔ noteOf and renderProgress (0.157875ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.067875ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (4.472667ms)
✔ npm ci installs into the worktree; a missing tool says so (455.903709ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (218.055292ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (490.107666ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.173042ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.326084ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.160708ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.298083ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (908.657ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.227666ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (608.991834ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.420875ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (659.815416ms)
ℹ tests 390
ℹ suites 0
ℹ pass 380
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 24892.356334
````

## Run 6

Command: `npm run check && npm test`

End of the output:

````
hes keep two cells (0.111417ms)
✔ a multi-line check command stays on one line (0.063917ms)
✔ no command shows none; a plain command is unchanged (0.05875ms)
✔ the request: the issue's body, and only the comments of people with write access (0.651416ms)
✔ getIssue reads what gh returns, with each comment's role (0.366917ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (3.435875ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.453875ms)
✔ the lab's built-in forms have no example placeholders (0.197792ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.106083ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.096208ms)
✔ a restart: a running ticket's issue says stopped, not building (24.408458ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (23.467ms)
✔ a restart: every status it cuts off is stopped on the issue (23.868958ms)
✔ a restart leaves the issues of tickets it doesn't move alone (22.982417ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (24.645708ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (105.928291ms)
✔ a restart tells no other feature: no status hook, no milestone (21.693333ms)
✔ unfence: GitHub's ```text fence comes off (0.566125ms)
✔ unfence: backticks inside stay (0.080333ms)
✔ unfence: anything but one whole block is left as is (0.07125ms)
✔ unfence: an empty block is empty (0.053667ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.51025ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.119917ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.181125ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.058ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (153.386792ms)
✔ AC5: an empty status log shows no zero time, in either time section (0.899209ms)
✔ a log that exists still gets the split table (0.221292ms)
✔ table cells escape backslashes before pipes (0.871333ms)
✔ statusRows and split: AC2 (1.17825ms)
✔ asks: AC3 (0.457ms)
✔ phases: AC4 (0.354042ms)
✔ partial timing: AC5 (0.373041ms)
✔ partial runs (0.178834ms)
✔ no asks: AC6 (0.104042ms)
✔ markdown sections: AC1 content (0.277458ms)
✔ same numbers as the Debug tab: AC8 (0.237958ms)
✔ aggregate: AC10 (0.342ms)
✔ aggregate: empty: AC12 (0.102584ms)
✔ matchesFilter: AC9 (0.871167ms)
✔ an incomplete status log never reads as 'never needed you' or 'No gates.' (0.96975ms)
✔ a complete log with no asks still says the ticket never needed you (0.120917ms)
✔ a retro's cost on the ticket is not missing run data (1.150542ms)
✔ cost no run or retro explains is still flagged (0.151916ms)
✔ filters by repo and date: AC9 (4.807459ms)
✔ no match: AC12 (0.595792ms)
✔ bad date gives 400 (0.57775ms)
✔ a running ticket grows and is active: AC11 (0.625375ms)
✔ artifacts gives report.md (0.735333ms)
✔ debug.js draws retro items and retro errors in a card (0.381375ms)
✔ retro.js gives proposal_review a Now screen with the three actions in the bar (0.457458ms)
✔ a proposal ticket builds like any ticket: a later ship run is a build run, not the tool-less retro phase (729.39525ms)
✔ a revision that proposes nothing keeps the previous changes, pending with buttons, in proposal_review (797.32725ms)
✔ a model failure during revision also returns to a pending proposal (721.352875ms)
✔ frictionOf: clean record → [] (0.80525ms)
✔ frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each (0.22825ms)
✔ merged with friction starts one retro (AC1) (522.324709ms)
✔ merged without friction: no query, no cost, no ticket (AC2) (392.778958ms)
✔ RETRO=off: no query on merge (AC3) (380.682625ms)
✔ pr_closed / cancelled: no retro (AC4) (333.50525ms)
✔ merged proposal ticket: no retro (AC5) (764.96925ms)
✔ CI-fix evidence shown with file, text, reason, CI ref (AC6) and cost is logged (R21) (628.236042ms)
✔ validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir (AC7, AC17) (245.171292ms)
✔ validate drops text already in CLAUDE.md (AC8) (231.8235ms)
✔ validate drops text pending in another proposal for the same repo (AC9) (723.066375ms)
✔ empty changes → retro item "Proposed nothing.", no ticket (AC10) (413.90025ms)
✔ reject → proposal_rejected, files unchanged (AC11) (545.659792ms)
✔ revise with "drop change 2" → new proposal item without it, back in proposal_review (AC12) (543.41975ms)
✔ approve on GitHub repo → only instruction files changed, PR body contains evidence, base unchanged (AC13) (1251.062458ms)
✔ approve on local repo → status done, base unchanged until ship() (AC14) (376.879125ms)
✔ redact: token in CI log absent from prompt record and from proposal (AC15) (385.908709ms)
✔ query throws → source stays merged, error item with meta.retro, no proposal (AC16) (315.946541ms)
✔ no CLAUDE.md → append creates it (R19) (364.123958ms)
✔ review.md: each round with its verdict and who reviewed (252.930208ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (11.518583ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (90.438125ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (3.767208ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.140125ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (7.149292ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (5.069041ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.138208ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.195167ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.171708ms)
✔ reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't (0.132ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.105834ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (3.71025ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.215834ms)
✔ the reviewer's security flag is stored in meta.security (3.23ms)
✔ the review prompt asks for security relevance and keeps the security-problem blocking clause (0.056292ms)
✔ the review fix keeps securityRound in counters (0.188375ms)
✔ changedPaths reads diff headers (0.772584ms)
✔ a README-only change matches nothing (0.424625ms)
✔ a shell line matches pattern 2 with file and line (0.126667ms)
✔ a permissions path matches (0.070625ms)
✔ parsePatterns: undefined → built-in, '' → [], 'a,b' → two (0.084083ms)
✔ at most 10 matches (0.091833ms)
✔ validate keeps a complete blocking finding (0.648042ms)
✔ validate downgrades missing file / line 0 / empty exploit, each with its note (0.126792ms)
✔ judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking (0.156125ms)
✔ fixed drops it (0.066459ms)
✔ renderSecurity shows trigger, downgrade note, file:line (0.159917ms)
✔ securityPrompt contains trigger, diff, request, previous-findings in round 2 (0.17875ms)
✔ README change, reviewer not flagging: skipped item, done, 2 calls (5.620666ms)
✔ shell-pattern change: security runs before done; the trigger names the pattern and file (3.280167ms)
✔ no pattern but the reviewer flags: runs, flag recorded (2.551834ms)
✔ patterns [] and no flag: skipped; patterns [] and a flag: runs (4.387833ms)
✔ review blocking: no security run in that round (4.28225ms)
✔ the security call is read-only, fresh, strong and high (2.387917ms)
✔ blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings (4.795625ms)
✔ blocking without a line: a suggestion, ticket done (3.188084ms)
✔ suggestions only: done; in the item and security.md (5.752542ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove false) (5.727834ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove true) (5.929291ms)
✔ round 2 runs although the diff no longer matches (7.283625ms)
✔ no findings list, or a throwing query: security_failed with an error, no done (10.636542ms)
✔ round 2: a blocking finding with no follow-up stays blocking (3.421459ms)
✔ security.md has both rounds with trigger, file:line, exploit, fix and follow-ups (3.375083ms)
✔ status security_reviewing while running; cancel works; a restart marks it interrupted (2.196667ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2242.5365ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (1936.736416ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (885.823625ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1026.985416ms)
✔ a closed PR keeps its branch: the work is nowhere else (786.435083ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (867.708459ms)
✔ a merge conflict leaves your checkout as it was (507.467708ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (239.063208ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (719.530834ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.552958ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (911.039958ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (822.3985ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (836.718625ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (936.467875ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (741.807458ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (569.556167ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (566.301083ms)
✔ a PR run over the cap is held and doesn't count (407.126834ms)
✔ CI still running, or no CI at all: the lab waits and never merges (411.667875ms)
✔ review comments: only people with write access, not bots, each comment once (686.709583ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (495.762792ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (522.599ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (489.781667ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (616.277ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (853.834291ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1299.382791ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (778.085625ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.288208ms)
✔ an open PR's CI is kept per check, with when it was read (412.95175ms)
✔ the detail has no changes and says why once the worktree is removed (237.180625ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (427.866791ms)
✔ a draft PR with green CI is not merged (401.542083ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.127708ms)
✔ the PR line: review, CI count and merging, each left out when unknown (421.871417ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (403.774333ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.103666ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1185.532417ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (3735.97225ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1752.371917ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1034.060792ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1251.827208ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1183.745875ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3255.655ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (2176.650584ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (4113.735167ms)
✔ two items build in one run as today (289.207083ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (1669.979791ms)
✔ item 3 check fails: a fix in its session, then item 4 (1610.511917ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (775.403667ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (1325.617958ms)
✔ an item with no changes is done with no commit; tasks.md says so (601.533709ms)
✔ noteOf and renderProgress (0.253709ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.102834ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.525292ms)
✔ npm ci installs into the worktree; a missing tool says so (478.132042ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (230.748667ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (532.684709ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.453542ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.329709ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.146208ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.311ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (975.504416ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.232667ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (568.530584ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.624583ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (687.615958ms)
ℹ tests 390
ℹ suites 0
ℹ pass 380
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 25282.951042
````

## Run 7

Command: `npm run check && npm test`

End of the output:

````
eck command stays on one line (0.067667ms)
✔ no command shows none; a plain command is unchanged (0.065291ms)
✔ the request: the issue's body, and only the comments of people with write access (0.676292ms)
✔ getIssue reads what gh returns, with each comment's role (0.397583ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (7.649875ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.856208ms)
✔ the lab's built-in forms have no example placeholders (0.580541ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.170792ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.128084ms)
✔ a restart: a running ticket's issue says stopped, not building (24.776875ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (23.357333ms)
✔ a restart: every status it cuts off is stopped on the issue (23.407916ms)
✔ a restart leaves the issues of tickets it doesn't move alone (25.072875ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (23.008917ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (113.402875ms)
✔ a restart tells no other feature: no status hook, no milestone (23.36425ms)
✔ unfence: GitHub's ```text fence comes off (0.544ms)
✔ unfence: backticks inside stay (0.073958ms)
✔ unfence: anything but one whole block is left as is (0.080208ms)
✔ unfence: an empty block is empty (0.048375ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.504208ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.120959ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.1705ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.057292ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (111.86725ms)
✔ AC5: an empty status log shows no zero time, in either time section (0.88125ms)
✔ a log that exists still gets the split table (0.226375ms)
✔ table cells escape backslashes before pipes (0.960625ms)
✔ statusRows and split: AC2 (1.609375ms)
✔ asks: AC3 (1.647833ms)
✔ phases: AC4 (0.271458ms)
✔ partial timing: AC5 (0.915292ms)
✔ partial runs (0.2ms)
✔ no asks: AC6 (0.426541ms)
✔ markdown sections: AC1 content (0.635916ms)
✔ same numbers as the Debug tab: AC8 (0.293083ms)
✔ aggregate: AC10 (0.536417ms)
✔ aggregate: empty: AC12 (0.114833ms)
✔ matchesFilter: AC9 (1.995542ms)
✔ an incomplete status log never reads as 'never needed you' or 'No gates.' (1.058ms)
✔ a complete log with no asks still says the ticket never needed you (0.125167ms)
✔ a retro's cost on the ticket is not missing run data (1.893125ms)
✔ cost no run or retro explains is still flagged (0.174792ms)
✔ filters by repo and date: AC9 (12.553458ms)
✔ no match: AC12 (0.714583ms)
✔ bad date gives 400 (0.639708ms)
✔ a running ticket grows and is active: AC11 (2.20675ms)
✔ artifacts gives report.md (0.895125ms)
✔ debug.js draws retro items and retro errors in a card (0.405584ms)
✔ retro.js gives proposal_review a Now screen with the three actions in the bar (0.441916ms)
✔ a proposal ticket builds like any ticket: a later ship run is a build run, not the tool-less retro phase (586.41575ms)
✔ a revision that proposes nothing keeps the previous changes, pending with buttons, in proposal_review (784.141083ms)
✔ a model failure during revision also returns to a pending proposal (833.792583ms)
✔ frictionOf: clean record → [] (0.79475ms)
✔ frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each (0.20975ms)
✔ merged with friction starts one retro (AC1) (512.637417ms)
✔ merged without friction: no query, no cost, no ticket (AC2) (388.647583ms)
✔ RETRO=off: no query on merge (AC3) (374.472625ms)
✔ pr_closed / cancelled: no retro (AC4) (292.858541ms)
✔ merged proposal ticket: no retro (AC5) (810.031417ms)
✔ CI-fix evidence shown with file, text, reason, CI ref (AC6) and cost is logged (R21) (673.057875ms)
✔ validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir (AC7, AC17) (296.688708ms)
✔ validate drops text already in CLAUDE.md (AC8) (299.6865ms)
✔ validate drops text pending in another proposal for the same repo (AC9) (785.677208ms)
✔ empty changes → retro item "Proposed nothing.", no ticket (AC10) (398.462083ms)
✔ reject → proposal_rejected, files unchanged (AC11) (649.945458ms)
✔ revise with "drop change 2" → new proposal item without it, back in proposal_review (AC12) (607.212334ms)
✔ approve on GitHub repo → only instruction files changed, PR body contains evidence, base unchanged (AC13) (1364.712542ms)
✔ approve on local repo → status done, base unchanged until ship() (AC14) (469.899292ms)
✔ redact: token in CI log absent from prompt record and from proposal (AC15) (347.40475ms)
✔ query throws → source stays merged, error item with meta.retro, no proposal (AC16) (317.876708ms)
✔ no CLAUDE.md → append creates it (R19) (411.377625ms)
✔ review.md: each round with its verdict and who reviewed (238.389458ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (13.646417ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (101.215042ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (3.726375ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.154042ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (9.062834ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (5.513375ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.163875ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.210458ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.181875ms)
✔ reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't (0.153375ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.1145ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (4.078209ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.226333ms)
✔ the reviewer's security flag is stored in meta.security (3.570583ms)
✔ the review prompt asks for security relevance and keeps the security-problem blocking clause (0.094ms)
✔ the review fix keeps securityRound in counters (0.230667ms)
✔ changedPaths reads diff headers (0.772792ms)
✔ a README-only change matches nothing (0.4035ms)
✔ a shell line matches pattern 2 with file and line (0.122ms)
✔ a permissions path matches (0.06575ms)
✔ parsePatterns: undefined → built-in, '' → [], 'a,b' → two (0.079667ms)
✔ at most 10 matches (0.081792ms)
✔ validate keeps a complete blocking finding (0.664042ms)
✔ validate downgrades missing file / line 0 / empty exploit, each with its note (0.13375ms)
✔ judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking (0.165833ms)
✔ fixed drops it (0.103542ms)
✔ renderSecurity shows trigger, downgrade note, file:line (0.167333ms)
✔ securityPrompt contains trigger, diff, request, previous-findings in round 2 (0.198166ms)
✔ README change, reviewer not flagging: skipped item, done, 2 calls (7.879334ms)
✔ shell-pattern change: security runs before done; the trigger names the pattern and file (5.561917ms)
✔ no pattern but the reviewer flags: runs, flag recorded (3.395833ms)
✔ patterns [] and no flag: skipped; patterns [] and a flag: runs (4.594292ms)
✔ review blocking: no security run in that round (5.141667ms)
✔ the security call is read-only, fresh, strong and high (2.61575ms)
✔ blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings (4.273792ms)
✔ blocking without a line: a suggestion, ticket done (2.542125ms)
✔ suggestions only: done; in the item and security.md (2.531416ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove false) (5.331416ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove true) (5.352167ms)
✔ round 2 runs although the diff no longer matches (6.873334ms)
✔ no findings list, or a throwing query: security_failed with an error, no done (8.665583ms)
✔ round 2: prompt has previous-findings; an unanswered blocking finding is carried and still blocks (3.398459ms)
✔ security.md has both rounds with trigger, file:line, exploit, fix and follow-ups (3.567916ms)
✔ status security_reviewing while running; cancel works; a restart marks it interrupted (2.388875ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2255.853625ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (2311.746916ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (1061.511125ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1210.741834ms)
✔ a closed PR keeps its branch: the work is nowhere else (940.130708ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (1045.655166ms)
✔ a merge conflict leaves your checkout as it was (531.682292ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (260.841959ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (724.427416ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.583125ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (902.307042ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (934.216667ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (956.430208ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1052.662166ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (826.918917ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (680.524584ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (660.486583ms)
✔ a PR run over the cap is held and doesn't count (471.7425ms)
✔ CI still running, or no CI at all: the lab waits and never merges (502.817083ms)
✔ review comments: only people with write access, not bots, each comment once (834.637292ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (606.764416ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (606.518333ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (560.279834ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (705.074ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (972.543959ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1564.954541ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (908.476709ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.324334ms)
✔ an open PR's CI is kept per check, with when it was read (494.4315ms)
✔ the detail has no changes and says why once the worktree is removed (277.422417ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (470.931708ms)
✔ a draft PR with green CI is not merged (458.609834ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.161958ms)
✔ the PR line: review, CI count and merging, each left out when unknown (482.232125ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (467.687584ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.155042ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1144.10875ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (4334.682541ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (2025.210625ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1212.537583ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1269.060416ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1229.145166ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3570.534084ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (2570.759041ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (4675.66375ms)
✔ two items build in one run as today (343.183334ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (1744.096625ms)
✔ item 3 check fails: a fix in its session, then item 4 (1898.425333ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (890.24775ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (1578.586125ms)
✔ an item with no changes is done with no commit; tasks.md says so (741.122375ms)
✔ noteOf and renderProgress (0.187416ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.097583ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (3.443416ms)
✔ npm ci installs into the worktree; a missing tool says so (608.610292ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (213.62825ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (481.199625ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.584583ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.424417ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.229792ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.417292ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1018.695875ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.252667ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (674.938042ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.518792ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (858.257458ms)
ℹ tests 390
ℹ suites 0
ℹ pass 380
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 28551.8895
````

## Run 8

Command: `npm run check && npm test`

End of the output:

````
ne check command stays on one line (0.059416ms)
✔ no command shows none; a plain command is unchanged (0.061333ms)
✔ the request: the issue's body, and only the comments of people with write access (0.756459ms)
✔ getIssue reads what gh returns, with each comment's role (0.406708ms)
✔ routes: only for repos the lab offers; a repo not on GitHub gets no picker (4.62775ms)
✔ an issue-form issue's sections; this repo's issue templates are the built-in forms (0.622209ms)
✔ the lab's built-in forms have no example placeholders (0.254167ms)
✔ from a form: the appendix has the comments and where they came from, not the body (0.122041ms)
✔ the issue's label: the step, or that it needs you or stopped; none once merged (0.11125ms)
✔ a restart: a running ticket's issue says stopped, not building (22.362792ms)
✔ a restart: a push cut off is ship_failed, and the issue says it needs you (22.938584ms)
✔ a restart: every status it cuts off is stopped on the issue (23.45725ms)
✔ a restart leaves the issues of tickets it doesn't move alone (23.536625ms)
✔ a restart's relabel that fails is logged on its ticket; the others still go (24.089291ms)
✔ a ticket that moves right after a restart: the issue ends on its latest label (103.726792ms)
✔ a restart tells no other feature: no status hook, no milestone (24.513375ms)
✔ unfence: GitHub's ```text fence comes off (0.566917ms)
✔ unfence: backticks inside stay (0.080875ms)
✔ unfence: anything but one whole block is left as is (0.085ms)
✔ unfence: an empty block is empty (0.053792ms)
✔ prefillFrom: a Bug-form issue fills the Bug form, Error output without GitHub's fence (0.497916ms)
✔ prefillFrom: only render fields lose a fence, and only a whole one (0.131167ms)
✔ prefillFrom: labels match case and spaces aside; checkboxes and dropdowns keep only known options (0.17425ms)
✔ prefillFrom: no sections, or no form with every label, is no prefill (0.057125ms)
✔ route: an issue form's issue comes back as the matched form's answers; a plain issue as the request (127.901791ms)
✔ AC5: an empty status log shows no zero time, in either time section (0.860417ms)
✔ a log that exists still gets the split table (0.226ms)
✔ table cells escape backslashes before pipes (1.689625ms)
✔ statusRows and split: AC2 (1.190916ms)
✔ asks: AC3 (0.485ms)
✔ phases: AC4 (0.309834ms)
✔ partial timing: AC5 (0.372708ms)
✔ partial runs (0.182417ms)
✔ no asks: AC6 (0.122875ms)
✔ markdown sections: AC1 content (0.3145ms)
✔ same numbers as the Debug tab: AC8 (0.272208ms)
✔ aggregate: AC10 (0.370833ms)
✔ aggregate: empty: AC12 (0.095792ms)
✔ matchesFilter: AC9 (1.075958ms)
✔ an incomplete status log never reads as 'never needed you' or 'No gates.' (1.237916ms)
✔ a complete log with no asks still says the ticket never needed you (0.150417ms)
✔ a retro's cost on the ticket is not missing run data (1.240709ms)
✔ cost no run or retro explains is still flagged (0.159917ms)
✔ filters by repo and date: AC9 (8.603833ms)
✔ no match: AC12 (0.6945ms)
✔ bad date gives 400 (0.67225ms)
✔ a running ticket grows and is active: AC11 (1.395958ms)
✔ artifacts gives report.md (0.826791ms)
✔ debug.js draws retro items and retro errors in a card (0.390958ms)
✔ retro.js gives proposal_review a Now screen with the three actions in the bar (0.458917ms)
✔ a proposal ticket builds like any ticket: a later ship run is a build run, not the tool-less retro phase (789.534542ms)
✔ a revision that proposes nothing keeps the previous changes, pending with buttons, in proposal_review (829.140167ms)
✔ a model failure during revision also returns to a pending proposal (770.683125ms)
✔ frictionOf: clean record → [] (0.775958ms)
✔ frictionOf: review finding, failed check, ci/comments/conflict runs, answered question, sent-back spec, follow-up → one signal each (0.202833ms)
✔ merged with friction starts one retro (AC1) (476.055458ms)
✔ merged without friction: no query, no cost, no ticket (AC2) (418.274583ms)
✔ RETRO=off: no query on merge (AC3) (381.964417ms)
✔ pr_closed / cancelled: no retro (AC4) (352.186459ms)
✔ merged proposal ticket: no retro (AC5) (852.135ms)
✔ CI-fix evidence shown with file, text, reason, CI ref (AC6) and cost is logged (R21) (645.104542ms)
✔ validate drops: >3, disallowed file, no evidence, unknown ref, new skill dir (AC7, AC17) (347.884583ms)
✔ validate drops text already in CLAUDE.md (AC8) (326.314333ms)
✔ validate drops text pending in another proposal for the same repo (AC9) (793.487834ms)
✔ empty changes → retro item "Proposed nothing.", no ticket (AC10) (428.612459ms)
✔ reject → proposal_rejected, files unchanged (AC11) (519.958208ms)
✔ revise with "drop change 2" → new proposal item without it, back in proposal_review (AC12) (565.139166ms)
✔ approve on GitHub repo → only instruction files changed, PR body contains evidence, base unchanged (AC13) (1312.825917ms)
✔ approve on local repo → status done, base unchanged until ship() (AC14) (479.629166ms)
✔ redact: token in CI log absent from prompt record and from proposal (AC15) (368.400417ms)
✔ query throws → source stays merged, error item with meta.retro, no proposal (AC16) (324.571625ms)
✔ no CLAUDE.md → append creates it (R19) (390.666916ms)
✔ review.md: each round with its verdict and who reviewed (209.448542ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (8.311959ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (92.083333ms)
✔ a build that changed nothing isn't reviewed; a reviewer without a findings list stops the ticket for you (3.723084ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.144292ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (5.947417ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (11.513041ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.15325ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.198666ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.163416ms)
✔ reviewPrompt: a later round gets the previous findings and test rows; round 1 doesn't (0.141834ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.106375ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (4.778917ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.373334ms)
✔ the reviewer's security flag is stored in meta.security (3.647166ms)
✔ the review prompt asks for security relevance and keeps the security-problem blocking clause (0.073125ms)
✔ the review fix keeps securityRound in counters (0.206459ms)
✔ changedPaths reads diff headers (0.79525ms)
✔ a README-only change matches nothing (0.4105ms)
✔ a shell line matches pattern 2 with file and line (0.125709ms)
✔ a permissions path matches (0.070667ms)
✔ parsePatterns: undefined → built-in, '' → [], 'a,b' → two (0.079083ms)
✔ at most 10 matches (0.0885ms)
✔ validate keeps a complete blocking finding (0.733583ms)
✔ validate downgrades missing file / line 0 / empty exploit, each with its note (0.148708ms)
✔ judgeSecurity carries a not-followed-up and a still-open blocking finding as blocking (0.168667ms)
✔ fixed drops it (0.066208ms)
✔ renderSecurity shows trigger, downgrade note, file:line (0.174417ms)
✔ securityPrompt contains trigger, diff, request, previous-findings in round 2 (0.196041ms)
✔ README change, reviewer not flagging: skipped item, done, 2 calls (6.959584ms)
✔ shell-pattern change: security runs before done; the trigger names the pattern and file (3.622917ms)
✔ no pattern but the reviewer flags: runs, flag recorded (2.845958ms)
✔ patterns [] and no flag: skipped; patterns [] and a flag: runs (4.710334ms)
✔ review blocking: no security run in that round (4.507625ms)
✔ the security call is read-only, fresh, strong and high (3.444083ms)
✔ blocking finding: the fix resumes the build; then review and security run again, in order; round 2 prompt has previous findings (4.383334ms)
✔ blocking without a line: a suggestion, ticket done (2.54875ms)
✔ suggestions only: done; in the item and security.md (4.88075ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove false) (11.057833ms)
✔ maxRounds 2, always blocking: security_failed after 2 fixes (autoApprove true) (5.350375ms)
✔ round 2 runs although the diff no longer matches (6.905083ms)
✔ no findings list, or a throwing query: security_failed with an error, no done (10.796ms)
✔ round 2: prompt has previous-findings; an unanswered blocking finding is carried and still blocks (3.720625ms)
✔ security.md has both rounds with trigger, file:line, exploit, fix and follow-ups (4.414542ms)
✔ status security_reviewing while running; cancel works; a restart marks it interrupted (2.369583ms)
✔ a done GitHub ticket ships on its own: commit, push (hooks off), PR against the branch it started from (2544.205333ms)
✔ never a forced push: if the PR branch moved on GitHub, the ticket waits in ship_failed with git's reason (2262.085708ms)
✔ nothing ships on its own without a change, without GitHub, or once the ticket moved on (902.030583ms)
✔ a merged or closed PR removes the worktree, unless a follow-up started meanwhile (1146.98925ms)
✔ a closed PR keeps its branch: the work is nowhere else (920.903959ms)
✔ Ship on a local repo merges into the branch it started from, only into a clean checkout on that branch (955.650833ms)
✔ a merge conflict leaves your checkout as it was (490.171542ms)
✔ a restart cuts a push off: the ticket can ship again without a new agent run (261.642667ms)
✔ a ticket from an issue: the PR closes it, and the issue hears when the ticket starts and when the PR opens (757.191125ms)
✔ decisions: the agent's latest 'Decided without you' sections, none left out, 'none' skipped (0.577459ms)
✔ behind its base: the lab merges main in and pushes, without an agent run or the repo's hooks (980.124542ms)
✔ after the lab merged a newer main, the change is still only the ticket's, though your checkout is behind (924.942792ms)
✔ a conflict with main: the agent resolves the files, the lab commits the merge and pushes (950.755584ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1096.325458ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (765.689333ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (677.403083ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (611.978834ms)
✔ a PR run over the cap is held and doesn't count (445.6195ms)
✔ CI still running, or no CI at all: the lab waits and never merges (455.694625ms)
✔ review comments: only people with write access, not bots, each comment once (751.6965ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (579.481416ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (559.1015ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (545.167333ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (639.062167ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (901.193125ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (1381.889958ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (814.700542ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.325667ms)
✔ an open PR's CI is kept per check, with when it was read (421.580625ms)
✔ the detail has no changes and says why once the worktree is removed (248.787792ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (448.657167ms)
✔ a draft PR with green CI is not merged (449.61275ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.172667ms)
✔ the PR line: review, CI count and merging, each left out when unknown (515.119041ms)
✔ each poll updates the ticket's one ship_pr row; the PR's opening time is kept (479.229458ms)
✔ decisions() collects the lines of several item summaries (items 1 and 3) (0.14075ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (1375.698625ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (4263.386584ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1924.344083ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1123.398375ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1289.314125ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1303.922625ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3783.670292ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (2429.910167ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (4727.615042ms)
✔ two items build in one run as today (385.953167ms)
✔ four items: four fresh sessions, item checks, four commits, full check once, review sees all (1940.02925ms)
✔ item 3 check fails: a fix in its session, then item 4 (1828.7185ms)
✔ fix rounds exhausted: checks_failed, stopped at item 3 of 5 (803.364875ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (1374.637375ms)
✔ an item with no changes is done with no commit; tasks.md says so (686.430833ms)
✔ noteOf and renderProgress (0.197666ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.09075ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.572042ms)
✔ npm ci installs into the worktree; a missing tool says so (529.794041ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (237.766125ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (638.009667ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.44175ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.331416ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.156125ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.308ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1125.725792ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.220292ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (661.322875ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.447375ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (842.416542ms)
ℹ tests 390
ℹ suites 0
ℹ pass 380
ℹ fail 0
ℹ cancelled 0
ℹ skipped 10
ℹ todo 0
ℹ duration_ms 27708.441
````
