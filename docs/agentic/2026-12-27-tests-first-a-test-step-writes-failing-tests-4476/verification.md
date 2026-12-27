# Verification: Tests first: a test step writes failing tests before the build

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-27 17:22:08 UTC | item 1 | build | passed | 0 | 4.9s |
| 2 | 2026-12-27 17:30:24 UTC | item 2 | build | passed | 0 | 12.7s |
| 3 | 2026-12-27 17:30:57 UTC | item 3 | build | passed | 0 | 8.1s |

## Run 1

Command: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/gates/*.test.ts test/features/review/*.test.ts test/features/checks/*.test.ts`

End of the output:

```
✔ no agreed command: the build finishes without checks (4.681333ms)
✔ failing checks go back to the agent, which fixes them in the same session (77.139667ms)
✔ only the last fix round escalates to the plan model (27.755333ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (65.632333ms)
✔ a timed-out check counts as failed (27.773584ms)
✔ cancelling while checks run stops them and cancels the ticket (1.922417ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (357.024917ms)
✔ treeOf: a same-size edit in the index's own second counts (racily clean) (227.871792ms)
✔ treeOf: works without an index and always cleans up (103.861708ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (138.626083ms)
✔ a fix round that changes no files merges the base branch's newer commits and checks again (2096, d57d) (197.980791ms)
✔ the base merge runs once per chain: still failing on the same files after it, the rounds stop (208.964583ms)
✔ a base merge that conflicts stops the rounds and says the lab undid it (140.57875ms)
✔ mergeBaseInto: merges the base's newer commits, reports nothing new, and undoes a conflict (684.747959ms)
✔ a fix round that changes a file gets another round (227.298875ms)
✔ an unknown fingerprint (not a repo) never stops the rounds (21.799375ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (257.98ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (13.095167ms)
✔ a retry after the fix rounds are used up gets exactly one more fix round; its failure stops again (464.722833ms)
✔ retry is refused unless the checks failed (2.5065ms)
✔ cancelling a retry ends the ticket as cancelled (40.802125ms)
✔ checks_failed summary counts consecutive failures and detects the same error (2.818708ms)
✔ blockedHosts: the hosts a tool says the proxy refused; null when nothing was refused (0.27ms)
✔ a check the sandbox's proxy refused stops for you: no fix run, and the error names the host (7.429291ms)
✔ a check command that couldn't start stops for you: no fix run, and the error quotes the line (ticket a34c), by its output or its exit code 127 in any language (14.449625ms)
✔ ciInstructions and ciCheckInstructions: the lab's OS and network, as set now (0.453875ms)
✔ renderCiOnly: no CI config, none, and listed steps (0.362ms)
✔ parseCiOnly: tolerates junk (0.262792ms)
✔ verification.md lists CI-only steps after the check runs (1.080791ms)
✔ verification.md exists with only the CI-only list when no check ran (0.206292ms)
✔ verification.md is absent with no checks and no CI-only steps (0.080166ms)
✔ verification.md uses the approved plan's CI-only list, not a pending revision's (0.06125ms)
✔ renderVerification: a Tests first section, also when no check ran (0.040333ms)
✔ the plan's CI instructions follow VERIFY_ALLOWED_DOMAINS as it changes (2.498875ms)
﹣ checks get a private HOME and none of your other env vars (2.39875ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-H3aBJO/srt-mux-14731-0.sock

﹣ checks get ANDROID_HOME and can read the SDK it names (0.128708ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-H3aBJO/srt-mux-14731-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.059333ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-H3aBJO/srt-mux-14731-0.sock

﹣ proof: one ticket's check can't plant files in another ticket's check HOME (0.053833ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-H3aBJO/srt-mux-14731-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (1.668667ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (0.521541ms)
✔ proof: a fix may add a test to an existing test file (CLAUDE.md: new tests go in the feature's test file); only changing old lines asks (0.71675ms)
✔ auto-approve: spec → plan → plan check → build without ever waiting for you; the spec and plan can't ask (49.38325ms)
✔ auto-approve: a plan the check flags goes back to the planner, then is built anyway (43.613459ms)
✔ auto-approve: a plan check with no verdict, or no spec to check against, builds the plan (35.591667ms)
✔ auto-approve: a call that would ask you is denied at once and kept on record; without it, it waits (4.194084ms)
✔ auto-approve: a fix run that leaves something for you doesn't stop the ticket; the checks run again (41.19625ms)
✔ auto-approve with Planner decides off: neither the spec nor the plan can ask (10.685333ms)
✔ plan phase: read-only tools, and the final message becomes a plan waiting for review (54.063ms)
✔ approving the plan starts the build in a new session, from the plan, on the build model (3.838875ms)
✔ requesting changes re-runs planning with the feedback, still read-only (2.617541ms)
✔ cancelling while a plan waits closes the plan (3.156666ms)
✔ planning returns structured output: the plan and a proposed check command (1.750375ms)
✔ approving saves the command as edited; the build is checked and passes (46.603625ms)
✔ approving without a command field keeps the proposed one; an empty one turns checks off (24.9435ms)
✔ spec first: spec → changes → approved spec → plan (same session) → plan check passes → build (new session), without you (27.908083ms)
✔ a plan check that finds a gap, or returns no verdict, hands the plan to you (50.438542ms)
✔ cancelling a spec waiting for review (1.843542ms)
✔ a proposed split stops the ticket for you, on auto-approve too; a split of fewer than two parts is no split (9.124958ms)
✔ Split with no GitHub issue: the other parts start as lab tickets, the ticket narrows to its part, and its spec waits for you (3.406042ms)
✔ a split part keeps its parent's Planner decides off (1.626791ms)
✔ Keep as one: the spec is written again for the whole request, and a split it proposes again is not asked twice (1.988625ms)
✔ a plan you sent back comes back to you, not to the plan check (10.963917ms)
✔ a blocked plan skips the plan check and waits for you, on auto-approve too; it can't be approved, only sent back (28.460958ms)
✔ spec_review summary counts the spec's acceptance criteria (0.810166ms)
✔ plan schema and prompt include feature outputs (13.237542ms)
✔ the plan text includes the rendered visual check (6.206167ms)
✔ plan output stores the task list and plan.md shows it; the check prompt lists tasks from three items (1.963875ms)
✔ approving over the cap runs the next phase (12.473416ms)
✔ planCheckPrompt appends each plan output's check instructions (0.207458ms)
✔ the plan's CI-only list is shown in the plan text, kept in meta, and passed to the plan check (14.516792ms)
✔ editing the check command at approval keeps the CI-only list (18.494291ms)
✔ ticket 1a22, a34c: the spec never makes closing the issue a criterion, a request listing several things is a split, and the plan check flags a step that closes an issue (0.199125ms)
✔ who may ask: the spec always, the plan only with Planner decides off (21.76425ms)
✔ the first plan without a spec decides unless Planner decides is off (1.358167ms)
✔ a plan decision the check reports hands the plan to you, or back to the planner on auto-approve (15.803583ms)
✔ the step 09 note describes Planner decides (0.418583ms)
✔ proof: the build and item prompts carry your post-spec decisions, as the review prompt does (0.2765ms)
✔ proof: EXPLAIN_NOTE goes only to phases that can edit or run commands, and doesn't claim every edit is approved (3.25175ms)
✔ the split route answers 400 to a non-boolean split and 502 when splitting fails (1.062292ms)
✔ the plan prompt says a separate step writes the named tests first (0.049791ms)
✔ AC3: a five-item plan where no item lists AC3: the check reports it uncovered and the plan waits for you (5.609958ms)
✔ AC4: a five-item plan where item 2 has no check command: the problem names item 2 and the plan waits for you (2.507084ms)
✔ a check command with \| keeps the Checks row to two cells (0.684542ms)
✔ pipes, backslashes and trailing backslashes keep two cells (0.113792ms)
✔ a multi-line check command stays on one line (0.089875ms)
✔ no command shows none; a plain command is unchanged (0.07025ms)
✔ review.md: each round with its verdict and who reviewed (0.764083ms)
✔ review.md lists captured screens (0.107792ms)
✔ a passing build is reviewed in a new session, read-only, on the review tier; no blocking findings: done (97.491209ms)
✔ blocking findings go back to the build's session; a fix may change a test only with your approval; then it waits (87.380625ms)
✔ a stuck review after a balanced fix tries one fix on the strong tier with the same findings; stuck again, it stops for you (ticket 1a22) (71.677708ms)
✔ a stuck review after a fix on a strong build stops for you, as today: no strong round (21.512042ms)
✔ a stuck review with less budget left than one build run stops for you and says it didn't try strong (45.44925ms)
✔ a stuck review at the round limit fails as today: no strong round (18.715292ms)
✔ after a strong round that made progress, the next fix runs on the build tier again (74.085ms)
✔ a new cycle (a follow-up after the review) follows up on the last review and reads what changed since it (23.995583ms)
✔ on an open PR, a run that changed no code since the last passing review isn't reviewed or pushed: it goes back to watching (fbd2) (23.852958ms)
✔ a build that changed nothing isn't reviewed and waits for you, on auto-approve too; a reviewer without a findings list stops the ticket for you (18.02475ms)
✔ rowFindings: a criterion or planned test missing or changed blocks, and so does a criterion the review skipped (0.225083ms)
✔ a review that says 'nothing blocking' in prose still blocks on a missing criterion, and the build gets it to fix (3.481625ms)
✔ a fix run that leaves something for you stops at Needs you, instead of going round the checks and review again (ticket #67) (10.50925ms)
✔ visual text and blocking rule in prompt (0.113291ms)
✔ rowFindings: a planned test the previous round had and this one left out blocks (0.105292ms)
✔ followUp: severity keeps unless a reason is given; silence keeps it open (0.163542ms)
✔ followUp: a follow-up matches its finding by id, whatever the title (0.036458ms)
✔ judge: a planned test that is missing blocks even when reported or followed up as a suggestion, and a previous finding appears once (0.129542ms)
✔ renderReview: the previous round's follow-ups are shown with reasons and kept severities (0.094583ms)
✔ ticket #67 replayed: a planned test dropped from the rows and turned into a suggestion still blocks the next round (4.869333ms)
✔ rowFindings: an AC number mentioned in prose is not a criterion; only lines that define one are (0.220334ms)
✔ the reviewer's security flag is stored in meta.security (3.934833ms)
✔ the review's schema asks for security relevance with a reason (0.048542ms)
✔ every fix prompt has the run check a blocker again before listing it under Needs you (0.109084ms)
✔ ticket 7629: a decision you send after the spec reaches the next code review and the security review, and wins over the spec (5.04025ms)
✔ re-roll#294: the linked issue as GitHub has it now reaches the code and security reviews, and a failed read is said, not fatal (11.168ms)
✔ proof: a previous finding the reviewer reports again in other words is one finding, and a fix that fixed nothing is stuck (0.168125ms)
✔ the reviewer's context comes from the features (reviewContext): the docs, the issue and the screens land in the prompt as before; the first feature to give a part wins (16.264417ms)
✔ the review prompt carries the Tests first record (0.2305ms)
ℹ tests 117
ℹ suites 0
ℹ pass 113
ℹ fail 0
ℹ cancelled 0
ℹ skipped 4
ℹ todo 0
ℹ duration_ms 3949.561667
```

## Run 2

Command: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/testsfirst/*.test.ts test/features/checks/*.test.ts`

End of the output:

```
✔ no agreed command: the build finishes without checks (5.678667ms)
✔ failing checks go back to the agent, which fixes them in the same session (24.486041ms)
✔ only the last fix round escalates to the plan model (17.548458ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (41.527084ms)
✔ a timed-out check counts as failed (14.693209ms)
✔ cancelling while checks run stops them and cancels the ticket (2.443625ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (516.222208ms)
✔ treeOf: a same-size edit in the index's own second counts (racily clean) (230.468375ms)
✔ treeOf: works without an index and always cleans up (130.6ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (127.648667ms)
✔ a fix round that changes no files merges the base branch's newer commits and checks again (2096, d57d) (352.984916ms)
✔ the base merge runs once per chain: still failing on the same files after it, the rounds stop (380.448667ms)
✔ a base merge that conflicts stops the rounds and says the lab undid it (312.4545ms)
✔ mergeBaseInto: merges the base's newer commits, reports nothing new, and undoes a conflict (887.634792ms)
✔ a fix round that changes a file gets another round (285.426417ms)
✔ an unknown fingerprint (not a repo) never stops the rounds (25.617125ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (340.089ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (10.095708ms)
✔ a retry after the fix rounds are used up gets exactly one more fix round; its failure stops again (641.250125ms)
✔ retry is refused unless the checks failed (1.11425ms)
✔ cancelling a retry ends the ticket as cancelled (47.233959ms)
✔ checks_failed summary counts consecutive failures and detects the same error (1.224333ms)
✔ blockedHosts: the hosts a tool says the proxy refused; null when nothing was refused (0.234208ms)
✔ a check the sandbox's proxy refused stops for you: no fix run, and the error names the host (22.353583ms)
✔ a check command that couldn't start stops for you: no fix run, and the error quotes the line (ticket a34c), by its output or its exit code 127 in any language (19.698125ms)
✔ ciInstructions and ciCheckInstructions: the lab's OS and network, as set now (0.208791ms)
✔ renderCiOnly: no CI config, none, and listed steps (0.108542ms)
✔ parseCiOnly: tolerates junk (0.1005ms)
✔ verification.md lists CI-only steps after the check runs (0.353375ms)
✔ verification.md exists with only the CI-only list when no check ran (0.047125ms)
✔ verification.md is absent with no checks and no CI-only steps (0.033417ms)
✔ verification.md uses the approved plan's CI-only list, not a pending revision's (0.040167ms)
✔ renderVerification: a Tests first section, also when no check ran (0.033292ms)
✔ the plan's CI instructions follow VERIFY_ALLOWED_DOMAINS as it changes (2.4005ms)
﹣ checks get a private HOME and none of your other env vars (1.315417ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-NBE8uT/srt-mux-66569-0.sock

﹣ checks get ANDROID_HOME and can read the SDK it names (0.063542ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-NBE8uT/srt-mux-66569-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.051917ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-NBE8uT/srt-mux-66569-0.sock

﹣ proof: one ticket's check can't plant files in another ticket's check HOME (0.045167ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-NBE8uT/srt-mux-66569-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (2.638583ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (1.135416ms)
✔ proof: a fix may add a test to an existing test file (CLAUDE.md: new tests go in the feature's test file); only changing old lines asks (1.166209ms)
✔ the test step runs in a fresh session between the plan and the build (628.311333ms)
✔ the test step writes tests only (213.701459ms)
✔ skips: no check command (118.222042ms)
✔ skips: no tests to write (163.067417ms)
✔ skips: item by item (165.151875ms)
✔ every test fails: one run per command, one commit before the build (908.227583ms)
✔ a passing test goes back to the test step (734.416208ms)
✔ still passing after 2 send-backs: Needs you, reply, build anyway (1111.988875ms)
✔ still passing on auto-approve builds anyway, without asking (927.072583ms)
✔ a shared command runs once; a failing run checks all together, a passing one sends all back (1435.035125ms)
✔ couldn't run: a timeout goes back; a blocked host or a command that can't start doesn't (2310.589292ms)
✔ committed tests are protected in the build; other test files are not (1401.72125ms)
✔ after the checks pass, each test-first command runs again; a failure is a fix round (1261.972292ms)
✔ a failed test-step run stops at Failed and a retry resumes the test step (292.188917ms)
ℹ tests 55
ℹ suites 0
ℹ pass 51
ℹ fail 0
ℹ cancelled 0
ℹ skipped 4
ℹ todo 0
ℹ duration_ms 12038.777375
```

## Run 3

Command: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/testsfirst/*.test.ts test/features/checks/*.test.ts`

End of the output:

```
✔ no agreed command: the build finishes without checks (4.388916ms)
✔ failing checks go back to the agent, which fixes them in the same session (13.82925ms)
✔ only the last fix round escalates to the plan model (10.071291ms)
✔ after maxFixRounds failed fixes the ticket waits for you; a message starts a fresh round (24.401083ms)
✔ a timed-out check counts as failed (7.407375ms)
✔ cancelling while checks run stops them and cancels the ticket (1.869417ms)
✔ treeOf: changes with tracked and new files, not with ignored ones or the agent's index (263.710958ms)
✔ treeOf: a same-size edit in the index's own second counts (racily clean) (155.904917ms)
✔ treeOf: works without an index and always cleans up (91.202167ms)
✔ a fix round that changes no files stops the rounds: it would fail the same way (141.869584ms)
✔ a fix round that changes no files merges the base branch's newer commits and checks again (2096, d57d) (184.552292ms)
✔ the base merge runs once per chain: still failing on the same files after it, the rounds stop (195.338833ms)
✔ a base merge that conflicts stops the rounds and says the lab undid it (155.392459ms)
✔ mergeBaseInto: merges the base's newer commits, reports nothing new, and undoes a conflict (631.203542ms)
✔ a fix round that changes a file gets another round (233.375833ms)
✔ an unknown fingerprint (not a repo) never stops the rounds (10.861625ms)
✔ after the rounds stop, your message gets a fix round even if nothing changed: you may have fixed the environment (216.714042ms)
✔ retry runs the agreed checks again without an agent run: a pass moves on (6.948208ms)
✔ a retry after the fix rounds are used up gets exactly one more fix round; its failure stops again (306.713666ms)
✔ retry is refused unless the checks failed (1.150417ms)
✔ cancelling a retry ends the ticket as cancelled (35.509833ms)
✔ checks_failed summary counts consecutive failures and detects the same error (1.771209ms)
✔ blockedHosts: the hosts a tool says the proxy refused; null when nothing was refused (0.261833ms)
✔ a check the sandbox's proxy refused stops for you: no fix run, and the error names the host (6.023208ms)
✔ a check command that couldn't start stops for you: no fix run, and the error quotes the line (ticket a34c), by its output or its exit code 127 in any language (9.177416ms)
✔ ciInstructions and ciCheckInstructions: the lab's OS and network, as set now (0.237541ms)
✔ renderCiOnly: no CI config, none, and listed steps (0.11025ms)
✔ parseCiOnly: tolerates junk (0.100958ms)
✔ verification.md lists CI-only steps after the check runs (0.352792ms)
✔ verification.md exists with only the CI-only list when no check ran (0.048291ms)
✔ verification.md is absent with no checks and no CI-only steps (0.033292ms)
✔ verification.md uses the approved plan's CI-only list, not a pending revision's (0.040083ms)
✔ renderVerification: a Tests first section, also when no check ran (0.032375ms)
✔ the plan's CI instructions follow VERIFY_ALLOWED_DOMAINS as it changes (0.769209ms)
﹣ checks get a private HOME and none of your other env vars (0.403208ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-DQidOR/srt-mux-89805-0.sock

﹣ checks get ANDROID_HOME and can read the SDK it names (0.064583ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-DQidOR/srt-mux-89805-0.sock

﹣ the lab's data folder stays unreadable even outside home: lab.db, other tickets' worktrees (0.056458ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-DQidOR/srt-mux-89805-0.sock

﹣ proof: one ticket's check can't plant files in another ticket's check HOME (0.045292ms) # no sandbox here: The check sandbox can't start:
- listen EPERM: operation not permitted /tmp/claude/sdlt-DQidOR/srt-mux-89805-0.sock

✔ changesTest: test folders and the usual test names, case-sensitive; only Edit and Write (7.14525ms)
✔ changesTest: a fix may create a new test file (the test a review says is missing), not rewrite or edit one (1.598667ms)
✔ proof: a fix may add a test to an existing test file (CLAUDE.md: new tests go in the feature's test file); only changing old lines asks (0.887833ms)
✔ the test step runs in a fresh session between the plan and the build (347.605542ms)
✔ the test step writes tests only (146.217792ms)
✔ skips: no check command (85.941042ms)
✔ skips: no tests to write (183.005666ms)
✔ skips: item by item (103.326041ms)
✔ every test fails: one run per command, one commit before the build (448.108208ms)
✔ a passing test goes back to the test step (485.492625ms)
✔ still passing after 2 send-backs: Needs you, reply, build anyway (704.121084ms)
✔ still passing on auto-approve builds anyway, without asking (440.23475ms)
✔ a shared command runs once; a failing run checks all together, a passing one sends all back (795.93975ms)
✔ couldn't run: a timeout goes back; a blocked host or a command that can't start doesn't (1484.209083ms)
✔ committed tests are protected in the build; other test files are not (699.820375ms)
✔ after the checks pass, each test-first command runs again; a failure is a fix round (989.346042ms)
✔ a failed test-step run stops at Failed and a retry resumes the test step (283.201ms)
ℹ tests 55
ℹ suites 0
ℹ pass 51
ℹ fail 0
ℹ cancelled 0
ℹ skipped 4
ℹ todo 0
ℹ duration_ms 7513.684042
```

## CI only

Steps CI runs that the lab's checks can't:

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; checks here run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with its own sandbox install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): network, fetches the base branch from github.com and queries advisories
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): network, needs Playwright's Chromium download (playwright CDN) and Linux sandbox packages
- `nightly report (gh issue create/comment/close)` (test.yml / nightly-report; nightly): needs secrets, uses github.token
- `node ci/eval-reminder.ts` (evals.yml / reminder; pull request): needs secrets, uses GH_TOKEN to set a commit status
- `dependabot auto-merge` (dependabot.yml / auto-merge; pull request): needs secrets, uses secrets.CI_PAT
