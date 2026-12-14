# Spec: Break a big plan into a task list the build works through one item at a time

| | |
|---|---|
| Ticket | `t-mxlx6881-ef37` |
| State | approved |
| Versions | 1 |

## Spec

## Problem

Today one build run implements the whole approved plan. A big ticket like #27 runs into `MAX_TURNS` or the $1 per-run budget. When it fails late, everything is lost: the reasoning from earlier in the run, and any clean point to restart from. The ticket's owner then has to re-run or nudge the whole build. Following Anthropic's long-running-agent guidance and spec-kit's `/tasks`, a big plan should become an ordered checklist. The build then works through it one item at a time, with a check, a commit and a progress note per item, and resumes at the item that failed.

## Requirements

**Plan output**

- R1. Each planning run (first plan and every revision) returns three things: the plan, the full check command (as today) and an ordered task list. Each item has:
  - a number
  - a short title
  - what it changes, pointing at the plan's changes
  - which acceptance criteria it helps prove, if there is an approved spec
  - its own check command: one command that proves this item, run the same way and in the same sandbox as today's check
- R2. The plan review shows the task list with the plan. The plan artifact (plan.md) includes the list, with each item's check command. The human approves or sends back the plan and list together. As today, they can edit only the full check command.
- R3. A plan whose list has zero, one or two items builds as it does today: one build run, the full check, the review. Item-by-item mode starts only at three or more items. A missing or unreadable list counts as zero items.

**Plan check**

- R4. When the plan check runs (approved spec, and the human didn't send the plan back), it also treats these as problems:
  - an acceptance criterion that no item in the list covers
  - an item with no check command

  For lists of three or more items, either problem means the plan waits for the human, as any problem does today. For lists of zero to two items, these two conditions aren't problems.

**Working through items (three or more)**

- R5. After the plan is approved, the build runs the items in list order, one at a time. Each item runs in a fresh agent session that starts only from the spec (or the request), the plan, the whole task list with each item's status, the progress file (R12), and the instruction to do only the current item. The build model and tools are the same as today's build.
- R6. When an item's run succeeds, the server runs that item's check command. If it fails, the same fix-round rules as today's checks apply, per item: up to `MAX_FIX_ROUNDS` fix runs in that item's session, tests protected from fix runs, a stop when no file changed since the last failing check, and the stronger model on the last round. If the item has no check command (the human approved it that way), the item passes without a check.
- R7. When an item passes, the server commits that item's code changes to the ticket branch as one commit. The message names the ticket, the item number out of the total, and the item title. The commit never contains the audit-trail folder. If the item changed no files, there is no commit, and the progress file says "no changes". The item is then marked done and the next item starts.
- R8. After the last item is done, the plan's full check command runs, with fix rounds as today. Then the review runs as today on the whole change against the base: every item's commits plus anything uncommitted. Everything after that (review fix rounds, ship) works as today.
- R9. If an item's run stops on `MAX_TURNS` or the per-run budget, the server automatically starts one continuation of the same item. The continuation is a fresh session, told that it is continuing, and the item's uncommitted work stays in the worktree. If the continuation also stops on a limit, or a run fails for any other reason, the ticket fails at that item and waits for the human.
- R10. A stopped item-by-item ticket, whether failed, checks failed, cancelled or interrupted by a restart, resumes at the item it stopped on. Done items are not re-run, and their commits stay. A retry or a message from the human restarts the current item. The human's message is passed to that item's run, and the item's uncommitted work is kept.
- R11. Anything a run can't settle (a "Needs you" from a fix run, a permission request) behaves as today and doesn't move to the next item until it's resolved.

**Progress file and audit trail**

- R12. The server keeps a progress file, `tasks.md`, in the ticket's audit-trail folder. For each item it lists:
  - the status: pending, in progress, done or failed
  - its commit, if any
  - the result of its last check
  - a short note taken from the summary of that item's run, including any "Decided without you" lines

  The server writes the file, and the agent can read it but can't change it, like the rest of the audit trail. It is updated at each item's start and end and committed with the audit trail, so it goes into the pull request.
- R13. Audit commits work as today. They still commit only the audit folder, at every milestone. Each item done or failed is also a milestone.
- R14. `verification.md` says, for every check run, whether it was an item's check (and which item) or the full check, and which fix round it was.
- R15. The pull request's "Decided without you" content collects the decisions from every item, not only the last run's.

**Board**

- R16. For an item-by-item ticket, the card shows progress as "item N of M" with the current item's title while it runs. When it stops, the card shows "stopped at item N of M". Tickets with two items or fewer show no item progress.
- R17. The ticket's cost is the total of every run across all items, continuations, fix rounds and the review.

**Pull request**

- R18. Item commits stay on the branch as separate commits in the pull request. Ship commits whatever is still uncommitted (for example review fixes) as today. If nothing is left, ship doesn't add an empty commit and still opens the pull request.

## Acceptance criteria

- AC1. Given a plan run, when it succeeds, then its output includes a task list. Each item has a number, a title, a description, its acceptance criteria (when there is a spec) and a check command. plan.md shows the list.
- AC2. Given an approved plan with two items, when it is built, then exactly one build run happens, the full check runs, and there are no item commits, no tasks.md and no "item N of M" on the card.
- AC3. Given an approved spec with AC1 to AC3 and a five-item plan where no item lists AC3, when the plan check runs, then it reports AC3 as uncovered and the plan waits for the human.
- AC4. Given a five-item plan where item 2 has an empty check command, when the plan check runs, then it reports a problem naming item 2 and the plan waits for the human.
- AC5. Given an approved four-item plan, when the build runs and every item passes, then:
  - four fresh sessions run in order, one per item
  - each item's check runs after it
  - the branch has four item commits, with messages like "… item 2/4: <title>", none touching the audit folder
  - the full check runs once after item 4
  - the review then receives the diff of all four items against the base
- AC6. Given item 3 of 5, when its check fails, then a fix run in item 3's session gets the output. If the check passes after the fix, item 3 is committed and item 4 starts. If it still fails after `MAX_FIX_ROUNDS`, the ticket stops in "Checks failed" and the card shows "stopped at item 3 of 5".
- AC7. Given item 4 of 6 hits `MAX_TURNS`, when the run ends, then one continuation of item 4 starts automatically in a fresh session, with item 4's uncommitted work still in the worktree. If the continuation hits a limit too, the ticket is failed at item 4.
- AC8. Given a ticket failed at item 4 of 6, when the human sends a message or retries, then the next run works on item 4 (the message is in its prompt), items 1 to 3 don't run again, and their commits are unchanged.
- AC9. Given the server restarts while item 2 of 3 is running, when the ticket is resumed, then it continues at item 2.
- AC10. Given an item-by-item build in progress, when tasks.md is opened in the audit folder, then it shows each item's status, the commit of each done item, the last check result and a note. It is committed in an audit commit after each item finishes. An agent's attempt to write it asks the human.
- AC11. Given item 2 changed no files and its check passes, then no commit is made for it, tasks.md shows it as done with "no changes", and item 3 starts.
- AC12. Given a finished item-by-item ticket, when verification.md is rendered, then each check row says "item N" or "full check", plus its fix round.
- AC13. Given items 1 and 3 each reported a "Decided without you" line, when the pull request is opened, then both lines appear in it.
- AC14. Given item 3 of 7 is running, then the card shows "item 3 of 7" and the item's title.
- AC15. Given a three-item build with no review fixes, when it ships, then the PR contains the three item commits plus the audit commits, and no empty commit.
- AC16. Given a multi-item ticket, the ticket's cost equals the sum of all its runs' costs, including continuations and fix rounds.

## Non-goals

- Running items in parallel, or in any order other than the list's.
- Editing, reordering, adding or skipping items in the approval form or during the build (send the plan back with feedback instead), and changing the plan once the build has started.
- Enforcing a size limit on items or a maximum item count.
- Squashing or rewriting item commits at ship.
- A review per item: the review still reads the whole change once, at the end.
- Changing how tickets with two items or fewer, the spec phase, or the review and ship phases work, beyond what is listed above.

## Open questions

None
