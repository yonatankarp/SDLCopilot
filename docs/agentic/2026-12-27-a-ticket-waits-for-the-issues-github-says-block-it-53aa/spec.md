# Spec: A ticket waits for the issues GitHub says block it

| | |
|---|---|
| Ticket | `t-my62z5ze-53aa` |
| State | approved |
| Versions | 1 |

## Spec

## Problem

Tickets made from issues that depend on each other run in parallel. Each time one merges, the others conflict and pay again for conflict resolution, checks and reviews. #68 resolved conflicts 3 times over 11 reviews ($25.80, then failed), and the inbox ticket #67 resolved them twice over 8 reviews ($15.27). GitHub already records which issue blocks which, but the lab can't make a ticket wait for another. So the person has to order the work by hand, or pay for the conflicts.

## Requirements

**Which tickets wait, and for what**

- R1. Only tickets linked to a GitHub issue can wait. A ticket without an issue behaves as it does today, and the lab reads nothing from GitHub for it.
- R2. A ticket's blockers are the open issues the lab already counts as blocking that issue in the backlog and in auto-start:
  - GitHub "blocked by" relationships;
  - "depends on" / "blocked by" phrases in the issue body;
  - dependency suggestions you accepted in the lab.
  
  The lab reads them when it needs them. It keeps no copy of the dependency graph.
- R3. The spec phase is never delayed: it runs at once, and you can review and approve it while blockers are open.
- R4. The lab checks the blockers when the plan is about to start:
  - when the spec is approved, by you or by auto-approve (this includes the kept part of a split);
  - for a ticket created without a spec (plan first), when the ticket is created.

**Waiting**

- R5. If any blocker is open at that check, the ticket waits:
  - Your spec approval is recorded: the spec shows as approved and the "spec approved" milestone is logged.
  - The plan does not start.
  - No agent run starts, and the ticket's cost does not change while it waits.
- R6. A waiting ticket is the lab's turn, not yours:
  - The inbox lists it under the lab's turn with "Waiting for #67 to merge". With several blockers: "Waiting for #67 and #68 to merge". A blocker in another repo shows as `owner/name#n`.
  - It sends no "needs you" notification.
  - Its issue's label is `agent: waiting`, not `agent: needs you`.
- R7. The waiting ticket's Now screen has a "Waiting for" section with a one-line note: the plan starts when these close, and the lab checks again on each PR poll and when a PR merges in the lab. Each open blocker is its own block, with its reference (and title when known) linking to the issue on GitHub. The screen also shows that the spec is approved.
- R8. A blocker no longer counts once either of these is true:
  - its issue is closed on GitHub, for any reason (completed or not planned);
  - a lab ticket linked to that issue has had its PR merged, even if GitHub doesn't show the issue as closed yet.
- R9. Each check reads the current blockers again. A blocker added on GitHub while the ticket waits is waited for too. A relationship removed on GitHub no longer holds the ticket. The waiting text always lists the blockers that are still open.

**When the lab checks again**

- R10. The lab checks again in two cases:
  - at once, when a lab ticket's PR merges (whatever the issue);
  - on every PR poll look, for blockers closed or merged outside the lab.
  
  A waiting ticket stays waiting after a server restart and is checked at the first PR poll look after start.
- R11. A waiting ticket does not use an auto-start slot. (Otherwise waiting tickets could fill every slot and keep their blockers from starting.)

**Unblocking**

- R12. When no blocker is open after a wait, the lab does two things in this order:
  1. It brings the ticket's branch up to date with its base branch as the base is on GitHub now, so the branch includes the blockers' merged changes.
  2. It starts the plan, as approving the spec does today: in the spec's session, with your approval note.
  
  The ticket's history says which blockers closed, that the branch was brought up to date with the base, and that the plan started. A ticket that never waited does not have its branch updated.
- R13. If the lab can't bring the branch up to date, the plan does not start. The ticket stops, and its history says why. Resume tries the update again, then starts the plan.

**Errors**

- R14. If the lab can't read the blockers at the first check (gh fails, or the repo doesn't support issue dependencies), the ticket does not wait: the plan starts. The ticket's history and its Now screen show a note: the lab couldn't read the blockers of `owner/name#n`, with the reason. If only some blockers can't be read, the ticket waits for the open ones it could read, and the note names the ones it couldn't.
- R15. If a check fails while the ticket is already waiting, the ticket keeps waiting for the blockers it had. The Now screen shows that the last check failed and why. The next look tries again.

**Cancel and resume**

- R16. Cancel on a waiting ticket asks first, with the same dialog as any other ticket that isn't running: nothing is running, the ticket moves to Stopped, and Resume gets it back. A cancelled ticket is never started by a later check. Resume checks the blockers again: if any is open the ticket waits again, otherwise it continues as in R12.

**The issue picker**

- R17. In the new-ticket dialog, the issue picker shows "blocked by #67" next to each issue that has open blockers. Each blocker is a link to its issue, and several are listed together. Closed blockers are not shown. A blocked issue can still be picked.

## Acceptance criteria

- AC1. Given a spec-first ticket from `o/r#81`, which GitHub says is blocked by open `o/r#67`: the spec run starts at once. When you approve the spec:
  - the spec shows as approved;
  - no agent run is started and the ticket's cost is unchanged;
  - the ticket appears in the inbox under the lab's turn with "Waiting for #67 to merge" and a link to `https://github.com/o/r/issues/67`;
  - the Now screen's "Waiting for" section lists #67 as a link;
  - no "needs you" notification is sent;
  - the issue's label is `agent: waiting`, not `agent: needs you`.
- AC2. The same wait happens in each of these cases, each checked on its own:
  - an auto-approved spec;
  - a plan-first ticket (it waits at creation, and no run has started);
  - a blocker that comes only from a "depends on #67" phrase in the body;
  - a blocker that comes only from an accepted lab suggestion.
  
  A waiting auto-started ticket does not count toward the auto-start limit: with the limit at 1, the poll still starts another ready issue.
- AC3. Given a ticket waiting for #67 and #68: the inbox text is "Waiting for #67 and #68 to merge". After #67 closes as completed and a check runs, it is still waiting, and the text is "Waiting for #68 to merge". After #68 closes as not planned and a check runs, the plan starts.
- AC4. Given ticket B waiting for #67, and lab ticket A linked to #67: when A's PR merges in the lab, B's plan starts at once, without waiting for the next poll look, even though GitHub still reports #67 as open.
- AC5. These cases are each checked on their own:
  - #67 is closed on GitHub outside the lab: B keeps waiting until the next PR poll look, and that look starts the plan.
  - The "blocked by #67" relationship is removed on GitHub: the next look starts the plan.
  - A new open blocker #70 is added on GitHub while B waits for #67, and #67 then closes: B keeps waiting, now for #70.
  - The server restarts while B is waiting: B is still waiting, and the first look after start checks it.
- AC6. Given the base branch on GitHub has a commit made after the ticket was created (the blocker's merge): when the ticket is unblocked, its branch contains that commit before the plan run starts. The plan runs in the spec's session, with the approval note. The history names the closed blockers, the update to the base, and that the plan started.
- AC7. Given bringing the branch up to date fails: no plan run starts, the ticket stops, and the history gives the reason. Resume runs the update again and then starts the plan.
- AC8. When you approve the spec, the plan starts with no wait, and the history and Now screen show "couldn't read the blockers of o/r#81" with the reason, in each of these cases:
  - gh fails;
  - the repo doesn't support issue dependencies.
  
  Given two blockers where one can be read as open and the other can't be read: the ticket waits for the readable one, and the note names the unreadable one.
- AC9. Given a ticket waiting for #67, when a check fails because gh errors: the ticket stays waiting for #67, and the Now screen shows that the last check failed and why. When the next check succeeds and #67 is closed, the plan starts.
- AC10. These cases each start the plan at once, with no waiting state and no note:
  - a ticket without an issue (no GitHub read is made for its blockers);
  - a ticket from an issue with no open blockers;
  - a ticket from an issue whose only blockers are closed.
  
  In none of them is the branch updated.
- AC11. Given a waiting ticket:
  - Cancel asks first, with the dialog saying nothing is running.
  - After you confirm, closing #67 and running a check does not start it.
  - Resume while #67 is still open puts it back to waiting.
  - Resume after #67 is closed updates the branch and starts the plan.
- AC12. In the new-ticket issue picker, issue #81 with open blocker #67 shows "blocked by #67" as a link to #67. An issue whose only blocker is closed shows no "blocked by". #81 can still be picked, and doing so fills the dialog as today.

## Non-goals

- Tickets not linked to an issue: they never wait.
- Checking blockers again once the plan has started: a blocker added later doesn't pause a plan, build or PR.
- A "start anyway" or "check now" button. To stop waiting, close the blocker or remove the relationship on GitHub. The next look picks that up.
- Finding or untangling dependency cycles. Tickets in a cycle wait until you remove a link or close an issue.
- Writing dependencies to GitHub, or adding a new store for the graph.
- Keeping a ticket's branch up to date with the base at other times (for example, before a plan that never waited).

## Open questions

None. The request's open question is answered in R16: Cancel on a waiting ticket asks first, with the dialog every non-running ticket already gets.

## Decided without you

- Blockers are the same three sources the backlog and auto-start already use (GitHub relationships, body phrases, accepted lab suggestions), so "blocked" means one thing everywhere in the lab. I did not limit them to GitHub relationships.
- A blocker also counts as done when its lab ticket's PR has merged, even if GitHub hasn't closed the issue yet. This covers the delay before GitHub closes it, and merges into a branch other than the default.
- A failed check during a wait keeps the ticket waiting. Only a failed first check lets the plan start without waiting. This way a short gh outage can't release the tickets that cause the conflicts.
- Blockers that can't be read at the first check are skipped and named in the note. Open blockers that can be read are still waited for.
- A waiting ticket doesn't use an auto-start slot, so waiting tickets can't block their own blockers from starting.
- The issue label while waiting is `agent: waiting`.
- The branch is updated only after a wait, as the request describes, not every time a plan starts.
- If the branch update fails, the ticket stops and Resume tries again. The plan never starts on a branch that wasn't updated.
- Resume after Cancel checks the blockers again rather than starting the plan straight away.
- The picker lists only open blockers, and doesn't stop you picking a blocked issue.
