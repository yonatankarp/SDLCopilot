# Verification: Tests first: a test step writes failing tests before the build

| # | Time | Check | Round | Result | Exit | Duration |
|---|---|---|---|---|---|---|
| 1 | 2026-12-27 17:22:08 UTC | item 1 | build | passed | 0 | 4.9s |
| 2 | 2026-12-27 17:30:24 UTC | item 2 | build | passed | 0 | 12.7s |
| 3 | 2026-12-27 17:30:57 UTC | item 3 | build | passed | 0 | 8.1s |
| 4 | 2026-12-27 17:38:56 UTC | item 4 | build | failed | 1 | 193.1s |
| 5 | 2026-12-27 17:41:48 UTC | item 4 | after fix 1 | failed | 1 | 117.5s |
| 6 | 2026-12-27 17:43:58 UTC | item 4 | after fix 2 | passed | 0 | 111.9s |
| 7 | 2026-12-27 17:45:40 UTC | full check | build | passed | 0 | 101.6s |
| 8 | 2026-12-27 18:07:18 UTC | full check | build | passed | 0 | 106.4s |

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

## Run 4

Command: `npx tsc && npm test`

End of the output:

```
 running keep the watch past the limit, up to 24 hours (1146.832208ms)
✔ a gave-up watch after GitHub errors says the last error (1040.402375ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (2406.6165ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (1107.901542ms)
✔ an open failure ticket pauses lab merges into that branch with one note (810.527666ms)
✔ a paused PR still gets comment and CI-fix runs (4487.163917ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (2812.555ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (2937.085666ms)
✔ cancelling the failure ticket resumes merging (2861.766209ms)
✔ a later green commit on the base branch ends the pause (2701.961208ms)
✔ the pause covers only that repo and branch (5322.849708ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (1403.119291ms)
✔ risky: a docs-only PR merges as before (1718.002583ms)
✔ risky: RISKY_PATHS="" turns the hold off (1653.447292ms)
✔ risky: custom globs replace the defaults (4183.853292ms)
✔ risky: a rename away from a risky path is held (1287.816083ms)
✔ risky: only the PR's own files count, not files from merging the base (2455.210584ms)
✔ risky: unreadable files never merge; a later good read does (1456.085875ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (2129.976083ms)
✔ risky: reverting the risky file lets it auto-merge (1228.59675ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (2654.081666ms)
✔ risky: Merge of a held PR waits only for the required checks, like the lab's own merge (1130.805334ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (881.024083ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (914.673709ms)
✔ risky: Merge refuses when the head moved since the hold (991.883917ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (1043.536167ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (5119.4855ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (4947.570417ms)
✔ risky: the board line says it waits for you instead of merges when green (4214.669458ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (1797.723208ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (1802.3065ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (878.431292ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (1317.344542ms)
✔ beforeOf (0.5665ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.089416ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.184833ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (953.366709ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (4552.587958ms)
✔ item 3 check fails: a fix in its session, then item 4 (4505.086208ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (5094.176625ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (3062.772167ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (2529.3945ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (3347.848042ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (4087.325125ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3329.610875ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (2661.678125ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (4755.833167ms)
✔ noteOf: the first paragraph, cut at 300 characters, with its Decided section (0.860375ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (48.087833ms)
✔ the test step runs in a fresh session between the plan and the build (801.201ms)
✔ the test step writes tests only (435.4635ms)
✔ skips: no check command (187.132416ms)
✔ skips: no tests to write (430.112792ms)
✔ skips: item by item (244.701917ms)
✔ every test fails: one run per command, one commit before the build (906.383459ms)
✔ a passing test goes back to the test step (927.325875ms)
✔ still passing after 2 send-backs: Needs you, reply, build anyway (1300.869917ms)
✔ still passing on auto-approve builds anyway, without asking (905.010792ms)
✔ a shared command runs once; a failing run checks all together, a passing one sends all back (1407.043625ms)
✔ couldn't run: a timeout goes back; a blocked host or a command that can't start doesn't (2571.229792ms)
✔ committed tests are protected in the build; other test files are not (1333.593959ms)
✔ after the checks pass, each test-first command runs again; a failure is a fix round (1405.336583ms)
✔ a failed test-step run stops at Failed and a retry resumes the test step (311.896458ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (2.574417ms)
✔ npm ci installs into the worktree; a missing tool says so (2625.214625ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (189.524333ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (498.374ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.276792ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.361ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.157917ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.337292ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (552.565667ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1493.859541ms)
✔ sync git chains block the event loop when each git call is slow (a loaded CI runner) (565.305167ms)
✔ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (1537.829375ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (723.821ms)
✔ a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed (365.076042ms)
✔ after GitHub's default branch is renamed, a new ticket starts from the new default branch (897.391625ms)
✔ a new ticket's Planner decides: on unless turned off, and on with Auto-approve (1278.374541ms)
✔ proof: two follow-ups sent at once start one run, not two (1145.770708ms)
✔ proof: Continue on a ticket at its cost cap still works after a restart (189.854666ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (928.263042ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.266584ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (429.337625ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (1.644042ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (737.051166ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (966.336ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (1008.439917ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (2171.151542ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (596.465917ms)
✔ prerequisites: Windows skips everything (AC25) (1.689708ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.311542ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.184208ms)
✔ prerequisites: Linux desktop names each missing tool (0.355292ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.200709ms)
✔ prerequisites: web and terminal need the lab's chromium (0.18ms)
✔ a missing prerequisite skips without running anything (2.920291ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (6.920792ms)
✔ a driver that wrote no result is a failure with the sandbox output (1.94525ms)
✔ a timeout is reported as one (1.423625ms)
✔ the driver's result is returned with absolute file paths (96.284ms)
✔ proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read (114.264208ms)
✔ two darwin desktop captures run one after the other (AC6) (118.222792ms)
✔ web captures on darwin are not queued (33.32925ms)
✔ the sandbox can read the folder playwright-core loads from (1.277333ms)
✔ the base checkout runs none of the repo's git hooks (526.851792ms)
✔ a valid visual check parses unchanged and renders for approval (0.919875ms)
✔ skip, malformed and view-less checks are skips with a reason (0.153083ms)
✔ touchesUi matches globs against changed files (3.842708ms)
✔ web: 2 views × 2 schemes = 4 shots (3.714166ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (20.956542ms)
✔ mac desktop captures only the window (35.500583ms)
✔ android uses uimode, screencap, emu kill (1.20625ms)
✔ terminal renders at size (2.613292ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (2.130875ms)
✔ stop runs on success, failure and timeout (1.853042ms)
✔ windows and iOS on Linux fail every shot without starting anything (1.002833ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (3.020042ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (8.213125ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.354625ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (5.427667ms)
✔ the base is captured once for the same commit and config (8.775291ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (4.969208ms)
✔ a view that is gone from the branch is 'removed' with its before image (10.145917ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (6.188084ms)
✔ AC23: the route serves the latest images as data URLs (8.484541ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.286542ms)
✔ the reviewer is told which views were captured, and how to look at them (8.947417ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (316.35725ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (0.972ms)
✔ cursor moves place text (1.097625ms)
✔ erasing line and display (0.219ms)
✔ the alternate screen shows its own content and restores the main one (0.115042ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.126292ms)
ℹ tests 742
ℹ suites 0
ℹ pass 725
ℹ fail 3
ℹ cancelled 0
ℹ skipped 14
ℹ todo 0
ℹ duration_ms 191838.454834

✖ failing tests:

test at test/core/app.test.ts:105:1
✖ settings saved in the app override the environment's, DATA_DIR excepted, and apply at once (45.64925ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    {
      plancheck: 'Plan check',
  +   tests: 'Tests first'
    }
  
      at file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my62yu9y-4476/test/core/app.test.ts:124:14
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async quietly (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my62yu9y-4476/test/core/app.test.ts:23:16)
      at async TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my62yu9y-4476/test/core/app.test.ts:108:3)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: { plancheck: 'Plan check', tests: 'Tests first' },
    expected: { plancheck: 'Plan check' },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at test/core/architecture.test.ts:37:1
✖ server: the core imports no feature; a feature imports only the core and itself (11.365584ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
  + [
  +   'src/features/testsfirst/index.ts (testsfirst) imports src/features/artifacts/artifacts.ts',
  +   'src/features/testsfirst/index.ts (testsfirst) imports src/features/checks/tests.ts',
  +   'src/features/testsfirst/index.ts (testsfirst) imports src/features/checks/sandbox.ts',
  +   'src/features/testsfirst/prompts.ts (testsfirst) imports src/features/checks/index.ts',
  +   'src/features/testsfirst/prompts.ts (testsfirst) imports src/features/checks/sandbox.ts',
  +   'src/features/testsfirst/prompts.ts (testsfirst) imports src/features/gates/prompts.ts'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my62yu9y-4476/test/core/architecture.test.ts:38:10)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: [ 'src/features/testsfirst/index.ts (testsfirst) imports src/features/artifacts/artifacts.ts', 'src/features/testsfirst/index.ts (testsfirst) imports src/features/checks/tests.ts', 'src/features/testsfirst/index.ts (testsfirst) imports src/features/checks/sandbox.ts', 'src/features/testsfirst/prompts.ts (testsfirst) imports src/features/checks/index.ts', 'src/features/testsfirst/prompts.ts (testsfirst) imports src/features/checks/sandbox.ts', 'src/features/testsfirst/prompts.ts (testsfirst) imports src/features/gates/prompts.ts' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at test/core/ui-style.test.ts:14:1
✖ feature and core stylesheets use tokens, not raw colours (3.447333ms)
  AssertionError [ERR_ASSERTION]: public/css/features/testsfirst.css
      at TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my62yu9y-4476/test/core/ui-style.test.ts:16:12)
      at Test.runInAsyncScope (node:async_hooks:226:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '.item.testsfirst.pass { box-shadow: var(--shadow), inset 3px 0 0 var(--tone-success); }\n.item.testsfirst.fail { box-shadow: var(--shadow), inset 3px 0 0 var(--accent); }\n.tests-row { padding: 8px 12px; margin: 6px 0; border-radius: 8px; background: var(--surface-2, rgba(127, 127, 127, 0.08)); }\n.tests-row code { margin-left: 4px; }\n',
    expected: /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i,
    operator: 'doesNotMatch',
    diff: 'simple'
  }
```

## Run 5

Command: `npx tsc && npm test`

End of the output:

```
 only people with write access, not bots, each comment once (1192.250292ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (762.863083ms)
✔ proof: a reviewer's CHANGES_REQUESTED stops the auto-merge, even with CI green, and waits for you (603.439625ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (785.469708ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (757.503042ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1066.45675ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1617.011917ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (3026.185916ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1526.015334ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.356666ms)
✔ an open PR's CI is kept per check, with when it was read (745.923458ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (328.882292ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (684.314792ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.181375ms)
✔ the PR line: review, CI count and merging, each left out when unknown (659.18125ms)
✔ the PR's opening time is kept across polls (783.262542ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (966.91975ms)
✔ the PR description, from the features' parts, is as before: the issue's Closes line, the Screenshots section, the audit trail's footer (913.086167ms)
✔ a push to an open PR updates only the Screenshots section (1673.360417ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (1149.821917ms)
✔ a closed PR deletes the ticket's image branch, here and on GitHub (1086.195792ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (1028.444584ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (773.525708ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (781.097709ms)
Reading main of /private/tmp/claude/sdlt-oZzHg0/lab-ship-dUHu3E/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (798.891375ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (800.345541ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (1574.356083ms)
✔ pending checks hold the decision even when one has failed (794.4555ms)
✔ no CI on the merge commit gives up after the default 120 minutes (770.709583ms)
✔ checks still running keep the watch past the limit, up to 24 hours (789.63875ms)
✔ a gave-up watch after GitHub errors says the last error (802.856125ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (1243.504542ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (983.965083ms)
✔ an open failure ticket pauses lab merges into that branch with one note (656.90225ms)
✔ a paused PR still gets comment and CI-fix runs (2031.525333ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (746.188375ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (766.160333ms)
✔ cancelling the failure ticket resumes merging (764.90625ms)
✔ a later green commit on the base branch ends the pause (777.047208ms)
✔ the pause covers only that repo and branch (2326.253958ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (642.772667ms)
✔ risky: a docs-only PR merges as before (777.498083ms)
✔ risky: RISKY_PATHS="" turns the hold off (857.01375ms)
✔ risky: custom globs replace the defaults (2124.550958ms)
✔ risky: a rename away from a risky path is held (659.829208ms)
✔ risky: only the PR's own files count, not files from merging the base (1343.817917ms)
✔ risky: unreadable files never merge; a later good read does (853.4245ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1151.223ms)
✔ risky: reverting the risky file lets it auto-merge (797.516959ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1576.852167ms)
✔ risky: Merge of a held PR waits only for the required checks, like the lab's own merge (782.94425ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (749.931583ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (791.577958ms)
✔ risky: Merge refuses when the head moved since the hold (833.00775ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (769.557542ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (2791.957584ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1441.018ms)
✔ risky: the board line says it waits for you instead of merges when green (1201.397625ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (741.537042ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (1382.500875ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (709.47925ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (1016.693459ms)
✔ beforeOf (0.518792ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.084375ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.97025ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (829.741208ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (4505.307083ms)
✔ item 3 check fails: a fix in its session, then item 4 (4595.201333ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (5846.449292ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (3567.429209ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (2269.50625ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (2836.189792ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (2792.629875ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3131.580167ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (3018.044ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (4647.247625ms)
✔ noteOf: the first paragraph, cut at 300 characters, with its Decided section (1.462458ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.208375ms)
✔ the test step runs in a fresh session between the plan and the build (778.483083ms)
✔ the test step writes tests only (340.351334ms)
✔ skips: no check command (171.662208ms)
✔ skips: no tests to write (438.622583ms)
✔ skips: item by item (173.253916ms)
✔ every test fails: one run per command, one commit before the build (975.681708ms)
✔ a passing test goes back to the test step (935.860333ms)
✔ still passing after 2 send-backs: Needs you, reply, build anyway (1532.401958ms)
✔ still passing on auto-approve builds anyway, without asking (968.495917ms)
✔ a shared command runs once; a failing run checks all together, a passing one sends all back (1361.004667ms)
✔ couldn't run: a timeout goes back; a blocked host or a command that can't start doesn't (2546.462583ms)
✔ committed tests are protected in the build; other test files are not (1313.580583ms)
✔ after the checks pass, each test-first command runs again; a failure is a fix round (1590.379958ms)
✔ a failed test-step run stops at Failed and a retry resumes the test step (341.74825ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (6.971208ms)
✔ npm ci installs into the worktree; a missing tool says so (820.073333ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (139.482208ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (413.850708ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.500791ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.455792ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.190291ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.400125ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (375.213209ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1537.158625ms)
✔ sync git chains block the event loop when each git call is slow (a loaded CI runner) (699.445292ms)
✔ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (1559.081291ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (784.978375ms)
✔ a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed (317.569917ms)
✔ after GitHub's default branch is renamed, a new ticket starts from the new default branch (846.662792ms)
✔ a new ticket's Planner decides: on unless turned off, and on with Auto-approve (1309.408ms)
✔ proof: two follow-ups sent at once start one run, not two (1104.227458ms)
✔ proof: Continue on a ticket at its cost cap still works after a restart (237.103542ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (856.070083ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.268125ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (460.276125ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.4875ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (654.932625ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (1125.99275ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (992.584ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (2135.003209ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (502.267125ms)
✔ prerequisites: Windows skips everything (AC25) (0.63625ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.100292ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.076291ms)
✔ prerequisites: Linux desktop names each missing tool (0.139416ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.062792ms)
✔ prerequisites: web and terminal need the lab's chromium (0.062375ms)
✔ a missing prerequisite skips without running anything (1.2855ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (2.577375ms)
✔ a driver that wrote no result is a failure with the sandbox output (1.953208ms)
✔ a timeout is reported as one (1.01ms)
✔ the driver's result is returned with absolute file paths (2.033375ms)
✔ proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read (3.23475ms)
✔ two darwin desktop captures run one after the other (AC6) (67.7165ms)
✔ web captures on darwin are not queued (33.636125ms)
✔ the sandbox can read the folder playwright-core loads from (1.728916ms)
✔ the base checkout runs none of the repo's git hooks (578.833875ms)
✔ a valid visual check parses unchanged and renders for approval (0.929625ms)
✔ skip, malformed and view-less checks are skips with a reason (0.151333ms)
✔ touchesUi matches globs against changed files (1.725417ms)
✔ web: 2 views × 2 schemes = 4 shots (2.312042ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (1.41975ms)
✔ mac desktop captures only the window (0.605625ms)
✔ android uses uimode, screencap, emu kill (0.925625ms)
✔ terminal renders at size (1.529125ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (1.265125ms)
✔ stop runs on success, failure and timeout (1.185083ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.4975ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (3.067875ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (10.79725ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.33575ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (87.285292ms)
✔ the base is captured once for the same commit and config (10.658292ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (5.79025ms)
✔ a view that is gone from the branch is 'removed' with its before image (6.854416ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (4.918416ms)
✔ AC23: the route serves the latest images as data URLs (10.333209ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.418166ms)
✔ the reviewer is told which views were captured, and how to look at them (6.468584ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (182.081333ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (8.99375ms)
✔ cursor moves place text (0.347375ms)
✔ erasing line and display (0.2155ms)
✔ the alternate screen shows its own content and restores the main one (0.110292ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.139792ms)
ℹ tests 742
ℹ suites 0
ℹ pass 727
ℹ fail 1
ℹ cancelled 0
ℹ skipped 14
ℹ todo 0
ℹ duration_ms 116657.235709

✖ failing tests:

test at test/core/app.test.ts:105:1
✖ settings saved in the app override the environment's, DATA_DIR excepted, and apply at once (31.406125ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    {
      plancheck: 'Plan check',
  +   tests: 'Tests first'
    }
  
      at file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my62yu9y-4476/test/core/app.test.ts:124:14
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async quietly (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my62yu9y-4476/test/core/app.test.ts:23:16)
      at async TestContext.<anonymous> (file:///Users/yonatankarp-rudin/.sdlcopilot/worktrees/t-my62yu9y-4476/test/core/app.test.ts:108:3)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: { plancheck: 'Plan check', tests: 'Tests first' },
    expected: { plancheck: 'Plan check' },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
```

## Run 6

Command: `npx tsc && npm test`

End of the output:

```
s the merge (2631.063375ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1665.141958ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1189.203958ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1064.398709ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (800.620333ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (1070.276208ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1381.695708ms)
✔ a PR run over the cap is held and doesn't count (680.049583ms)
✔ CI still running, or no CI at all: the lab waits and never merges (702.199292ms)
✔ a pending check GitHub doesn't require (a reminder status) doesn't hold the merge once every required check passed (909.038333ms)
✔ with no required checks (or gh can't tell), every check counts: a pending one holds the merge (659.590708ms)
✔ review comments: only people with write access, not bots, each comment once (1445.021166ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (1017.579708ms)
✔ proof: a reviewer's CHANGES_REQUESTED stops the auto-merge, even with CI green, and waits for you (652.935042ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (800.522417ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (849.683542ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1138.910791ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1500.058625ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (4221.811833ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (3380.952042ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.565833ms)
✔ an open PR's CI is kept per check, with when it was read (1394.250083ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (712.008167ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (1350.150416ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.386292ms)
✔ the PR line: review, CI count and merging, each left out when unknown (1189.801333ms)
✔ the PR's opening time is kept across polls (1298.146458ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (1276.463084ms)
✔ the PR description, from the features' parts, is as before: the issue's Closes line, the Screenshots section, the audit trail's footer (1012.388ms)
✔ a push to an open PR updates only the Screenshots section (2020.198708ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (1415.419834ms)
✔ a closed PR deletes the ticket's image branch, here and on GitHub (1285.904166ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (1047.142833ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (799.365666ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (839.917584ms)
Reading main of /private/tmp/claude/sdlt-J52pSA/lab-ship-X2YOV5/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (820.339042ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (793.618625ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (1506.311833ms)
✔ pending checks hold the decision even when one has failed (792.6235ms)
✔ no CI on the merge commit gives up after the default 120 minutes (754.374417ms)
✔ checks still running keep the watch past the limit, up to 24 hours (768.989125ms)
✔ a gave-up watch after GitHub errors says the last error (727.497917ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (1258.572875ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (872.77125ms)
✔ an open failure ticket pauses lab merges into that branch with one note (700.865584ms)
✔ a paused PR still gets comment and CI-fix runs (2154.71025ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (841.8585ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (880.093667ms)
✔ cancelling the failure ticket resumes merging (768.166375ms)
✔ a later green commit on the base branch ends the pause (819.559583ms)
✔ the pause covers only that repo and branch (2343.412875ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (627.82625ms)
✔ risky: a docs-only PR merges as before (748.141792ms)
✔ risky: RISKY_PATHS="" turns the hold off (830.967125ms)
✔ risky: custom globs replace the defaults (2005.942583ms)
✔ risky: a rename away from a risky path is held (608.585125ms)
✔ risky: only the PR's own files count, not files from merging the base (1314.242084ms)
✔ risky: unreadable files never merge; a later good read does (930.072334ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1118.306959ms)
✔ risky: reverting the risky file lets it auto-merge (826.627541ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1542.7645ms)
✔ risky: Merge of a held PR waits only for the required checks, like the lab's own merge (772.281916ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (787.695958ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (766.9975ms)
✔ risky: Merge refuses when the head moved since the hold (776.671792ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (788.072ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (2928.641209ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1437.525083ms)
✔ risky: the board line says it waits for you instead of merges when green (1244.641083ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (819.982875ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (1410.106709ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (654.330917ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (1016.965041ms)
✔ beforeOf (0.491375ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.0855ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (1.18975ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (830.951584ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (3325.007041ms)
✔ item 3 check fails: a fix in its session, then item 4 (2802.5585ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (2812.764834ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1360.064667ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1135.902375ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1284.03975ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1462.603916ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (2555.641458ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (1906.744708ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (3689.192583ms)
✔ noteOf: the first paragraph, cut at 300 characters, with its Decided section (0.846583ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (2.367791ms)
✔ the test step runs in a fresh session between the plan and the build (458.900375ms)
✔ the test step writes tests only (290.509458ms)
✔ skips: no check command (155.668917ms)
✔ skips: no tests to write (335.968958ms)
✔ skips: item by item (156.270875ms)
✔ every test fails: one run per command, one commit before the build (694.663084ms)
✔ a passing test goes back to the test step (776.446375ms)
✔ still passing after 2 send-backs: Needs you, reply, build anyway (847.922291ms)
✔ still passing on auto-approve builds anyway, without asking (557.862958ms)
✔ a shared command runs once; a failing run checks all together, a passing one sends all back (916.088417ms)
✔ couldn't run: a timeout goes back; a blocked host or a command that can't start doesn't (1501.612667ms)
✔ committed tests are protected in the build; other test files are not (736.659625ms)
✔ after the checks pass, each test-first command runs again; a failure is a fix round (656.061166ms)
✔ a failed test-step run stops at Failed and a retry resumes the test step (167.320083ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (3.001458ms)
✔ npm ci installs into the worktree; a missing tool says so (709.243708ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (132.695459ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (281.575708ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.695125ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.355541ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.181583ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.36825ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (228.251ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1449.741542ms)
✔ sync git chains block the event loop when each git call is slow (a loaded CI runner) (511.374084ms)
✔ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (917.385416ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (458.760709ms)
✔ a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed (180.8205ms)
✔ after GitHub's default branch is renamed, a new ticket starts from the new default branch (488.908542ms)
✔ a new ticket's Planner decides: on unless turned off, and on with Auto-approve (577.240083ms)
✔ proof: two follow-ups sent at once start one run, not two (668.599708ms)
✔ proof: Continue on a ticket at its cost cap still works after a restart (113.802ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (643.554917ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.272334ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (389.36125ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.70975ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (455.328917ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (613.098875ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (556.334292ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (1373.561209ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (353.6805ms)
✔ prerequisites: Windows skips everything (AC25) (0.652208ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.101208ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.079625ms)
✔ prerequisites: Linux desktop names each missing tool (0.157584ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.076083ms)
✔ prerequisites: web and terminal need the lab's chromium (0.067542ms)
✔ a missing prerequisite skips without running anything (1.248916ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (2.469792ms)
✔ a driver that wrote no result is a failure with the sandbox output (0.921541ms)
✔ a timeout is reported as one (0.957833ms)
✔ the driver's result is returned with absolute file paths (1.241208ms)
✔ proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read (1.850333ms)
✔ two darwin desktop captures run one after the other (AC6) (67.14075ms)
✔ web captures on darwin are not queued (35.315583ms)
✔ the sandbox can read the folder playwright-core loads from (1.60875ms)
✔ the base checkout runs none of the repo's git hooks (435.5375ms)
✔ a valid visual check parses unchanged and renders for approval (0.965458ms)
✔ skip, malformed and view-less checks are skips with a reason (0.154208ms)
✔ touchesUi matches globs against changed files (3.220542ms)
✔ web: 2 views × 2 schemes = 4 shots (3.204125ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (0.882667ms)
✔ mac desktop captures only the window (0.686375ms)
✔ android uses uimode, screencap, emu kill (1.223834ms)
✔ terminal renders at size (1.573417ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (2.030042ms)
✔ stop runs on success, failure and timeout (1.008042ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.481667ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (3.459ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (8.602917ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.274917ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (6.101666ms)
✔ the base is captured once for the same commit and config (9.948333ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (4.531708ms)
✔ a view that is gone from the branch is 'removed' with its before image (5.311625ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (5.708708ms)
✔ AC23: the route serves the latest images as data URLs (6.392ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.298458ms)
✔ the reviewer is told which views were captured, and how to look at them (7.698791ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (97.007083ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (1.032625ms)
✔ cursor moves place text (0.93475ms)
✔ erasing line and display (0.197834ms)
✔ the alternate screen shows its own content and restores the main one (0.108458ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.119625ms)
ℹ tests 742
ℹ suites 0
ℹ pass 728
ℹ fail 0
ℹ cancelled 0
ℹ skipped 14
ℹ todo 0
ℹ duration_ms 111246.52375
```

## Run 7

Command: `npx tsc && npm test`

End of the output:

```
it, the lab pushes the merge (1808.796417ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1538.637ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1335.541625ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (994.980584ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (739.807459ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (957.360875ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1090.165917ms)
✔ a PR run over the cap is held and doesn't count (602.4415ms)
✔ CI still running, or no CI at all: the lab waits and never merges (625.179625ms)
✔ a pending check GitHub doesn't require (a reminder status) doesn't hold the merge once every required check passed (885.937917ms)
✔ with no required checks (or gh can't tell), every check counts: a pending one holds the merge (625.101458ms)
✔ review comments: only people with write access, not bots, each comment once (1252.686334ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (742.893833ms)
✔ proof: a reviewer's CHANGES_REQUESTED stops the auto-merge, even with CI green, and waits for you (588.312875ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (748.624208ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (809.977458ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1082.27775ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1492.150667ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (2516.501792ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1272.758333ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.331ms)
✔ an open PR's CI is kept per check, with when it was read (623.882209ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (276.003042ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (637.45475ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.156417ms)
✔ the PR line: review, CI count and merging, each left out when unknown (619.579708ms)
✔ the PR's opening time is kept across polls (719.886666ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (865.228125ms)
✔ the PR description, from the features' parts, is as before: the issue's Closes line, the Screenshots section, the audit trail's footer (859.620083ms)
✔ a push to an open PR updates only the Screenshots section (1562.860708ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (1065.117583ms)
✔ a closed PR deletes the ticket's image branch, here and on GitHub (995.740833ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (874.237625ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (736.514125ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (745.991375ms)
Reading main of /private/tmp/claude/sdlt-1xTGET/lab-ship-1LScK3/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (755.858583ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (761.344875ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (1484.147416ms)
✔ pending checks hold the decision even when one has failed (737.455292ms)
✔ no CI on the merge commit gives up after the default 120 minutes (731.282375ms)
✔ checks still running keep the watch past the limit, up to 24 hours (746.466333ms)
✔ a gave-up watch after GitHub errors says the last error (749.137542ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (1260.6175ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (832.328917ms)
✔ an open failure ticket pauses lab merges into that branch with one note (661.424333ms)
✔ a paused PR still gets comment and CI-fix runs (2033.9775ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (782.491833ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (798.554792ms)
✔ cancelling the failure ticket resumes merging (782.427791ms)
✔ a later green commit on the base branch ends the pause (794.5465ms)
✔ the pause covers only that repo and branch (2285.605708ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (644.272708ms)
✔ risky: a docs-only PR merges as before (786.224167ms)
✔ risky: RISKY_PATHS="" turns the hold off (781.272959ms)
✔ risky: custom globs replace the defaults (2036.089875ms)
✔ risky: a rename away from a risky path is held (603.70075ms)
✔ risky: only the PR's own files count, not files from merging the base (1243.215291ms)
✔ risky: unreadable files never merge; a later good read does (755.557292ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1042.89425ms)
✔ risky: reverting the risky file lets it auto-merge (726.033875ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1458.658833ms)
✔ risky: Merge of a held PR waits only for the required checks, like the lab's own merge (740.378042ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (717.685208ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (726.700792ms)
✔ risky: Merge refuses when the head moved since the hold (750.423042ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (747.228334ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (2729.125083ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1405.110625ms)
✔ risky: the board line says it waits for you instead of merges when green (1185.889834ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (715.683375ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (1332.658417ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (620.461792ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (976.532208ms)
✔ beforeOf (0.528708ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.088458ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.173417ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (902.376833ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (4372.214125ms)
✔ item 3 check fails: a fix in its session, then item 4 (3864.517375ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (3067.066ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1464.343959ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1132.176625ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1286.742542ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1470.312917ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (3317.5245ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (2492.34275ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (4854.905458ms)
✔ noteOf: the first paragraph, cut at 300 characters, with its Decided section (0.875208ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (1.381208ms)
✔ the test step runs in a fresh session between the plan and the build (706.803208ms)
✔ the test step writes tests only (447.77975ms)
✔ skips: no check command (206.6075ms)
✔ skips: no tests to write (389.983792ms)
✔ skips: item by item (220.591333ms)
✔ every test fails: one run per command, one commit before the build (1078.93625ms)
✔ a passing test goes back to the test step (851.227542ms)
✔ still passing after 2 send-backs: Needs you, reply, build anyway (1161.035042ms)
✔ still passing on auto-approve builds anyway, without asking (773.378041ms)
✔ a shared command runs once; a failing run checks all together, a passing one sends all back (1306.154875ms)
✔ couldn't run: a timeout goes back; a blocked host or a command that can't start doesn't (1947.213ms)
✔ committed tests are protected in the build; other test files are not (868.813083ms)
✔ after the checks pass, each test-first command runs again; a failure is a fix round (691.148458ms)
✔ a failed test-step run stops at Failed and a retry resumes the test step (156.661875ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (3.758667ms)
✔ npm ci installs into the worktree; a missing tool says so (792.413667ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (174.188625ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (320.932958ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.275958ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.353792ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.176708ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.3345ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (337.893167ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1611.633958ms)
✔ sync git chains block the event loop when each git call is slow (a loaded CI runner) (691.193917ms)
✔ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (1137.324625ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (781.070583ms)
✔ a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed (257.5115ms)
✔ after GitHub's default branch is renamed, a new ticket starts from the new default branch (695.943ms)
✔ a new ticket's Planner decides: on unless turned off, and on with Auto-approve (815.650708ms)
✔ proof: two follow-ups sent at once start one run, not two (791.184583ms)
✔ proof: Continue on a ticket at its cost cap still works after a restart (206.861ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (838.4245ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.339375ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (562.059583ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (0.451709ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (688.121375ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (890.324041ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (772.373125ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (1957.016708ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (499.520625ms)
✔ prerequisites: Windows skips everything (AC25) (0.650792ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.107334ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.104ms)
✔ prerequisites: Linux desktop names each missing tool (0.207709ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.099833ms)
✔ prerequisites: web and terminal need the lab's chromium (0.08125ms)
✔ a missing prerequisite skips without running anything (1.340125ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (2.445875ms)
✔ a driver that wrote no result is a failure with the sandbox output (1.042875ms)
✔ a timeout is reported as one (0.943042ms)
✔ the driver's result is returned with absolute file paths (1.166417ms)
✔ proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read (1.495916ms)
✔ two darwin desktop captures run one after the other (AC6) (67.892708ms)
✔ web captures on darwin are not queued (31.770959ms)
✔ the sandbox can read the folder playwright-core loads from (1.568542ms)
✔ the base checkout runs none of the repo's git hooks (469.174083ms)
✔ a valid visual check parses unchanged and renders for approval (0.949ms)
✔ skip, malformed and view-less checks are skips with a reason (0.15075ms)
✔ touchesUi matches globs against changed files (6.720125ms)
✔ web: 2 views × 2 schemes = 4 shots (4.82375ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (1.267917ms)
✔ mac desktop captures only the window (1.736791ms)
✔ android uses uimode, screencap, emu kill (1.3235ms)
✔ terminal renders at size (2.457792ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (1.85325ms)
✔ stop runs on success, failure and timeout (3.042708ms)
✔ windows and iOS on Linux fail every shot without starting anything (0.674042ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (3.034375ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (17.1245ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (2.418375ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (8.284791ms)
✔ the base is captured once for the same commit and config (9.488583ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (6.173583ms)
✔ a view that is gone from the branch is 'removed' with its before image (5.79475ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (3.739792ms)
✔ AC23: the route serves the latest images as data URLs (10.632583ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.6695ms)
✔ the reviewer is told which views were captured, and how to look at them (9.094875ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (114.497459ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (0.975084ms)
✔ cursor moves place text (4.016417ms)
✔ erasing line and display (0.301125ms)
✔ the alternate screen shows its own content and restores the main one (0.118375ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.132708ms)
ℹ tests 742
ℹ suites 0
ℹ pass 728
ℹ fail 0
ℹ cancelled 0
ℹ skipped 14
ℹ todo 0
ℹ duration_ms 100873.573959
```

## Run 8

Command: `npx tsc && npm test`

End of the output:

```
b pushes the merge (1750.530542ms)
✔ a resolved conflict is committed before the checks and review: they see the ticket's change, not main's (ticket #68) (1604.976375ms)
✔ conflict markers left in the files: nothing is committed, the ticket waits for you (1155.788834ms)
✔ CI failed: a fix run with the failed job's log; once per commit, then it waits for you (1042.707209ms)
✔ CI cancelled or timed out on the PR: the lab reruns the jobs once with no agent run; cancelled again, it waits for you, still with no agent run (ticket fbd2) (801.432167ms)
✔ CI cancelled next to a real failure: the agent fixes it, nothing is rerun (1086.931041ms)
✔ CI failed on a check that isn't an Actions job (code scanning): the fix run gets its findings (1039.337542ms)
✔ a PR run over the cap is held and doesn't count (662.508334ms)
✔ CI still running, or no CI at all: the lab waits and never merges (651.832416ms)
✔ a pending check GitHub doesn't require (a reminder status) doesn't hold the merge once every required check passed (900.06ms)
✔ with no required checks (or gh can't tell), every check counts: a pending one holds the merge (577.026209ms)
✔ review comments: only people with write access, not bots, each comment once (1140.317375ms)
✔ all green: the lab merges that very commit, then removes the worktree and the branch; a draft is held (753.949667ms)
✔ proof: a reviewer's CHANGES_REQUESTED stops the auto-merge, even with CI green, and waits for you (600.34725ms)
✔ a merge GitHub refuses (a required review) waits for you; once you merge it on GitHub, it's cleaned up (726.723209ms)
✔ skipped or neutral checks alone are no CI: the lab doesn't merge on them (710.696375ms)
✔ the lab starts at most maxPrRuns runs for a PR since your last message; then it waits for you (1043.294875ms)
✔ a conflict with no runs left: the lab undoes the merge, then waits for you (1356.681583ms)
✔ after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it (2345.795ms)
✔ a conflict with no runs left whose merge can't be undone says it is still in progress (1243.986375ms)
✔ fileStats counts added and removed lines per file, ignoring +++ and --- (0.31575ms)
✔ an open PR's CI is kept per check, with when it was read (593.003167ms)
✔ the changed files load from their own route, not the detail, and say why once the worktree is removed (266.520291ms)
✔ hold makes the PR a draft and release marks it ready; a merged PR or a gh error changes nothing (634.961916ms)
✔ ciCounts: passed checks out of all; skipped and neutral count as passed, running and failed don't (0.168292ms)
✔ the PR line: review, CI count and merging, each left out when unknown (610.489958ms)
✔ the PR's opening time is kept across polls (752.7625ms)
✔ a UI PR's description has a Screenshots section, its images are on the lab's branch and not in the PR's diff (861.743292ms)
✔ the PR description, from the features' parts, is as before: the issue's Closes line, the Screenshots section, the audit trail's footer (847.161542ms)
✔ a push to an open PR updates only the Screenshots section (1501.051208ms)
✔ a merged PR deletes the ticket's image branch, here and on GitHub (1057.514875ms)
✔ a closed PR deletes the ticket's image branch, here and on GitHub (991.739667ms)
✔ images that can't be pushed: the PR opens without them, with a note, not ship_failed (993.9685ms)
✔ after the lab merges, a green base CI notes it on the merged ticket (711.663084ms)
✔ a failed base CI opens one waiting ticket with links, logs and before-labels (715.085916ms)
Reading main of /private/tmp/claude/sdlt-qw4FTT/lab-ship-ep3u2k/repo: no gh
✔ a failed base CI opens no second ticket on later polls or a new shipper on the same store (945.935333ms)
✔ a cancelled base CI job is rerun once; a real failure on the rerun opens the ticket (757.2945ms)
✔ a base CI job timed out then cancelled again, or cancelled with no Actions job to rerun, opens no ticket and stops watching (1454.784667ms)
✔ pending checks hold the decision even when one has failed (746.743ms)
✔ no CI on the merge commit gives up after the default 120 minutes (743.224792ms)
✔ checks still running keep the watch past the limit, up to 24 hours (759.094541ms)
✔ a gave-up watch after GitHub errors says the last error (745.158541ms)
✔ a PR merged on GitHub by you is not watched, nor is a local merge (1217.365542ms)
✔ the lab never pushes to the base branch or opens a revert PR; the failure ticket takes a message like any ticket (811.349083ms)
✔ an open failure ticket pauses lab merges into that branch with one note (665.384708ms)
✔ a paused PR still gets comment and CI-fix runs (1927.085ms)
✔ a watch that gave up starts no pause: no failed row, no ticket, no pause note (711.835292ms)
✔ an older merge passing neither ends a failed merge's pause nor clears a row still watched (749.03675ms)
✔ cancelling the failure ticket resumes merging (734.536125ms)
✔ a later green commit on the base branch ends the pause (817.390667ms)
✔ the pause covers only that repo and branch (2211.508708ms)
✔ risky: a PR changing a default risky file waits at Ready to merge with one note (661.535209ms)
✔ risky: a docs-only PR merges as before (711.041041ms)
✔ risky: RISKY_PATHS="" turns the hold off (741.6115ms)
✔ risky: custom globs replace the defaults (1980.739833ms)
✔ risky: a rename away from a risky path is held (621.045041ms)
✔ risky: only the PR's own files count, not files from merging the base (1441.510708ms)
✔ risky: unreadable files never merge; a later good read does (792.541042ms)
✔ risky: a held PR still runs comment fixes and is held again on its new green head (1142.3175ms)
✔ risky: reverting the risky file lets it auto-merge (783.334958ms)
✔ MERGE_METHOD: the lab's own merge and your Merge of a held PR both use it (1567.9415ms)
✔ risky: Merge of a held PR waits only for the required checks, like the lab's own merge (760.850333ms)
✔ risky: Merge merges the held head with a human note, watches base CI, ends Merged (769.457375ms)
✔ risky: Merge clicked twice at once merges once; the second click is refused (762.10225ms)
✔ risky: Merge refuses when the head moved since the hold (764.135375ms)
✔ risky: base CI paused: the held ticket shows it and Merge still merges (761.776667ms)
✔ risky: a held PR merged or closed on GitHub is cleaned up (2825.108208ms)
✔ risky: Merge is refused for an unheld open PR, a draft, and no PR (1589.511333ms)
✔ risky: the board line says it waits for you instead of merges when green (1264.098333ms)
Updating the branch of ticket t-1: spawn git ENOENT
✔ a branch update whose worktree is gone doesn't leave the ticket stuck in shipping (765.724875ms)
✔ proof: a CI-fix run that edits an existing test asks you, as a check-fix run does (weaken-test gate) (1750.319667ms)
✔ proof: a CI-fix run that leaves a '## Needs you' section stops for you, as a check-fix run does (736.783875ms)
✔ a CI-fix run gets at most 30k characters of the failed jobs' logs in all, each job's end (1012.971375ms)
✔ beforeOf (0.509833ms)
✔ baseFailureTitle names the base and the merged ticket, cut to 200 (0.106541ms)
✔ baseFailurePrompt has links, sha, checks, logs and no revert instruction (0.891208ms)
✔ AC2: two items build in one run: no rows, no tasks.md, no item commits, no item text on the card (590.898834ms)
✔ AC5: four items, review installed, real audit commits: the review gets all four items' diff, item commits don't touch the audit folder (5194.102ms)
✔ item 3 check fails: a fix in its session, then item 4 (5405.380708ms)
✔ MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4 (5250.01475ms)
✔ AC9: the server restarts during item 2: the ticket resumes at item 2, item 1 is not run again (1708.231958ms)
✔ AC14 and AC10: item 3 of 7 is running: the card says so, and tasks.md shows items 1 and 2 done and item 3 in progress (1243.024125ms)
✔ AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks (1406.395459ms)
✔ AC16: the cost is the sum of every run: a continuation and a fix round included (1523.46425ms)
✔ R10: a restart while item 2 is still queued: your message starts item 2 in a fresh session, not item 1's (2874.015875ms)
✔ AC6: still failing after MAX_FIX_ROUNDS: three fix runs in item 3's session, check 3 runs four times, then checks_failed (3616.520542ms)
✔ AC15: a three-item build ships with nothing uncommitted: item commits and audit commits, no empty commit, PR opened (5024.192916ms)
✔ noteOf: the first paragraph, cut at 300 characters, with its Decided section (1.2125ms)
✔ renderProgress escapes backslashes and pipes in a title, so it can't split or unescape the row (0.985334ms)
✔ the test step runs in a fresh session between the plan and the build (494.237458ms)
✔ the test step writes tests only (382.993084ms)
✔ skips: no check command (214.992958ms)
✔ skips: no tests to write (564.2475ms)
✔ skips: item by item (237.883834ms)
✔ every test fails: one run per command, one commit before the build (1225.935167ms)
✔ a passing test goes back to the test step (1239.577417ms)
✔ still passing after 2 send-backs: Needs you, reply, build anyway (1612.179208ms)
✔ still passing on auto-approve builds anyway, without asking (1040.754292ms)
✔ a shared command runs once; a failing run checks all together, a passing one sends all back (1729.5395ms)
✔ couldn't run: a timeout goes back; a blocked host or a command that can't start doesn't (2977.817ms)
✔ committed tests are protected in the build; other test files are not (1420.191417ms)
✔ after the checks pass, each test-first command runs again; a failure is a fix round (1184.446833ms)
✔ a failed test-step run stops at Failed and a retry resumes the test step (289.936042ms)
✔ the lockfile picks the package manager; scripts off; nothing without a lockfile or when installed (4.320084ms)
✔ npm ci installs into the worktree; a missing tool says so (1124.122834ms)
✔ the built-in forms: Feature (the playbook's intent sections) and Bug (228.082667ms)
✔ a repo's committed forms replace built-ins by name and add their own; broken ones are reported (525.7355ms)
✔ a form is checked when it's read: GitHub's schema, nothing half-used (1.177ms)
✔ answers become Markdown, one heading per answered field, the way GitHub writes an issue (0.326375ms)
✔ renderAnswers: a fence typed into a render field stays, inside one outer block (0.171417ms)
✔ the server's check of the answers: what the browser would also stop, and what only a crafted request sends (0.312583ms)
✔ a renamed folder: the ticket list names it, and moving puts its tickets and worktrees under the new name (742.447ms)
✔ the server answers while git is slow: creating a ticket doesn't hold up other requests (1684.905291ms)
✔ sync git chains block the event loop when each git call is slow (a loaded CI runner) (796.038125ms)
✔ a ticket whose plan waits for you moves to another branch: its commits go along, and the plan is written again there (1684.695208ms)
✔ a new ticket on a checkout left on an old branch starts from origin's default branch, fetched, and says so (1038.596833ms)
✔ a setup ticket for a repo new to the lab: the lab's own request and title, nothing typed (377.831083ms)
✔ after GitHub's default branch is renamed, a new ticket starts from the new default branch (1032.308459ms)
✔ a new ticket's Planner decides: on unless turned off, and on with Auto-approve (1505.786666ms)
✔ proof: two follow-ups sent at once start one run, not two (1130.44475ms)
✔ proof: Continue on a ticket at its cost cap still works after a restart (214.291917ms)
✔ findRepos: git repos a few levels down; not inside one, not in node_modules or hidden folders, not worktrees (1302.101792ms)
✔ repoRoots: ~ is your home; folders that don't exist are left out (0.275875ms)
✔ resolveRepo: only repos in the roots, the clones or TARGET_REPO, with a commit (572.430708ms)
✔ cloneGitHub refuses anything that isn't a GitHub repo before running anything (1.390625ms)
✔ a clone: branch from GitHub's default branch, fetched first; the review diff is measured from there (826.727959ms)
✔ a local repo: the review diff is measured from the ticket's branch, whatever your checkout has open now (1197.016459ms)
✔ startRef: a ticket starts from the branch you chose (local, or only on GitHub) (1043.417416ms)
✔ startRef, nothing chosen: a local checkout on another branch, or behind, starts from origin's default branch, fetched (2613.659708ms)
✔ startRef, nothing chosen: a remote added by hand (no origin/HEAD) still finds the default branch; no origin keeps your checkout (634.372458ms)
✔ prerequisites: Windows skips everything (AC25) (6.023791ms)
✔ prerequisites: iOS on Linux needs macOS (AC9) (0.141958ms)
✔ prerequisites: Android without the SDK names it (AC8) (0.086709ms)
✔ prerequisites: Linux desktop names each missing tool (0.15575ms)
✔ prerequisites: macOS desktop without Screen Recording says how to grant it (AC5) (0.078ms)
✔ prerequisites: web and terminal need the lab's chromium (0.06975ms)
✔ a missing prerequisite skips without running anything (1.325417ms)
✔ head runs in the ticket's worktree; base in a detached worktree that is removed after (2.409083ms)
✔ a driver that wrote no result is a failure with the sandbox output (28.498542ms)
✔ a timeout is reported as one (6.278166ms)
✔ the driver's result is returned with absolute file paths (1.580166ms)
✔ proof: shot files from result.json outside outDir, or symlinks, are not passed on to be read (29.2925ms)
✔ two darwin desktop captures run one after the other (AC6) (90.052292ms)
✔ web captures on darwin are not queued (33.7515ms)
✔ the sandbox can read the folder playwright-core loads from (1.4025ms)
✔ the base checkout runs none of the repo's git hooks (736.584916ms)
✔ a valid visual check parses unchanged and renders for approval (1.0015ms)
✔ skip, malformed and view-less checks are skips with a reason (0.152084ms)
✔ touchesUi matches globs against changed files (48.503375ms)
✔ web: 2 views × 2 schemes = 4 shots (2.754334ms)
✔ linux desktop uses Xvfb DISPLAY, nothing on the real display (0.890166ms)
✔ mac desktop captures only the window (0.644416ms)
✔ android uses uimode, screencap, emu kill (0.932625ms)
✔ terminal renders at size (1.358167ms)
✔ empty schemeEnv: one shot plus a note, no appearance commands (1.025833ms)
✔ stop runs on success, failure and timeout (0.938084ms)
✔ windows and iOS on Linux fail every shot without starting anything (1.001084ms)
✔ AC1: a skip in the plan is noted, and no image is ever taken (3.217292ms)
✔ AC12, AC26: captures use the command approved with the plan, the latest approval (10.907458ms)
✔ AC13: a change that touches no UI file takes no images and adds no item (1.867042ms)
✔ AC14: 2 views × 2 schemes × before/after = 8 images (16.245917ms)
✔ the base is captured once for the same commit and config (10.16225ms)
✔ AC15: a view that only exists on the branch is 'new', and isn't a failure (4.854334ms)
✔ a view that is gone from the branch is 'removed' with its before image (10.971208ms)
✔ AC17: an app that won't start is a note with the end of its output, and the ticket goes on (7.009209ms)
✔ AC23: the route serves the latest images as data URLs (12.370292ms)
✔ AC25: on Windows the visual check is skipped with a note, and the ticket goes on (1.483458ms)
✔ the reviewer is told which views were captured, and how to look at them (5.50675ms)
✔ a round where every surface was skipped shows its notes in the PR section, not older images (219.083667ms)
✔ colours: 16, 256, true colour, bold and inverse, per theme (0.98625ms)
✔ cursor moves place text (3.166583ms)
✔ erasing line and display (0.238292ms)
✔ the alternate screen shows its own content and restores the main one (0.123458ms)
✔ other sequences are ignored, escapes in text are HTML-safe, lines scroll (0.131125ms)
ℹ tests 742
ℹ suites 0
ℹ pass 728
ℹ fail 0
ℹ cancelled 0
ℹ skipped 14
ℹ todo 0
ℹ duration_ms 105589.294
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
