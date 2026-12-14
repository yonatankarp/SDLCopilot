# Spec: Fix: The reviewer rates the same finding differently from one round to the next

| | |
|---|---|
| Ticket | `t-mxlwt1wz-9289` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
The reviewer runs with fresh context each round, so it can rate the same unchanged problem differently from one round to the next. On ticket #67 the missing keyboard e2e test the plan named for AC16 was blocking in round 1, a suggestion in round 2 (the reviewer also left it out of its planned-test rows, so the row check never ran), and blocking again in round 3. That let round 2's fix pass over it and cost an extra round at the end, so a finding's severity has to follow a rule and carry across rounds.

## Requirements
R1. A test the plan names that is missing or changed is always blocking. No reviewer wording, follow-up status or severity reason can turn it into a suggestion while its row is not "met". The reviewer's instructions say this plainly: a planned test is never a suggestion.

R2. Round 2 onward, the reviewer gets the previous round's planned-test rows (id, status, evidence) as input. It is told to give each of those tests a row again, using the same id word for word.

R3. If a planned-test row id from the previous round has no row with exactly that id in the current round, that is a blocking finding ("<id> wasn't checked"), the same as a spec acceptance criterion with no row today. This applies to every previous test row, whatever its previous status.

R4. Round 2 onward, the reviewer gets every finding from the previous round as input, blocking and suggestion alike, including the ones the system added from the rows. Each comes with its severity, title, file and detail.

R5. For each previous finding the reviewer gives one follow-up: **fixed**, **still open** or **no longer applies**. "No longer applies" must give a reason.

R6. A still-open finding keeps its previous severity. It can change severity (either way) only if the reviewer gives a reason for the change. If there is no reason, the change is ignored and the previous severity stands. R1 still applies: a planned test whose row is not "met" stays blocking.

R7. If the reviewer gives no follow-up for a previous finding, the finding counts as still open with its previous severity and is marked "not followed up". This also covers a later round whose output has no follow-up list at all: every previous finding counts as still open. A missing follow-up list does not fail the review.

R8. Still-open findings, including those from R7, count toward the round's result just like new findings. A blocking one blocks the round and goes back to the build in the fix request. A fixed or no-longer-applicable finding does not.

R9. A previous finding that is still open appears once in the round's findings, not again as a new finding. New findings are only for problems the previous round didn't report.

R10. "Previous round" means the round just before, in the same review cycle (review, then fix, then review again, up to the round limit). Round 1 of a cycle, including a new cycle after a person follows up on a failed review, gets no previous findings or rows and behaves as it does today.

R11. The previous findings and rows reach the reviewer as part of its input. The reviewer still starts a fresh session each round and never resumes or sees the previous review session.

R12. The review shown on the ticket card and in review.md lists, for each round from round 2 on, every previous finding with its follow-up status (fixed, still open, no longer applies, not followed up). It shows the reason for any severity change or "no longer applies". If a severity change was ignored for lack of a reason, it shows that the previous severity was kept.

R13. If a follow-up refers to a finding that wasn't in the previous round, it is ignored. It doesn't add, remove or change any finding.

## Acceptance criteria
AC1. Given a round-1 review with a planned-test row "e2e: keyboard Tab/Enter on .row-title and the button" with status missing, when round 2 has no row with that exact id, then round 2 has a blocking finding "e2e: keyboard Tab/Enter on .row-title and the button wasn't checked", and the round is sent back to the build.

AC2. Given round 1 had planned-test row X with status met, when round 2 leaves out row X, then round 2 has a blocking "X wasn't checked" finding.

AC3. Given round 2 has a planned-test row with status missing, when the reviewer also reports the same test as a suggestion, or follows it up as still open with severity "suggestion" and a reason, then the round still has a blocking finding for it and does not pass.

AC4. Given round 1 had a blocking finding "No keyboard e2e test for AC16", when round 2 marks it still open with severity "suggestion" and gives no reason, then round 2 lists it as blocking, review.md shows that the previous severity was kept, and the fix request includes it.

AC5. Given round 1 had a blocking finding about an unrelated code issue (not a planned test), when round 2 marks it still open as a suggestion and gives a reason, then round 2 lists it as a suggestion, review.md shows the reason, and it doesn't block on its own.

AC6. Given round 1 had a suggestion, when round 2 marks it still open as blocking and gives a reason, then it is blocking in round 2 and the reason is shown.

AC7. Given round 1 had three findings, when round 2's follow-up covers only two of them, then the third is in round 2 as still open with its round-1 severity, marked "not followed up". If it was blocking, round 2 blocks.

AC8. Given a round-2 reviewer output that has a summary and findings but no follow-up list, when it is processed, then the review doesn't fail, and every round-1 finding is carried as still open, not followed up, with its round-1 severity.

AC9. Given round 1 had a blocking finding, when round 2 marks it fixed (and, if it came from a row, that row is now met), then it is not among round 2's findings and review.md shows it as fixed.

AC10. Given round 2 marks a previous finding "no longer applies" with a reason, then it isn't counted, and review.md shows the status and the reason.

AC11. Given a still-open previous finding, then it appears exactly once in that round's findings.

AC12. Given round 1 of a cycle (the ticket's first review, or the first after a person follows up on a failed review), then the reviewer's input has no previous findings or rows, and the result is the same as today for the same output.

AC13. Given any round from round 2 on, then the reviewer runs in a new session. Its input contains the previous round's findings and planned-test rows, but nothing from the previous review session's conversation.

AC14. Replaying #67: with round 2's output as recorded (AC16 marked met, the keyboard test left out of the planned-test rows, reported as a suggestion), round 2 blocks on the keyboard test. Its fix request includes it.

AC15. Given a round-2 follow-up for a finding title that wasn't in round 1, then it has no effect on round 2's findings or result.

## Non-goals
- Working out which tests the plan names from its free text in code. Round 1 still depends on the reviewer listing them.
- Carrying findings or rows from one review cycle into the next.
- Giving the reviewer more than the round just before. Earlier rounds in the cycle reach it only through what the previous round carried forward.
- Changing how acceptance-criterion rows are checked against the spec, the round limit, or the build's fix behavior.
- Checking whether a finding the reviewer marks "fixed" really is fixed, except through the rows (R1, R3).

## Open questions
None
