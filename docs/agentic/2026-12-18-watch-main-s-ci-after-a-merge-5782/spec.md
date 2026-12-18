# Spec: Watch main's CI after a merge

| | |
|---|---|
| Ticket | `t-mxsvctcw-5782` |
| State | approved |
| Versions | 1 |

## Spec

## Problem

The lab merges its own pull requests once their CI passes, but it never checks CI on the base branch (usually `main`) after the merge. If the merge breaks `main`, nobody is told, no ticket opens, and the lab keeps merging more PRs on top of a broken branch. The person running the lab needs to find out right away, get a ticket that holds everything needed to decide what to do, and be sure the lab never reverts anything on its own.

## Requirements

**What is watched**

- R1. After the lab merges a pull request itself (the existing "every check passed, the lab merges" step), it watches CI on the merge commit that the merge created on the PR's base branch. The base branch is whatever the PR targeted, not only `main`.
- R2. These merges are not watched: PRs you merged or closed on GitHub yourself (including from "PR needs you"), and local merges in repos that aren't on GitHub.
- R3. The lab checks the merge commit's CI on the same schedule it already uses to watch PRs (`PR_POLL_MIN`). It counts checks the same way it does for PRs: a check is pending until it finishes; success, neutral and skipped count as passing; anything else counts as failed; and a commit whose only checks were skipped or neutral counts as having no CI.
- R4. Watching survives a server restart. After a restart it picks up where it left off, and it never opens a second ticket for the same merge commit.

**Outcomes of a watch**

- R5. **Passed:** when every check on the merge commit has finished and none failed, the lab adds a short note to the merged ticket saying CI passed on the base branch, then stops watching.
- R6. **Failed:** when every check on the merge commit has finished and at least one failed, the lab:
  - opens one new lab ticket for that merge commit (R8–R10)
  - adds a note to the merged ticket that links to the new ticket
  - stops watching that commit.

  The lab decides only once every check has finished, never while some are still pending.
- R7. **Gave up:** if the checks haven't all finished within the watch limit, counted from the merge, the lab stops watching. Reasons include no checks ever showing up, checks still pending, or GitHub not answering. It adds a note to the merged ticket that says why. It opens no ticket and doesn't pause merges (R11).
  - The watch limit is a new setting in minutes. The default is 120 (2 hours).
  - If GitHub can't be read during a poll, the lab tries again on the next poll. If it gave up after an error, the note includes the last error.

**The failure ticket**

- R8. The failure ticket is in the same repo. Its title says CI failed on the base branch after the merge, and names the base branch and the merged ticket's title. Its description contains:
  - a link to the merged ticket
  - a link to the merged pull request
  - the merge commit's SHA and a link to it
  - each failed check's name, with a link to the check
  - the end of each failed check's log or findings, read the same way the PR CI-fix step reads them today, with a note if one couldn't be read
  - whether each failed check also failed on the commit before the merge on the base branch (the merge commit's first parent): "also failed before", "passed before" or "unknown". This tells you whether the merge is likely the cause.
- R9. When it's created, the failure ticket waits in "Needs you". No agent run starts until you act on it (for example, by sending a message asking the agent to fix forward or to revert). The ticket's description gives no instruction to revert.
- R10. The lab never reverts, never pushes to the base branch, and never opens a revert PR because of a failed watch. Any revert only happens because you asked for it in the failure ticket, and it then goes through the normal pipeline (checks, review, PR, and your approval where the pipeline already requires it).

**Pausing merges while the base branch is red**

- R11. While a failure ticket for a repo's base branch is open (R6), the lab doesn't auto-merge any other pull request into that same repo and base branch. Every other part of PR watching keeps going: updating from the base branch, fixing failed CI, and answering review comments.
- R12. A PR that is ready to merge but held by the pause stays "PR open", not "PR needs you". It gets one note per pause saying merges into that branch are paused, with a link to the failure ticket. The note isn't repeated on every poll.
- R13. The pause ends when either of these happens first:
  - (a) A later commit on that base branch has CI that finished with every check passing, as in R3. The commit may come from the lab or anyone else.
  - (b) Every failure ticket that caused the pause is closed: cancelled, or finished (shipped or merged).

  After that, held PRs merge on their next poll as usual, as long as they still pass the existing merge rules.
- R14. A pause covers only one repo and base branch. Other repos, and other base branches in the same repo, aren't affected.
- R15. If a second lab merge into the same branch also fails, it gets its own failure ticket, and its "before the merge" comparison (R8) shows what already failed. The pause stays on until R13 is met for every open failure ticket on that branch.

**Visibility and docs**

- R16. The merged ticket keeps its "Merged" status throughout. Only notes are added to it (R5–R7).
- R17. The shipping guide covers watching CI after a merge, the failure ticket, the merge pause and how it ends, and the new watch-limit setting.

## Acceptance criteria

- AC1. Given a PR the lab merged into `main`, when every check on the merge commit passes, then the merged ticket gets a note that CI passed on `main`, no new ticket appears, and the lab stops looking at that commit.
- AC2. Given a PR the lab merged into `main`, when one check (`test (windows)`) fails on the merge commit and the others pass, then:
  - exactly one new ticket appears in "Needs you", with no agent run started
  - its description links the merged ticket, the PR and the merge commit
  - it names `test (windows)` with its link and the end of its log
  - it says whether `test (windows)` passed or failed on the commit before the merge
  - the merged ticket gets a note that links to the new ticket.
- AC3. Given the failure in AC2, when the lab polls again, or the server restarts and polls again, then no second ticket is created for that merge commit.
- AC4. Given checks on the merge commit where some have failed and others are still pending, then no ticket is created until the pending ones finish.
- AC5. Given the watch limit is at its default and no checks ever appear on the merge commit, when 2 hours have passed since the merge, then the lab stops watching and the merged ticket gets a note saying no CI ran. No ticket is opened and no pause starts.
- AC6. Given the watch limit is set to 30 minutes and checks are still pending after 30 minutes, then the lab stops watching and notes on the merged ticket that CI didn't finish in time.
- AC7. Given a PR you merged yourself on GitHub, or a local merge, then no CI watch happens and no note or ticket is added for it.
- AC8. Given an open failure ticket for `main` in repo A, when another lab PR into `main` in repo A has every check passed, then:
  - the PR isn't merged
  - its status stays "PR open"
  - it gets one note (not one per poll) saying merges into `main` are paused, with a link to the failure ticket.
- AC9. Given the pause in AC8, when that held PR gets a new review comment or a CI failure, then the lab still starts the matching agent run as usual.
- AC10. Given the pause in AC8, when you cancel the failure ticket, then the held PR is merged on the next poll if it still meets the merge rules.
- AC11. Given the pause in AC8, when someone pushes a fix to `main` and every check on that newer commit passes, then the pause ends and the held PR is merged on the next poll, even though the failure ticket is still open.
- AC12. Given an open failure ticket for `main` in repo A, then a lab PR into `develop` in repo A, or into `main` in repo B, merges as usual.
- AC13. Given any watch outcome, then the lab hasn't pushed to the base branch, hasn't opened a revert PR, and hasn't run an agent without you.
- AC14. Given the failure ticket, when you send it a message asking for a revert, then the work goes through the normal pipeline like any other ticket.
- AC15. The shipping guide describes the watch, the failure ticket, the pause and how it ends, and lists the new setting with its 120-minute default.

## Non-goals

- Reverting automatically, or opening a revert PR or draft revert PR on its own.
- Watching merges the lab didn't do (merged by hand on GitHub) or local merges without CI.
- Watching any commit on the base branch other than the lab's own merge commits, except to detect the "later commit passes" condition that ends a pause (R13a).
- Opening GitHub issues. The failure ticket is a lab ticket only.
- Blocking merges you make yourself on GitHub. The pause only holds back the lab's own auto-merges.
- Re-running failed CI jobs or detecting flaky checks.

## Open questions

None
