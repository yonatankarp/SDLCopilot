# Review: A security review for risky changes

| | |
|---|---|
| Ticket | `t-mxsv69sb-55e2` |
| Rounds | 2 |

## Round 1: 5 blocking, sent back to the build

2026-12-18 11:36:17 UTC · strong (high), opus

Most of the change matches the spec and plan. The pattern trigger, the reviewer flag, the skip record, the read-only strong/high phase, the lab's own blocking checks, the round limit that lasts the whole cycle, and the security.md artifacts are all in place and tested. It falls short of AC13: a security query that throws ends the ticket in the generic "failed" status, not "Security review failed". The plan's test for that case was changed to accept "failed". The integration test for AC14 is weaker than the plan asked: it never checks the round-2 prompt, and it would pass even if carrying over unanswered findings were broken.

### Acceptance criteria

- ✓ **AC1**: security/index.ts start(): adds a 'Security review skipped…' securitytrigger item with the reviewer's reason, then next(). Tested in security.test.ts "README change, reviewer not flagging" (2 calls, skipped item) and in patterns.test.ts "README-only".
- ✓ **AC2**: securityMatches gives where `src/x.ts: +execSync…`; the trigger text says 'patterns matched: …'. Tested in security.test.ts "shell-pattern change" (order build, review, security) and patterns.test.ts "shell line".
- ✓ **AC3**: start() runs when flag?.relevant and stores meta.flag. Tested in security.test.ts "no pattern but the reviewer flags".
- ✓ **AC4**: parsePatterns("") returns []; the flag trigger still applies. Tested in security.test.ts "patterns [] and no flag … a flag: runs" and patterns.test.ts parsePatterns.
- ✓ **AC5**: Security is afterBuild, reached only through review's continueAfter when there are no blocking findings. Tested in security.test.ts "review blocking: no security run".
- ✓ **AC6**: The phase has tools SECURITY_TOOLS (Read, Glob, Grep), ownSession, strong/high. Tested in security.test.ts "the security call is read-only, fresh, strong and high".
- ✓ **AC7**: reviewed() enqueues securityFixPrompt with resume/fix. The test asserts the order build, review, security, build, review, security, the resume of s-1, and that the fix prompt contains file:line, the exploit and the fix.
- ✓ **AC8**: validate() downgrades and adds a note for a missing file, line < 1 or an empty exploit. Tested in prompts.test.ts validate and security.test.ts "blocking without a line".
- ✓ **AC9**: security.test.ts "suggestions only" checks the item text and renderSecurityReviews.
- ✓ **AC10**: `round >= s.maxRounds` sets security_failed (Needs you). The test is parameterised over autoApprove false/true: 3 security runs, 2 fixes, not done.
- ✓ **AC11**: The security fix keeps securityRound; review's `keep()` keeps it across the review's own counters. The AC7 test asserts security rounds [1,2] after a second review; review.test.ts covers the counters.
- ✓ **AC12**: start() runs when round > 0. Tested in security.test.ts "round 2 runs although the diff no longer matches" (the trigger says 'earlier round').
- ≠ **AC13**: A missing findings list or an error result gives security_failed and an error item. A thrown query, or a run with no result, ends in the generic 'failed' (runner.ts finally block), not 'Security review failed'. The test was changed to accept 'failed'.
- ✓ **AC14**: followUp() carries a blocking finding that wasn't followed up or is still open. Tested in prompts.test.ts judgeSecurity; the round-2 prompt's previous-findings block is asserted in the AC7 test. The integration test for this AC is weak (see findings).
- ✓ **AC15**: renderSecurityReviews lists rounds oldest first with the text: trigger, findings, downgrade notes, previous round. Tested in security.test.ts "security.md has both rounds".
- ✓ **AC16**: security_reviewing status is cancellable with afterRestart 'interrupted'. Tested in security.test.ts "status security_reviewing while running; cancel works; a restart marks it interrupted".

### Planned tests

- ✓ **patterns.test: changedPaths reads diff headers**: patterns.test.ts
- ✓ **patterns.test: a README-only change matches nothing**: patterns.test.ts
- ✓ **patterns.test: a shell line matches pattern 2 with file and line**: patterns.test.ts
- ✓ **patterns.test: a permissions path matches**: patterns.test.ts
- ✓ **patterns.test: parsePatterns undefined/''/'a,b'**: patterns.test.ts
- ✓ **patterns.test: at most 10 matches**: patterns.test.ts
- ✓ **prompts.test: validate keeps a complete blocking finding**: prompts.test.ts
- ✓ **prompts.test: validate downgrades missing file / line 0 / empty exploit**: prompts.test.ts
- ✓ **prompts.test: judgeSecurity carries not-followed-up and still-open blocking**: prompts.test.ts
- ✓ **prompts.test: fixed drops it**: prompts.test.ts
- ✓ **prompts.test: renderSecurity shows trigger, downgrade note, file:line**: prompts.test.ts
- ✓ **prompts.test: securityPrompt contains trigger, diff, request, previous-findings**: prompts.test.ts
- ✓ **security.test: README change → skipped, done, 2 calls (AC1)**: security.test.ts
- ✓ **security.test: shell-pattern change (AC2)**: security.test.ts
- ✓ **security.test: no pattern but reviewer flags (AC3)**: security.test.ts
- ✓ **security.test: patterns [] (AC4)**: security.test.ts
- ✓ **security.test: review blocking → no security run (AC5)**: security.test.ts
- ✓ **security.test: tools/resume/opus-high (AC6)**: security.test.ts
- ✓ **security.test: call order build, review, security, fix, review, security (AC7)**: security.test.ts "blocking finding: the fix resumes the build…"
- ✓ **security.test: blocking without line → suggestion (AC8)**: security.test.ts
- ✓ **security.test: suggestions only (AC9)**: security.test.ts
- ✓ **security.test: maxRounds 2 + autoApprove (AC10)**: security.test.ts, parameterised loop
- ✓ **security.test: after a security fix the next security item is round 2 (AC11)**: Folded into the AC7 test: asserts security rounds [1,2] and two review items
- ✓ **security.test: round 2 runs although diff no longer matches (AC12)**: security.test.ts
- ≠ **security.test: no findings list / throwing query → security_failed (AC13)**: The throwing-query case asserts status 'failed', not 'security_failed'
- ≠ **security.test: round 2 prompt has previous-findings; no followUp → still blocking (AC14)**: Doesn't check the round-2 prompt. The reviewer re-reports the same blocking finding, so the test passes even if carry-over is broken
- ✓ **security.test: security.md both rounds (AC15)**: security.test.ts
- ✓ **security.test: status/cancel/interrupted (AC16)**: security.test.ts
- ✓ **review.test: security flag stored in meta.security**: review.test.ts
- ✓ **review.test: review prompt asks for security relevance and keeps clause**: review.test.ts
- ✓ **review.test: review fix keeps securityRound**: review.test.ts

### Blocking

- **A security run that throws ends in generic "failed", not "Security review failed"; the AC13 test was changed to accept that** (`test/features/security/security.test.ts`): R17 and AC13 say that when the run errors, the ticket ends in "Security review failed". In src/core/runner.ts, a thrown query, or a run that stops without a result, sets `failure`, and the `finally` block calls `setStatus(ticket.id, "failed")` instead of `phase.failed`. The ticket still doesn't ship, but the AC asks for this specific status. The plan's test says "a throwing query in the security phase → security_failed". The test's third case instead awaits `statusIs("failed")`, with a comment that this is the runner's generic behaviour. So the test now checks something different from what the plan named. Fix: map a thrown error in a phase that declares `failed` to that status (for example in the runner's `finally` block: `setStatus(ticket.id, phase.failed ?? "failed")`), or handle it in the security feature. Then make the test assert `security_failed`.
- **The AC14 integration test doesn't check the round-2 prompt and can't tell a carried finding from a re-reported one** (`test/features/security/security.test.ts`): The plan names the test "round 2 prompt has previous-findings; no followUp → still blocking". The test as written ("round 2: a blocking finding with no follow-up stays blocking") never looks at the round-2 prompt. Its reviewer also returns `SEC_BLOCKING` again as a new finding in round 2. So `meta.blocking === 1` holds whether or not the unanswered round-1 finding was carried over: the new finding alone would block. Fix: have round 2 return `secVerdict([])` with no follow-ups, then assert that the round-2 prompt contains `<previous-findings>` and that the carried finding is still blocking (for example, `previous[0].status === "not followed up"`).
- **AC13 is changed**: A missing findings list or an error result gives security_failed and an error item. A thrown query, or a run with no result, ends in the generic 'failed' (runner.ts finally block), not 'Security review failed'. The test was changed to accept 'failed'.
- **security.test: no findings list / throwing query → security_failed (AC13) is changed**: The throwing-query case asserts status 'failed', not 'security_failed'
- **security.test: round 2 prompt has previous-findings; no followUp → still blocking (AC14) is changed**: Doesn't check the round-2 prompt. The reviewer re-reports the same blocking finding, so the test passes even if carry-over is broken

### Suggestions

- **Carried-over findings are never checked again, so one can become blocking without passing R11's checks** (`src/features/security/prompts.ts`): `judgeSecurity` runs `validate` only on new findings. Carried findings keep whatever severity `followUp` gives them. Suppose a round-1 blocking finding was downgraded because its file doesn't exist. In round 2 the reviewer marks it "still open", severity blocking, and gives a reason. It then blocks without the lab checking file, line or exploit, which goes against R11 ("the reviewer's label is not enough"). A carried blocking finding whose file was deleted by the fix also keeps blocking. The plan describes this same flow, so this isn't a departure from the plan. Still, running `validate` on the carried findings too would make R11 hold in every round.
- **Copies review's Handoff, FollowUp, FollowedUp and followUp instead of importing them as the plan says; an import sits in the middle of the file** (`src/features/security/prompts.ts`): The plan says to import `FollowedUp` and `followUp` from `../review/prompts.ts`. Instead this file redefines `Handoff`, `FollowUp`, `FollowedUp` and a private `followUp`, so the follow-up rules now live in two places that can drift apart. The `import type { PatternMatch }` line also sits after a function body. It works, but importing the shared pieces would keep one source of truth.
- **changedPaths has dead code (`old` / `void old`)** (`src/features/security/patterns.ts`): `const old = out[idx]; ... void old;` does nothing. Removing it would make the `+++ b/` replacement logic easier to read.

## Round 2: passed

2026-12-18 14:49:16 UTC · strong (high), opus

The change now does what the spec and plan ask. The runner's `finally` block sets the phase's own failed status (`phase.failed ?? "failed"`), so a security query that throws ends in security_failed, and the AC13 test checks for that. The AC14 test now returns an empty round 2, checks the round-2 prompt for `<previous-findings>`, and checks that the unanswered finding is carried and still blocks. The three earlier suggestions are still open, and there is one new minor note about the runner change also affecting the plan-check and review phases.

### Acceptance criteria

- ✓ **AC1**: security/index.ts start(): adds a securitytrigger item with ran:false and the reviewer's reason, then next(). Tested in security.test.ts "README change…" (2 calls, skipped item, done).
- ✓ **AC2**: securityMatches gives the pattern and file:line. The trigger text says "patterns matched: …". Tested in security.test.ts "shell-pattern change" and patterns.test "shell line".
- ✓ **AC3**: review api securityFlag plus `flag?.relevant` in start(). Tested in security.test.ts "no pattern but the reviewer flags" (meta.flag recorded).
- ✓ **AC4**: parsePatterns('') gives []. Tested in security.test.ts "patterns [] and no flag / a flag".
- ✓ **AC5**: Security is an afterBuild step after review. Review sends blocking findings to the fix loop or review_failed, not continueAfter. Tested in security.test.ts "review blocking: no security run".
- ✓ **AC6**: The phase has tools SECURITY_TOOLS (Read, Glob, Grep), ownSession, and strong/high. Tested in security.test.ts "the security call is read-only, fresh, strong and high".
- ✓ **AC7**: reviewed() enqueues securityFixPrompt with resume:true and counters {securityRound}. The test checks the call order build, review, security, build, review, security and the file:line, exploit and fix in the prompt.
- ✓ **AC8**: validate() downgrades with a note. Tested in prompts.test validate and security.test "blocking without a line".
- ✓ **AC9**: security.test "suggestions only" checks the item text and security.md.
- ✓ **AC10**: `round >= s.maxRounds` → security_failed. security.test runs the maxRounds test with autoApprove false and true.
- ✓ **AC11**: review's keep() keeps securityRound. The AC7 test checks security rounds [1,2] and two review items. review.test checks the counters.
- ✓ **AC12**: `round > 0` forces the run. security.test "round 2 runs although the diff no longer matches".
- ✓ **AC13**: A missing findings list or an error result gives security_failed and an error item. A thrown query now gives security_failed too, through `failedStatus = phase.failed` in runner.ts finally. The test covers all three cases and awaits security_failed.
- ✓ **AC14**: judgeSecurity carries not-followed-up and still-open findings (prompts.test). security.test round-2 test: round 2 returns no findings and no follow-ups, the prompt has <previous-findings>, and round 2 meta.blocking === 1 with Shell injection still blocking.
- ✓ **AC15**: renderSecurityReviews puts rounds oldest first. The security.test security.md test checks the trigger, file:line, exploit, fix and Previous round.
- ✓ **AC16**: security_reviewing is cancellable with afterRestart interrupted. The security.test status/cancel/markInterrupted test covers it.

### Planned tests

- ✓ **patterns.test: changedPaths reads diff headers**: patterns.test.ts
- ✓ **patterns.test: a README-only change matches nothing**: patterns.test.ts
- ✓ **patterns.test: a shell line matches pattern 2 with file and line**: patterns.test.ts
- ✓ **patterns.test: a permissions path matches**: patterns.test.ts
- ✓ **patterns.test: parsePatterns undefined/''/'a,b'**: patterns.test.ts
- ✓ **patterns.test: at most 10 matches**: patterns.test.ts
- ✓ **prompts.test: validate keeps a complete blocking finding**: prompts.test.ts
- ✓ **prompts.test: validate downgrades missing file / line 0 / empty exploit**: prompts.test.ts
- ✓ **prompts.test: judgeSecurity carries not-followed-up and still-open blocking**: prompts.test.ts
- ✓ **prompts.test: fixed drops it**: prompts.test.ts
- ✓ **prompts.test: renderSecurity shows trigger, downgrade note, file:line**: prompts.test.ts
- ✓ **prompts.test: securityPrompt contains trigger, diff, request, previous-findings**: prompts.test.ts
- ✓ **security.test: README change → skipped, done, 2 calls (AC1)**: security.test.ts
- ✓ **security.test: shell-pattern change (AC2)**: security.test.ts
- ✓ **security.test: no pattern but reviewer flags (AC3)**: security.test.ts
- ✓ **security.test: patterns [] (AC4)**: security.test.ts
- ✓ **security.test: review blocking → no security run (AC5)**: security.test.ts
- ✓ **security.test: tools/resume/opus-high (AC6)**: security.test.ts
- ✓ **security.test: call order build, review, security, fix, review, security (AC7)**: security.test.ts "blocking finding: the fix resumes the build…"
- ✓ **security.test: blocking without line → suggestion (AC8)**: security.test.ts
- ✓ **security.test: suggestions only (AC9)**: security.test.ts
- ✓ **security.test: maxRounds 2 + autoApprove (AC10)**: security.test.ts, parameterised loop
- ✓ **security.test: after a security fix the next security item is round 2 (AC11)**: Folded into the AC7 test: asserts security rounds [1,2] and two review items
- ✓ **security.test: round 2 runs although diff no longer matches (AC12)**: security.test.ts
- ✓ **security.test: no findings list / throwing query → security_failed (AC13)**: security.test.ts "no findings list, or a throwing query": case c (query throws Error) now awaits security_failed and checks for an error item containing 'boom'
- ✓ **security.test: round 2 prompt has previous-findings; no followUp → still blocking (AC14)**: security.test.ts "round 2: prompt has previous-findings…": round 2 returns secVerdict([]) with no follow-ups. The test checks for <previous-findings> in a prompt, blocking === 1, and the carried Shell injection still blocking
- ✓ **security.test: security.md both rounds (AC15)**: security.test.ts
- ✓ **security.test: status/cancel/interrupted (AC16)**: security.test.ts
- ✓ **review.test: security flag stored in meta.security**: review.test.ts
- ✓ **review.test: review prompt asks for security relevance and keeps clause**: review.test.ts
- ✓ **review.test: review fix keeps securityRound**: review.test.ts

### Previous round

- ✓ fixed: **A security run that throws ends in generic "failed", not "Security review failed"; the AC13 test was changed to accept that**: runner.ts now records failedStatus = phase.failed ?? "failed" and uses it in the finally block. The test's throwing case awaits security_failed.
- ✓ fixed: **The AC14 integration test doesn't check the round-2 prompt and can't tell a carried finding from a re-reported one**: Round 2 now returns secVerdict([]) with no follow-ups. The test checks that a prompt has <previous-findings> with Shell injection and that round 2 still has one blocking finding, which can only be the carried one.
- ● still open (suggestion): **Carried-over findings are never checked again, so one can become blocking without passing R11's checks**
- ● still open (suggestion): **Copies review's Handoff, FollowUp, FollowedUp and followUp instead of importing them as the plan says; an import sits in the middle of the file**
- ● still open (suggestion): **changedPaths has dead code (`old` / `void old`)**
- ✓ fixed: **AC13 is changed**: A thrown query or a run with no result now ends in security_failed with an error item, and the test checks it.
- ✓ fixed: **security.test: no findings list / throwing query → security_failed (AC13) is changed**: The throwing-query case now asserts security_failed.
- ✓ fixed: **security.test: round 2 prompt has previous-findings; no followUp → still blocking (AC14) is changed**: The test checks the round-2 prompt, and round 2 doesn't re-report the finding, so it shows the finding was carried.

### Suggestions

- **A thrown run now also ends in plan_review / review_failed for the plan-check and review phases** (`src/core/runner.ts`): `failedStatus = phase.failed ?? "failed"` applies to every phase that declares `failed`. That includes gates' plan check (`plan_review`) and review (`review_failed`), not only security. A run there that throws, or stops without a result, used to end in generic "failed". Now it ends in those states. This matches how error results are already handled (line 337), so it looks intended, and the checks pass. But no test covers the new behaviour for those phases, and the plan doesn't mention it. One option is a short review test for "a throwing review query → review_failed". The other is to limit the change to the security phase if the old behaviour was meant to stay.
- **Carried-over findings are never checked again, so one can become blocking without passing R11's checks** (`src/features/security/prompts.ts`): `judgeSecurity` runs `validate` only on new findings. Carried findings keep whatever severity `followUp` gives them. Suppose a round-1 blocking finding was downgraded because its file doesn't exist. In round 2 the reviewer marks it "still open", severity blocking, and gives a reason. It then blocks without the lab checking file, line or exploit, which goes against R11 ("the reviewer's label is not enough"). A carried blocking finding whose file was deleted by the fix also keeps blocking. The plan describes this same flow, so this isn't a departure from the plan. Still, running `validate` on the carried findings too would make R11 hold in every round.
- **Copies review's Handoff, FollowUp, FollowedUp and followUp instead of importing them as the plan says; an import sits in the middle of the file** (`src/features/security/prompts.ts`): The plan says to import `FollowedUp` and `followUp` from `../review/prompts.ts`. Instead this file redefines `Handoff`, `FollowUp`, `FollowedUp` and a private `followUp`, so the follow-up rules now live in two places that can drift apart. The `import type { PatternMatch }` line also sits after a function body. It works, but importing the shared pieces would keep one source of truth.
- **changedPaths has dead code (`old` / `void old`)** (`src/features/security/patterns.ts`): `const old = out[idx]; ... void old;` does nothing. Removing it would make the `+++ b/` replacement logic easier to read.
