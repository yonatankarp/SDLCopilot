# Spec: A security review for risky changes

| | |
|---|---|
| Ticket | `t-mxsv69sb-55e2` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
Today security is one clause in the general review prompt, checked alongside spec conformance, tests and bugs, so it gets little attention. The lab merges its own work, and the code it changes most is the code that decides what an agent may do (permissions, sandbox, shell, file paths, auth, network). A weak spot there can ship without anyone reading it. Risky changes need a dedicated security review that can stop a ticket, and it should block only on findings that are concrete and exploitable.

## Requirements
**When it runs**
- R1. After a ticket's general review passes with no blocking findings, the lab decides whether the change is security-relevant. If it is, a security review runs before the ticket moves on to artifacts and shipping. If it isn't, the ticket goes on as it does today.
- R2. A change is security-relevant if either of these is true:
  (a) a changed file path, or an added or removed line in the change, matches the security pattern list;
  (b) the general reviewer flagged the change as security-relevant and gave a reason in one line.
- R3. The lab ships a built-in pattern list covering permissions and tool access, the sandbox, running shell commands and processes, building or resolving file paths, authentication, tokens and secrets, and network access (allowed domains, HTTP, sockets). An install can replace the list through configuration, the same way test patterns are configured today. A replaced list, even an empty one, turns off only trigger (a). The reviewer flag (b) still applies.
- R4. The general review must always say whether the change is security-relevant, with a one-line reason. The general review keeps its existing rule that a security problem it finds is blocking.
- R5. The ticket's history records whether the security review ran or was skipped, and why: which patterns matched and where (path or line), and/or the reviewer's reason. A skip is recorded too.
- R6. Once a security review is triggered in a cycle, it runs again after each fix in that cycle, even if the fixed change no longer matches the patterns, until it passes or the round limit is reached.

**How it runs**
- R7. The security review runs in a fresh session. It has no context from the build, the plan, or the general review conversations. It uses read-only tools only (read, search, list files), cannot ask questions, and cannot run commands. This matches the plan check and the general review.
- R8. It runs on the strong model tier at high effort, like the general review.
- R9. Its prompt is about security only. It gets the change (diff), the approved spec or the request (for intent), and what triggered it. It is told to look for ways the change could be exploited, for example: an agent gaining tools or permissions it shouldn't have, a sandbox escape, command or argument injection, path traversal or writes outside allowed directories, auth bypass or secret leakage, and network access beyond what is allowed. It may read surrounding, unchanged code to judge whether something is reachable. It is told not to report spec conformance, style, or general bugs. "No findings" is a valid answer.
- R10. It returns structured output with its own schema: a short summary and a list of findings. Each finding has a severity (blocking or suggestion), a file path, a line number, a one-line title, an exploit scenario (who or what input triggers it, the path to the weak spot, and the impact), and a suggested fix. In later rounds it also returns a follow-up for each finding from the previous round (fixed, still open, or no longer applies, with a reason), following the general review's rules.

**What blocks**
- R11. A finding counts as blocking only if the reviewer marked it blocking AND it names a file that exists in the repository AND it gives a positive line number AND its exploit scenario is not empty. The lab checks this itself; the reviewer's label is not enough. A finding marked blocking that fails any of these checks is kept as a suggestion, with a note saying why it was downgraded.
- R12. Suggestions never block. They are recorded with the review.
- R13. A previous round's blocking finding that the reviewer doesn't mark as fixed or no longer applies (with a reason) stays blocking in the next round, as in the general review.

**What happens after**
- R14. No blocking findings: the ticket continues to artifacts and shipping.
- R15. Blocking findings: they go back to the build's session for a fix, as the general review does. Each one includes file, line, exploit scenario and suggested fix. The build may dispute a finding in its summary instead of changing code. After the fix, the normal sequence runs again: checks, then the general review, then the security review.
- R16. Security review rounds have their own limit, configurable per install, with a default of 2 fix rounds. The count lasts for the whole cycle, so re-running the general review does not reset it. If findings still block when the limit is reached, the ticket stops in a "Security review failed" state that needs a person. This applies to auto-approve tickets too.
- R17. A ticket with a triggered security review never ships until that review passes. If the change can't be collected, the reviewer returns invalid or missing output, or the run fails, the ticket stops in "Security review failed" and doesn't continue. It fails closed.
- R18. While it runs, the ticket shows its own status ("Security review" / running). It can be cancelled. If the server restarts during the run, the ticket is marked interrupted, as the general review is.
- R19. Every security review round goes in the ticket's exported artifacts with its trigger, summary, findings, downgrade notes and follow-ups. Rounds are listed oldest first, and the format is kept separate from the general review's rounds.

## Acceptance criteria
- AC1. Given a change whose only edit is to a README, and a general review that passes and marks it not security-relevant, then no security review runs, the history records "security review skipped" with the reason, and the ticket goes on to ship.
- AC2. Given a change that edits a line building a shell command (matching a built-in pattern), when the general review passes, then a security review runs before shipping, and the history names the matching pattern and the file or line.
- AC3. Given a change that matches no pattern, but the general reviewer flags it as security-relevant with a reason, then the security review runs and the reviewer's reason is recorded as the trigger.
- AC4. Given an install that sets the pattern list to empty, and a general review that doesn't flag the change, then no security review runs. If the reviewer does flag it, the security review runs.
- AC5. Given a general review that returns blocking findings, then the security review does not run in that round. The general review's fix loop proceeds as today.
- AC6. Given a security review run, then it has no session history from the build or the reviews and can only read and search files: no shell, no edits, no questions.
- AC7. Given a security finding marked blocking with file `src/x.ts`, line 42, and an exploit scenario, then the ticket is sent back to the build with that finding. After the fix, checks, the general review and the security review run again in that order.
- AC8. Given a finding marked blocking with an empty exploit scenario, or line 0, or a file that doesn't exist in the repository, then it is recorded as a suggestion with a downgrade note, and on its own it doesn't stop the ticket.
- AC9. Given a security review whose findings are all suggestions, then the ticket continues to shipping and the suggestions appear in the history and the artifacts.
- AC10. Given the default limit of 2, and a security review that still finds blocking issues after 2 fix rounds, then the ticket ends in "Security review failed" (Needs you) and doesn't ship, including on an auto-approve ticket.
- AC11. Given a security fix after which the general review runs again, then the security round count keeps going from where it was. It is not reset to round 1.
- AC12. Given a triggered security review in round 1, and a fix after which the change no longer matches any pattern, then the security review still runs in round 2.
- AC13. Given a reviewer that returns output missing the findings list, or a run that errors, then the ticket ends in "Security review failed", an error is recorded, and the ticket doesn't ship.
- AC14. Given a round-2 security review, then every round-1 finding has a follow-up. A round-1 blocking finding with no follow-up, or one marked still open, stays blocking.
- AC15. Given a ticket that went through two security rounds, then its exported artifacts contain both rounds with trigger, findings (file, line, exploit, fix), downgrade notes and follow-ups.
- AC16. While the security review runs, the ticket shows the "Security review" status and can be cancelled. A server restart during it marks the ticket interrupted.

## Non-goals
- Running exploits, tests, scanners, or any commands during the security review. It is read-only reasoning over the code.
- Dependency or vulnerability scanning (CVE databases, lockfile audits) and third-party static-analysis tools.
- Auditing the whole repository. Only the change and the code needed to judge it are in scope.
- Changing the sandbox, permission rules, or allowed domains themselves.
- A UI for editing the pattern list. Configuration is enough.
- Removing or weakening the general review's existing security clause.
- Running a security review when the general review feature isn't installed.

## Open questions
None
